import "./style.css";
import {
  barSteps,
  beatSteps,
  clock,
  duration,
  lengthFor,
  setTiming,
} from "./timing";
import { timingPanel } from "./timing-panel";
import { mountLanes } from "./automation-view";
import "./panels.css";
import { sharingPanel } from "./sharing";
import { live, livePanel, monitor, pitchText } from "./live";
import { separator } from "./separate";
import { cleanupPanel } from "./cleanup-panel";
import { perform } from "./performance";
import { readMidi, writeMidi } from "./midi";
import { styles, loopTracks, variation } from "./loops";
import { field, panel } from "./panels";
import { names } from "./voice";
import { autoMix, rackPanel } from "./mix-panel";
import { stems, renderTrack } from "./exports";
import { clipPanel } from "./edit";
import {
  recording,
  recordingPanel,
  microphone,
  countIn,
  punchIn,
} from "./recording";
import { practice, tunePanel } from "./tune-panel";
import {
  project,
  track,
  clip,
  splitClip,
  uid,
  end,
  stepTime,
  clamp,
  instruments,
  validate,
} from "./song";
import { loadAssets, bufferFor, mix, preview, schedule, render } from "./audio";
import {
  esc,
  icon,
  btn,
  shell,
  timeline,
  paint,
  dock,
  desktopVersion,
} from "./view";

const $ = (q) => document.querySelector(q),
  app = $("#app"),
  dialog = $("dialog");
const defaultZoom = () => (innerWidth <= 600 ? 3 : innerWidth <= 850 ? 1.5 : 1);
const u = {
  tab: "editor",
  snap: true,
  grid: 4,
  tool: "select",
  zoom: defaultZoom(),
  bar: 0,
  duration: 1,
  loop: true,
};
let room = null;
let p = project(),
  ctx,
  graph,
  pos = 0,
  undo = [],
  redo = [],
  saveTimer,
  msgTimer,
  status = "",
  recorder,
  installPrompt,
  updateLanes;
const current = () => p.tracks.find((t) => t.id === u.t);
const selected = () => current()?.clips.find((c) => c.id === u.c);
const audio = () => {
  ctx ??= new AudioContext({ latencyHint: "interactive" });
  ctx.resume();
  return ctx;
};
const snap = (n) =>
  Math.max(
    0,
    u.snap
      ? Math.round(n / (u.grid || barSteps(p))) * (u.grid || barSteps(p))
      : Math.round(n * 100) / 100,
  );
const db = new Promise((resolve, reject) => {
  const r = indexedDB.open("OpenBeat", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("projects");
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
function notice(msg, duration = 2700) {
  clearTimeout(msgTimer);
  $("#notice").textContent = msg;
  msgTimer = setTimeout(() => ($("#notice").textContent = ""), duration);
}
function saved(msg) {
  status = msg;
  if ($("#status")) $("#status").innerHTML = msg;
}
let lastBackup = 0;
async function backup(song) {
  try {
    const instant = Date.now();
    const tx = (await db).transaction("projects", "readwrite"),
      s = tx.objectStore("projects");
    const keys = s.getAllKeys(IDBKeyRange.lowerBound("version/"));
    keys.onsuccess = () => {
      for (const k of keys.result.slice(0, -5)) s.delete(k);
      s.put(song, "version/" + instant + "/" + song.title);
    };
    tx.oncomplete = () => (lastBackup = instant);
    tx.onabort = () => notice("History storage full. Save a project file.");
  } catch {
    notice("History unavailable. Save a project file.");
  }
}
async function versions() {
  try {
    const r = (await db)
      .transaction("projects")
      .objectStore("projects")
      .getAllKeys(IDBKeyRange.lowerBound("version/"));
    r.onsuccess = () => {
      const keys = r.result.reverse();
      modal(
        "Recovery history",
        "<p>Up to six local snapshots. Select one to restore it. Undo returns to your current project.</p>" +
          btn("backup", "Save", "Save snapshot", "Save snapshot now") +
          keys
            .map((key, i) =>
              btn(
                "restore-" + i,
                "RotateCcw",
                "Restore snapshot",
                esc(key.split("/").slice(2).join("/").slice(0, 20)) +
                  " · " +
                  new Date(+key.split("/")[1]).toLocaleString(),
              ),
            )
            .join(""),
      );
      dialog.recovery = keys;
    };
  } catch {
    notice("Browser storage is unavailable");
  }
}
function autosave() {
  clearTimeout(saveTimer);
  saved("Saving…");
  saveTimer = setTimeout(async () => {
    try {
      const tx = (await db).transaction("projects", "readwrite");
      tx.objectStore("projects").put(p, "last");
      tx.oncomplete = () => {
        saved(icon("Check", 14) + " Saved locally");
        if (Date.now() - lastBackup > 60000) backup(p);
      };
      tx.onabort = () => saved("Save file to keep edits");
    } catch {
      saved("Save file to keep edits");
    }
  }, 400);
}
function select(t, c = t?.clips[0]) {
  if (u.t !== t?.id) u.resetScroll = true;
  u.t = t?.id;
  u.c = c?.id;
  u.bar = 0;
}
function snapshot() {
  return {
    connection: room?.workspace,
    p: { ...p, tracks: structuredClone(p.tracks), assets: { ...p.assets } },
    t: u.t,
    c: u.c,
  };
}
function remember() {
  undo.push(snapshot());
  if (undo.length > 50) undo.shift();
  redo = [];
}
function change(fn, replay = true) {
  remember();
  fn();
  const used = new Set(p.tracks.flatMap((t) => t.clips.map((c) => c.asset)));
  for (const k of Object.keys(p.assets)) if (!used.has(k)) delete p.assets[k];
  refresh(replay);
}
function refresh(replay = true) {
  if (graph) {
    if (replay) start();
    else mix(graph, p);
  }
  draw();
  autosave();
}
function history(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  const item = from.pop();
  pos = clock(item.p).seconds(clock(p).step(pos));
  if (room?.workspace !== item.connection) room = null;
  p = item.p;
  u.t = item.t;
  u.c = item.c;
  refresh();
}
function download(blob, suffix) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = p.title.replace(/[\\/:*?"<>|]/g, "-") + suffix;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function save() {
  download(
    new Blob([JSON.stringify(p)], { type: "application/json" }),
    ".openbeat",
  );
}
function modal(title, body) {
  dialog.innerHTML =
    '<div class="dialoghead"><strong>' +
    esc(title) +
    "</strong>" +
    btn("close", "X", "Close") +
    "</div>" +
    body;
  dialog.showModal();
}
function ask(title, value, apply) {
  modal(
    title,
    '<form><input autofocus maxlength="60" required aria-label="' +
      esc(title) +
      '" value="' +
      esc(value) +
      '"><button class="primary">Done</button></form>',
  );
  $("dialog input").select();
  $("dialog form").onsubmit = (e) => {
    e.preventDefault();
    const name = $("dialog input").value.trim();
    if (name) {
      dialog.close();
      change(() => apply(name), false);
    }
  };
}
function replace(next, connection = null) {
  if (recorder) return;
  backup(snapshot().p);
  stop();
  remember();
  p = next;
  room = connection;
  select(p.tracks[0]);
  u.tab = "editor";
  u.zoom = defaultZoom();
  u.closed = false;
  draw();
  autosave();
}
function initialize() {
  select(p.tracks[0]);
  draw();
}
function draw() {
  const main = $("main"),
    x = main?.scrollLeft || 0,
    y = main?.scrollTop || 0,
    sy = $(".piano")?.scrollTop;
  u.undo = undo.length;
  u.redo = redo.length;
  u.playing = !!graph;
  u.recording = !!recorder;
  u.live = live.enabled;
  u.liveActive = !!activeMonitor;
  u.monitorMuted = monitorMuted;
  app.classList.toggle("closed", !!u.closed);
  u.shared = !!room;
  app.innerHTML = shell(p, u);
  if (recorder || requesting) {
    for (const el of app.querySelectorAll(
      "input,select,button:not([data-do=record],[data-do=stop],[data-do=play],[data-do=monitorMute])",
    ))
      el.disabled = true;
  }
  saved(status);
  const a = $(".arrangement");
  a.innerHTML = timeline(p, u);
  const bars = $(".scale").children.length;
  a.style.width =
    "calc(var(--side) + (100% - var(--side)) * " + (bars * u.zoom) / 16 + ")";
  a.style.setProperty("--beats", barSteps(p) / beatSteps(p));
  a.style.setProperty("--beat", (100 * beatSteps(p)) / barSteps(p) + "%");
  a.style.setProperty("--bar", 100 / bars + "%");
  $(".scale").insertAdjacentHTML("beforeend", '<i class="marker"></i>');
  drawDock(u.resetScroll ? undefined : sy);
  updateLanes = mountLanes({
    p,
    u,
    bars,
    change,
    draw,
    snap,
    current: current(),
    locked: !!(recorder || requesting),
  });
  u.resetScroll = false;
  $("main").scrollTo(x, y);
  if (!p.tracks.length)
    $(".blank .grid").innerHTML =
      '<div class="empty" style="height:100%">Drop audio files here or use Add track</div>';
  drawCanvases();
  tick();
}
function drawDock(sy) {
  const t = current(),
    c = selected();
  $("#dock").innerHTML = dock(p, u, t, c);
  if ($(".piano"))
    $(".piano").scrollTop = sy ?? (96 - (c.pattern[0]?.[1] ?? 60) - 2) * 24;
  if ($(".audioedit canvas")) paint($(".audioedit canvas"), p, t, c, true);
}
function drawCanvases() {
  for (const t of p.tracks)
    for (const c of t.clips) {
      const canvas = $('[data-clip="' + c.id + '"] canvas');
      if (canvas) paint(canvas, p, t, c);
    }
}
function stop(rewind = true) {
  graph?.stop();
  graph = null;
  if (rewind) pos = 0;
  if (recorder?.state === "recording") recorder.stop();
}
function start() {
  graph?.stop();
  if (!recorder && pos >= clock(p).seconds(end(p))) pos = 0;
  graph = schedule(audio(), p, pos, u.metro, u.loop && !recorder);
}
const meterData = new Float32Array(256);
function tick() {
  if (graph) {
    pos = graph.from + Math.max(0, ctx.currentTime - graph.when);
    if (graph.loop) pos %= graph.total;
    else if (pos >= graph.total && !recorder) {
      stop();
      draw();
      return;
    }
    graph.meter.getFloatTimeDomainData(meterData);
    const rms = Math.sqrt(
      meterData.reduce((sum, v) => sum + v * v, 0) / meterData.length,
    );
    $(".meters").style.setProperty(
      "--level",
      clamp(100 + 35 * Math.log10(rms + 0.0001), 0, 100) + "%",
    );
  }
  const step = clock(p).step(pos),
    pct = (100 * step) / ($(".scale").children.length - 1) / barSteps(p);
  const bpm = $("#bpm");
  const follow = !!p.tempos?.length && !!graph;
  bpm.readOnly = follow;
  if (document.activeElement !== bpm || follow)
    bpm.value = follow ? Math.round(15 / clock(p).unit(step)) : p.bpm;
  $(".needle").style.left = pct + "%";
  updateLanes?.(step);
  $(".marker").style.left =
    "calc(var(--side) + (100% - var(--side)) * " + pct / 100 + ")";
  const pad = (n) => ("0" + Math.floor(n)).slice(-2);
  $("time").innerHTML =
    pad(pos / 60) +
    ":" +
    pad(pos % 60) +
    "<span>." +
    String(Math.floor(pos * 1000) % 1000).padStart(3, "0") +
    "</span>";
  const c = selected(),
    active = graph && c && step >= c.start && step < c.start + c.length;
  const n = active ? Math.floor(step - c.start + c.offset) : -1;
  const beat =
    n < 0 || (current()?.type !== "drums" && Math.floor(n / 16) % 4 !== u.bar)
      ? -1
      : n % 16;
  if ($(".sequence") && $(".sequence").dataset.beat !== String(beat)) {
    $(".sequence").dataset.beat = beat;
    document
      .querySelectorAll(".now")
      .forEach((el) => el.classList.remove("now"));
    document
      .querySelectorAll('[data-step="' + beat + '"]')
      .forEach((el) => el.classList.add("now"));
  }
}
function frame() {
  if (graph) tick();
  requestAnimationFrame(frame);
}
function seek(step) {
  if (recorder) return;
  pos = clock(p).seconds(clamp(step, 0, end(p)));
  if (graph) start();
  tick();
}
function addTrack(type) {
  change(() => {
    const t = track(type, true);
    const c = clip(type, snap(clock(p).step(pos)));
    c.pattern = type === "drums" ? [[], [], [], [], []] : [];
    t.clips.push(c);
    p.tracks.push(t);
    select(t);
    u.tab = "editor";
    u.closed = false;
  });
  $("main").scrollTop = $("main").scrollHeight;
}
async function asset(file) {
  const data = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  const id = uid();
  await loadAssets(audio(), { assets: { [id]: data } });
  return { id, data };
}
async function importSound(file, at, name = file.name, take) {
  const { id, data } = await asset(file);
  const t = take?.target || track("audio", true);
  if (!take?.target) t.name = name.slice(0, 60);
  const c = {
    id: uid(),
    name: t.name,
    asset: id,
    start: at,
    offset: 0,
    length: lengthFor(
      p,
      at,
      bufferFor(t, { asset: id }).duration - (take?.delay ?? 0),
    ),
  };
  if (take) {
    c.offset = take.delay / stepTime(p);
    c.length = Math.min(c.length, take.limit || Infinity);
    if (c.length <= 0.001) throw Error("Take too short");
  }
  change(() => {
    p.assets[id] = data;
    if (take?.target) punchIn(t, c, p);
    else {
      t.clips.push(c);
      p.tracks.push(t);
    }
    select(t);
    u.tab = "editor";
    u.closed = false;
  });
  $("main").scrollTop = $("main").scrollHeight;
}
async function importFiles(files) {
  for (const file of files)
    try {
      await importSound(file, snap(clock(p).step(pos)));
    } catch {
      notice("Cannot decode " + file.name + ". Try a WAV or MP3.");
    }
}
let requesting = false,
  pendingRecording,
  punchTimer;
let activeMonitor = null,
  monitorMuted = false;
function disconnectMonitor() {
  activeMonitor?.close();
  activeMonitor = null;
  monitorMuted = false;
}
async function record() {
  if (recorder) {
    stop(false);
    return;
  }
  if (requesting) return;
  if (recording.replace && current()?.type !== "audio")
    return notice(
      "Select an audio track for punch-in or change recording settings.",
    );
  const target = recording.replace ? current() : undefined;
  const limit = recording.punch * barSteps(p);
  requesting = true;
  pendingRecording = new AbortController();
  let stream;
  try {
    audio();
    stream = await microphone(recording.device);
    if (live.enabled && !pendingRecording.signal.aborted) {
      activeMonitor = await monitor(
        ctx,
        stream,
        live,
        (m) => {
          const status = $("#livePitch");
          if (status && !monitorMuted) status.textContent = pitchText(m);
        },
        () => {
          if (recorder?.state === "recording") stop(false);
          pendingRecording?.abort();
          notice("Live processing stopped. Disable Live Tune to record dry.");
        },
      );
    }
    stop(false);
    draw();
    await countIn(
      ctx,
      p,
      notice,
      pendingRecording.signal,
      snap(clock(p).step(pos)),
    );
    if (pendingRecording.signal.aborted) {
      disconnectMonitor();
      stream.getTracks().forEach((t) => t.stop());
      requesting = false;
      draw();
      return;
    }
    const at = snap(clock(p).step(pos));
    pos = clock(p).seconds(at);
    const print = !!activeMonitor && live.print;
    const delay = recording.latency + (print ? 22 : 0);
    recorder = new MediaRecorder(activeMonitor?.stream ?? stream);
    stream.getAudioTracks()[0].onended = () => {
      if (recorder?.state === "recording") stop(false);
    };
    const chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = async () => {
      clearTimeout(punchTimer);
      disconnectMonitor();
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: recorder.mimeType });
      recorder = null;
      stop(false);
      draw();
      try {
        await importSound(
          blob,
          at,
          (print ? "Tuned take " : "Recording ") + (p.tracks.length + 1),
          {
            target,
            limit,
            delay: delay / 1000,
          },
        );
      } catch {
        download(blob, ".webm");
        notice("Could not decode recording. Saved the raw take.");
      }
    };
    recorder.start();
    graph = schedule(
      audio(),
      target ? { ...p, tracks: p.tracks.filter((t) => t !== target) } : p,
      pos,
      u.metro,
      false,
      Math.max(end(p), at + (limit || barSteps(p))),
    );
    if (limit)
      punchTimer = setTimeout(
        () => {
          if (recorder?.state === "recording") stop(false);
        },
        duration(p, at, limit) * 1000 + delay,
      );
    draw();
    notice(
      activeMonitor
        ? print
          ? "Monitoring & recording tuned voice"
          : "Monitoring tuned voice · Saving original"
        : "Recording • Press R or Stop to finish",
      3200,
    );
  } catch (error) {
    disconnectMonitor();
    stream?.getTracks().forEach((t) => t.stop());
    recorder = null;
    requesting = false;
    draw();
    notice(
      live.enabled
        ? "Live Tune unavailable. " + error.message
        : "Microphone unavailable. Allow microphone access and try again.",
    );
  } finally {
    requesting = false;
    pendingRecording = null;
  }
}
function options(t, c) {
  modal(
    "Clip options",
    btn("renameClip", "PenLine", "Rename clip", "Rename clip") +
      btn(
        "clipMute",
        "VolumeX",
        "Toggle clip mute",
        c.muted ? "Unmute clip" : "Mute clip",
      ) +
      (t.type === "audio"
        ? btn("cleanup", "AudioLines", "Vocal Cleanup", "Vocal Cleanup")
        : btn("variation", "Shuffle", "Create variation", "Create variation") +
          btn(
            "extend",
            "Copy",
            "Extend with variation",
            "Extend with variation",
          )) +
      btn("fades", "SlidersHorizontal", "Gain and fades", "Gain & fades") +
      btn("duplicate", "Copy", "Duplicate", "Duplicate") +
      btn("split", "Scissors", "Split", "Split at playhead") +
      btn("delete", "Trash2", "Delete", "Delete clip"),
  );
}
function applyImportedTiming(p, bpm, meter, tempos) {
  if (bpm) p.bpm = bpm;
  if (meter) p.meter = meter;
  p.tempos = tempos;
}
function insertParts(rows, bpm, meter, tempos) {
  change(() => {
    if (!p.tracks.length && tempos) applyImportedTiming(p, bpm, meter, tempos);
    p.tracks.push(...rows);
    select(rows[0]);
    u.tab = "editor";
    u.closed = false;
  });
  $("main").scrollTop = $("main").scrollHeight;
}
function stepEdit(n, i) {
  const t = current(),
    c = selected(),
    drum = t.type === "drums";
  let added = false;
  change(() => {
    if (drum) {
      const row = c.pattern[n],
        k = row.indexOf(i);
      if (c.velocities) delete c.velocities[n + "-" + i];
      if (k === -1) {
        row.push(i);
        added = true;
      } else row.splice(k, 1);
    } else {
      const at = i + 16 * u.bar,
        k = c.pattern.findIndex(
          ([s, m, l]) => n === m && s <= at && at < s + l,
        );
      if (k === -1) {
        const next = Math.min(
          64,
          ...c.pattern.filter(([s, m]) => m === n && s > at).map(([s]) => s),
        );
        c.pattern.push([at, n, Math.min(u.duration, next - at)]);
        added = true;
      } else c.pattern.splice(k, 1);
    }
  });
  if (!graph && added) preview(audio(), t, n, p.master);
}
let master = 0.8;
async function act(id, el) {
  const t = current(),
    c = selected();
  dialog.close();
  if (id === "monitorMute" && activeMonitor) {
    monitorMuted = !monitorMuted;
    activeMonitor.mute(monitorMuted);
    draw();
    return;
  }
  if (requesting) {
    if (["stop", "record", "play"].includes(id)) {
      pendingRecording.abort();
      notice("Recording cancelled");
    }
    return;
  }
  if (id.startsWith("restore-")) {
    const key = dialog.recovery[+id.slice(8)];
    const r = (await db)
      .transaction("projects")
      .objectStore("projects")
      .get(key);
    r.onsuccess = async () => {
      try {
        const next = validate(r.result);
        await loadAssets(audio(), next);
        replace(next);
      } catch {
        notice("Could not restore this version");
      }
    };
    return;
  }
  if (recorder && !["stop", "record", "play"].includes(id))
    return notice("Finish the recording first");
  if (id.startsWith("add-")) return addTrack(id.slice(4));
  switch (id) {
    case "share":
      stop(false);
      draw();
      return sharingPanel({
        project: p,
        position: pos,
        session: room,
        incoming: el?.incoming,
        attach: (next) => {
          room = next;
          draw();
        },
        open: async (next, connection) => {
          validate(next);
          await loadAssets(audio(), next);
          replace(next, connection);
        },
        save,
        seek: (seconds) => seek(clock(p).step(seconds)),
      });
    case "project":
      modal(
        p.title,
        btn("rename", "PenLine", "Rename", "Rename project") +
          btn("new", "FilePlus2", "New", "New project") +
          btn("open", "FolderOpen", "Open", "Open project file") +
          btn("save", "Save", "Save", "Save project file") +
          btn("share", "Share2", "Share & collaborate", "Share & collaborate") +
          btn(
            "downloadApp",
            "FileDown",
            desktopVersion ? "Updates" : "Download app",
            desktopVersion ? "About & updates" : "Download app to PC",
          ) +
          btn("history", "RotateCcw", "Recovery history", "Recovery history") +
          btn("live", "Headphones", "Live Tune", "Live Tune") +
          btn("cleanup", "AudioLines", "Vocal Cleanup", "Vocal Cleanup") +
          btn(
            "automation",
            "ChartSpline",
            "Automation lanes",
            "Automation lanes",
          ) +
          btn("separate", "AudioLines", "AI Stems", "AI Stems") +
          btn("midiExport", "Download", "Export MIDI", "Export MIDI (.mid)") +
          btn("autoMix", "SlidersHorizontal", "Auto balance", "Auto balance") +
          btn("mastering", "SlidersVertical", "Mastering", "Mastering") +
          btn(
            "input",
            "Settings2",
            "Recording settings",
            "Recording settings",
          ) +
          btn(
            "stems",
            "Download",
            "Export WAV stems",
            "Export WAV stems (.zip)",
          ) +
          btn("demo", "Disc3", "Demo", "Load demo song") +
          btn("tune", "Waves", "Vocal Tune", "Vocal Tune") +
          btn("help", "Keyboard", "Help", "Shortcuts & about") +
          (installPrompt
            ? btn("install", "Download", "Install", "Install OpenBeat Studio")
            : ""),
      );
      break;
    case "downloadApp":
      if (desktopVersion) {
        modal(
          "OpenBeat Studio for Windows",
          "<p>Installed version " +
            esc(desktopVersion) +
            " · Free and open source</p>" +
            '<a class="pcDownload" href="https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest" target="_blank" rel="noopener">View latest release</a>' +
            "<p>To update, save your project and close the studio. Run <strong>OpenBeat-Studio-Setup.exe</strong> from the latest release. You can reopen your .openbeat project from the project menu.</p>" +
            '<p><a href="https://github.com/nsamuelcyber/OpenBeat-Studio" target="_blank" rel="noopener">Source code · AGPL-3.0</a> · <a href="https://github.com/nsamuelcyber/OpenBeat-Studio/blob/main/docs/SIGNING.md" target="_blank" rel="noopener">Code signing policy</a> · <a href="https://github.com/nsamuelcyber/OpenBeat-Studio/blob/main/docs/PRIVACY.md" target="_blank" rel="noopener">Privacy policy</a></p>',
        );
        break;
      }
      modal(
        "Install OpenBeat Studio",
        "<p>Windows 10 or 11 · 64-bit Intel or AMD · Free</p>" +
          '<a class="pcDownload" href="https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio-Setup.exe" target="_blank" rel="noopener">' +
          icon("Download") +
          "Download Windows installer</a>" +
          '<ol class="pcGuide"><li>Open <strong>Downloads</strong> and run <strong>OpenBeat-Studio-Setup.exe</strong>.</li><li>Follow the setup wizard and choose <strong>Finish</strong>.</li><li>Launch <strong>OpenBeat Studio</strong> from the desktop or Start menu, even offline.</li></ol>' +
          "<p>Choose <strong>Save</strong> here first. Open the resulting .openbeat file in the desktop app to bring your song over.</p>" +
          '<p>The current installer is unsigned. <a target="_blank" rel="noopener" href="https://github.com/nsamuelcyber/OpenBeat-Studio/blob/main/docs/INSTALL.md">Setup and verification</a> · <a target="_blank" rel="noopener" href="https://github.com/nsamuelcyber/OpenBeat-Studio/blob/main/docs/SIGNING.md">Code signing policy</a> · <a target="_blank" rel="noopener" href="https://github.com/nsamuelcyber/OpenBeat-Studio/blob/main/docs/PRIVACY.md">Privacy policy</a></p>' +
          '<p><a href="https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio.html" target="_blank" rel="noopener">Portable browser edition</a></p>',
      );
      break;
    case "install":
      await installPrompt.prompt();
      installPrompt = null;
      break;
    case "new":
    case "demo":
    case "open":
      modal(
        "Switch projects?",
        "<p>The current autosave will be replaced. Save a project file first to keep a permanent copy.</p>" +
          btn("save", "Save", "Save", "Save current project") +
          btn("go-" + id, "FolderOpen", "Continue", "Continue", "primary"),
      );
      break;
    case "go-new":
      replace(project(false));
      break;
    case "go-demo":
      replace(project());
      break;
    case "go-open":
      $("#open").click();
      break;
    case "rename":
      ask("Rename project", p.title, (v) => (p.title = v));
      break;
    case "renameTrack":
      ask("Rename track", t.name, (v) => (t.name = v));
      break;
    case "renameClip":
      ask("Rename clip", c.name, (v) => (c.name = v));
      break;
    case "help":
      modal(
        "OpenBeat Studio",
        [
          ["Play / pause", "Space"],
          ["Record / finish", "R"],
          ["Loop", "L"],
          ["Automation lanes", "A"],
          ["Return to start", "Home"],
          ["Select / split tool", "V / B"],
          ["Duplicate clip", "Ctrl + D"],
          ["Delete clip", "Delete"],
          ["Undo / redo", "Ctrl + Z / Shift + Z"],
          ["Save project file", "Ctrl + S"],
        ]
          .map(([l, r]) => "<p>" + l + "<kbd>" + r + "</kbd></p>")
          .join("") +
          '<p>Drag a clip to move it or drag its right edge to trim or repeat. Double-click a clip for options. Changes save in this browser.</p><p><a href="https://github.com/nsamuelcyber/OpenBeat-Studio" target="_blank" rel="noopener">Source code · AGPL-3.0</a></p>',
      );
      break;
    case "variation":
    case "extend":
      if (t && c && t.type !== "audio")
        change(() => select(t, variation(t, c, id === "extend")));
      break;
    case "midiImport":
      $("#midiFile").click();
      break;
    case "midiExport":
      try {
        download(new Blob([writeMidi(p)], { type: "audio/midi" }), ".mid");
      } catch (error) {
        notice(error.message);
      }
      break;
    case "timing":
      timingPanel(p, clock(p).step(pos), applyTiming);
      break;
    case "perform":
      stop(false);
      draw();
      perform(
        audio(),
        p,
        t,
        snap(clock(p).step(pos)),
        insertParts,
        (swing) =>
          change(() => {
            t.swing = swing;
          }),
        u.metro,
      );
      break;
    case "loops": {
      stop(false);
      draw();
      const box = panel(
        "Loop builder",
        "Create 64 steps of editable instrument parts at the playhead.",
        '<div class="fields three">' +
          field("groove", "Groove", styles) +
          field(
            "root",
            "Key",
            names.map((n, i) => [i, n]),
            9,
          ) +
          field("mode", "Scale", ["Minor", "Major"]) +
          "</div>" +
          '<div class="fields">' +
          ["drums", "bass", "keys", "lead", "pad"]
            .map(
              (type, i) =>
                '<label class="check"><input type="checkbox" value="' +
                type +
                '" ' +
                (i < 3 ? "checked" : "") +
                ">" +
                instruments[type][0] +
                "</label>",
            )
            .join("") +
          '</div><div class="panelbuttons"><button class="primary" id="createLoops">Add layers</button></div>',
      );
      box.querySelector("#createLoops").onclick = () => {
        const parts = [...box.querySelectorAll("input:checked")].map(
          (b) => b.value,
        );
        if (!parts.length) return;
        const rows = loopTracks(
          $("#groove").value,
          +$("#root").value,
          $("#mode").value,
          parts,
          snap(clock(p).step(pos)),
        );
        insertParts(rows);
        box.close();
      };
      break;
    }
    case "autoMix":
      autoMix(p, change);
      break;
    case "rack":
    case "mastering":
      stop(false);
      draw();
      rackPanel(audio(), p, id === "rack" ? t : null, change, pos, c);
      break;
    case "separate":
      stop(false);
      draw();
      separator({
        ctx: audio(),
        p,
        t,
        c,
        asset,
        download,
        at: snap(clock(p).step(pos)),
        add: (rows, assets, source) => {
          change(() => {
            if (source) source.muted = true;
            Object.assign(p.assets, assets);
            p.tracks.push(...rows);
            select(rows[0]);
            u.tab = "mixer";
            u.closed = false;
          });
          $("main").scrollTop = $("main").scrollHeight;
          notice(
            "Added " +
              rows.length +
              " stems" +
              (source
                ? " · Original clip muted"
                : rows[0].mute
                  ? " · Unmute to hear with the original"
                  : ""),
          );
        },
      });
      break;
    case "clipMute":
      if (c) change(() => (c.muted = !c.muted));
      break;
    case "live":
      stop(false);
      draw();
      livePanel(audio, draw);
      break;
    case "input":
      stop(false);
      draw();
      recordingPanel(audio);
      break;
    case "fades":
      if (c) clipPanel(p, t, c, change);
      break;
    case "history":
      await versions();
      break;
    case "backup":
      await backup(p);
      await versions();
      break;
    case "stem":
    case "stems":
      try {
        stop(false);
        draw();
        const song = snapshot().p;
        if (id === "stem")
          download(
            await renderTrack(
              song,
              song.tracks.find((r) => r.id === t.id),
            ),
            " - " + t.name.replace(/[^a-z0-9 _-]/gi, "_") + ".wav",
          );
        else download(await stems(song, notice), " - stems.zip");
        notice("Track export complete");
      } catch (e) {
        notice(e.message);
      }
      break;
    case "cleanup":
      stop(false);
      draw();
      if (t?.type !== "audio" || !c) {
        modal(
          "Vocal Cleanup",
          "<p>Choose a recorded or imported clip to reduce background noise and room reflections.</p>" +
            btn("import", "Upload", "Import audio", "Import audio") +
            btn("record", "Mic", "Record microphone", "Record microphone"),
        );
        break;
      }
      cleanupPanel({
        ctx: audio(),
        buffer: bufferFor(t, c),
        offset: c.offset * stepTime(p),
        duration: duration(p, c.start, c.length),
        title: c.name,
        volume: p.master,
        apply: async (blob) => {
          const { id, data } = await asset(blob);
          change(() => {
            p.assets[id] = data;
            c.asset = id;
            c.offset = 0;
            c.length = lengthFor(p, c.start, bufferFor(t, c).duration);
            if (!c.name.endsWith(" · Cleaned"))
              c.name = c.name.slice(0, 240) + " · Cleaned";
          });
          notice("Clip cleaned · Undo to restore the original");
        },
      });
      break;
    case "practice":
      await importSound(practice(audio()), 0, "Tuning practice");
      return act("tune");
    case "tune": {
      stop(false);
      draw();
      if (t?.type !== "audio" || !c) {
        modal(
          "Vocal Tune",
          "<p>Select a voice clip to correct pitch, layer harmonies or convert a melody to MIDI.</p>" +
            btn("record", "Mic", "Record microphone", "Record microphone") +
            btn(
              "live",
              "Headphones",
              "Live Tune",
              "Live Tune while recording",
            ) +
            btn("import", "Upload", "Import audio", "Import audio") +
            btn(
              "practice",
              "Waves",
              "Try a synthesized melody",
              "Try a synthesized melody",
            ),
        );
        break;
      }
      tunePanel({
        ctx: audio(),
        buffer: bufferFor(t, c),
        offset: c.offset * stepTime(p),
        duration: duration(p, c.start, c.length),
        title: c.name,
        volume: p.master,
        bpm: p.bpm,
        download,
        addMelody: (events) => {
          change(() => {
            const keys = track("keys", true);
            keys.name = "Vocal melody";
            const chunks = new Map();
            for (const event of events) {
              let start = Math.round(event.start);
              const end = Math.max(start + 1, Math.round(event.end));
              while (start < end) {
                const bar = Math.floor(start / 64) * 64;
                if (!chunks.has(bar)) {
                  const part = clip(
                    "keys",
                    c.start + bar,
                    0,
                    64,
                    "Vocal melody",
                  );
                  part.pattern = [];
                  part.length = 0;
                  chunks.set(bar, part);
                }
                const part = chunks.get(bar),
                  length = Math.min(end - start, 64 - (start - bar));
                const pitch = clamp(event.pitch, 20, 96);
                if (
                  !part.pattern.some(
                    ([s, n]) => s === start - bar && n === pitch,
                  )
                )
                  part.pattern.push([start - bar, pitch, length]);
                part.length = Math.max(part.length, start - bar + length);
                start += length;
              }
            }
            keys.clips = [...chunks.values()];
            p.tracks.push(keys);
            select(keys);
            u.tab = "editor";
            u.closed = false;
          });
          $("main").scrollTop = $("main").scrollHeight;
          notice("Added quantized notes on a new piano track");
        },
        apply: async (blob) => {
          const { id, data } = await asset(blob);
          change(() => {
            p.assets[id] = data;
            c.asset = id;
            c.offset = 0;
            c.length = lengthFor(p, c.start, bufferFor(t, c).duration);
            if (!c.name.endsWith(" · Tuned"))
              c.name = c.name.slice(0, 240) + " · Tuned";
          });
          notice("Clip processed · Undo to restore the original");
        },
      });
      break;
    }
    case "export":
      if (!p.tracks.some((t) => t.clips.length))
        return notice("Add a clip before exporting");
      stop(false);
      draw();
      notice("Rendering stereo WAV…", 120000);
      try {
        const blob = await render(snapshot().p);
        download(blob, ".wav");
        notice("WAV mix exported");
      } catch (e) {
        notice(e.message);
      }
      break;
    case "save":
      save();
      break;
    case "undo":
      history(undo, redo);
      break;
    case "redo":
      history(redo, undo);
      break;
    case "record":
      await record();
      break;
    case "play":
      if (graph) stop(false);
      else start();
      draw();
      break;
    case "stop":
      stop();
      draw();
      break;
    case "back":
      seek(0);
      $("main").scrollLeft = 0;
      break;
    case "metro":
    case "loop":
      u[id] = !u[id];
      if (graph) start();
      draw();
      break;
    case "sound":
      change(() => {
        if (p.master) {
          master = p.master;
          p.master = 0;
        } else p.master = master;
      }, false);
      break;
    case "import":
      $("#sample").click();
      break;
    case "add":
      modal(
        "Add track",
        btn("loops", "Grid2X2", "Loop builder", "Loop builder", "on") +
          btn("perform", "Piano", "Perform", "Perform · Keys & pads") +
          btn("midiImport", "FolderOpen", "Import MIDI", "Import MIDI") +
          Object.entries(instruments)
            .map(([k, [label, color, ic]]) =>
              btn(
                k === "audio" ? "import" : "add-" + k,
                null,
                label,
                '<span class="badge" style="--color:' +
                  color +
                  '">' +
                  icon(ic, 19) +
                  "</span>" +
                  (k === "audio" ? "Import audio" : label),
              ),
            )
            .join("") +
          btn("record", "Mic", "Record microphone", "Record microphone"),
      );
      break;
    case "trackMenu":
      modal(
        t.name,
        (t.type !== "audio"
          ? btn("newClip", "Plus", "New clip", "Add blank clip at playhead")
          : "") +
          btn("renameTrack", "PenLine", "Rename", "Rename track") +
          btn("cloneTrack", "Copy", "Duplicate", "Duplicate track") +
          btn("stem", "Download", "Export track WAV", "Export track WAV") +
          btn("fx", "SlidersHorizontal", "Effects", "Track effects") +
          btn("rack", "AudioLines", "EQ and processing", "EQ & processing") +
          btn("delTrack", "Trash2", "Delete", "Delete track"),
      );
      break;
    case "newClip":
      change(() => {
        let n = clip(t.type, snap(clock(p).step(pos)));
        n.pattern = t.type === "drums" ? [[], [], [], [], []] : [];
        t.clips.push(n);
        select(t, n);
        u.tab = "editor";
      });
      break;
    case "cloneTrack":
      change(() => {
        const a = structuredClone(t);
        a.id = uid();
        a.clips.forEach((c) => (c.id = uid()));
        p.tracks.push(a);
        select(a);
      });
      break;
    case "delTrack":
      change(() => {
        p.tracks.splice(p.tracks.indexOf(t), 1);
        select(p.tracks[0]);
      });
      break;
    case "snap":
      u.snap = !u.snap;
      draw();
      break;
    case "automation":
      u.automation = !u.automation;
      draw();
      if (u.automation)
        notice(
          "Click to add · Shift-click to group · Drag to move · Right-click to remove",
          4000,
        );
      break;
    case "select":
    case "cut":
      u.tool = id;
      draw();
      break;
    case "in":
    case "out":
    case "fit":
      u.zoom = clamp(
        id === "fit"
          ? (16 * barSteps(p)) / end(p)
          : u.zoom + (id === "in" ? 0.25 : -0.25),
        0.5,
        3,
      );
      draw();
      if (id === "fit") $("main").scrollLeft = 0;
      break;
    case "delete":
      if (c)
        change(() => {
          t.clips.splice(t.clips.indexOf(c), 1);
          select(t);
        });
      break;
    case "split":
      if (c) split(t, c, snap(clock(p).step(pos)));
      break;
    case "duplicate":
      if (c)
        change(() => {
          const copy = structuredClone(c);
          copy.id = uid();
          copy.start = c.start + c.length;
          while (
            t.clips.some(
              (k) =>
                k.start < copy.start + copy.length &&
                k.start + k.length > copy.start,
            )
          )
            copy.start = Math.max(...t.clips.map((k) => k.start + k.length));
          if (t.type === "audio")
            copy.length = lengthFor(
              p,
              copy.start,
              duration(p, c.start, c.length),
            );
          t.clips.push(copy);
          select(t, copy);
        });
      break;
    case "mute":
    case "solo":
      change(() => (t[id] = !t[id]), false);
      break;
    case "editor":
    case "mixer":
    case "fx":
      u.tab = id;
      u.closed = false;
      draw();
      break;
    case "collapse":
      u.closed = !u.closed;
      draw();
      break;
    case "reset":
      change(() =>
        Object.assign(t, { filter: 20000, echo: 0, drive: 0, rack: undefined }),
      );
      break;
    case "bar":
      u.bar = +el.dataset.bar;
      draw();
      break;
    case "random":
      change(() => {
        delete c.velocities;
        c.pattern = c.pattern.map((_, k) =>
          Array.from({ length: 16 }, (_, i) => i).filter(
            (i) => Math.random() < [0.28, 0.14, 0.55, 0.1, 0.12][k],
          ),
        );
        c.pattern[0].push(...(c.pattern[0].includes(0) ? [] : [0]));
      });
      break;
    case "clear":
      change(() => {
        delete c.velocities;
        c.pattern = t.type === "drums" ? [[], [], [], [], []] : [];
      });
      break;
  }
}
function split(t, c, at) {
  if (at <= c.start || at >= c.start + c.length)
    return notice("Choose a point inside the clip");
  change(() => select(t, splitClip(t, c, at, p)));
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("button"),
    lane = e.target.closest("[data-track]");
  if (lane && !e.target.matches("input,.grid") && lane.dataset.track !== u.t)
    select(p.tracks.find((t) => t.id === lane.dataset.track));
  if (el?.dataset.do) return act(el.dataset.do, el);
  if (el?.dataset.step != null)
    return stepEdit(+el.dataset.row, +el.dataset.step);
  if (el?.dataset.preview != null)
    return preview(audio(), current(), +el.dataset.preview, p.master);
  if (e.target.closest(".lane .labels") && !e.target.matches("input")) draw();
  if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left)
    dialog.close();
});
function position(e, grid) {
  const rect = grid.getBoundingClientRect();
  return (
    ((e.clientX - rect.left) / rect.width) *
    ($(".scale").children.length - 1) *
    barSteps(p)
  );
}
let dragging,
  lastTap = {};
app.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || recorder || requesting) return;
  if (e.target.dataset.fade) {
    const el = e.target,
      key = el.dataset.fade,
      c = selected(),
      rect = el.parentElement.getBoundingClientRect();
    el.setPointerCapture(e.pointerId);
    let value;
    el.onpointermove = (ev) => {
      const x = clamp((ev.clientX - rect.left) / rect.width, 0, 1);
      value = key === "fadeIn" ? x : 1 - x;
      el.style.left = x * 100 + "%";
      paint($(".wave canvas"), p, current(), { ...c, [key]: value }, true);
    };
    el.onlostpointercapture = () => {
      el.onpointermove = null;
      if (value != null) change(() => (c[key] = value));
    };
    return;
  }
  const el = e.target.closest(".clip"),
    scale = e.target.closest(".scale");
  if (scale || e.target.matches(".grid"))
    return seek(position(e, scale || e.target));
  if (e.target.matches(".audioedit canvas")) {
    const c = selected();
    seek(c.start + (c.length * e.offsetX) / e.target.clientWidth);
    return;
  }
  if (!el) return;
  const grid = el.parentElement,
    t = p.tracks.find((t) => t.id === el.closest(".lane").dataset.track),
    c = t.clips.find((c) => c.id === el.dataset.clip);
  select(t, c);
  const at = position(e, grid);
  if (u.tool === "cut") return split(t, c, snap(at));
  if (lastTap.id === c.id && performance.now() - lastTap.when < 350) {
    lastTap = {};
    return options(t, c);
  }
  lastTap = { id: c.id, when: performance.now() };
  el.setPointerCapture(e.pointerId);
  dragging = {
    at,
    el,
    grid,
    t,
    c,
    trim: e.target.matches(".trim"),
    x: e.clientX,
  };
});
app.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const d = dragging,
    { el, grid, t, c, at, trim } = d;
  if (Math.abs(e.clientX - d.x) < 3 && !d.moved) return;
  d.moved = true;
  const delta = position(e, grid) - at;
  const unit = 100 / (barSteps(p) * ($(".scale").children.length - 1));
  if (trim) {
    d.length = Math.max(1, snap(c.length + delta));
    if (t.type === "audio")
      d.length = Math.min(
        d.length,
        lengthFor(
          p,
          c.start,
          bufferFor(t, c).duration - c.offset * stepTime(p),
        ),
      );
    el.style.width = "calc(" + d.length * unit + "% - 3px)";
  } else {
    d.start = snap(c.start + delta);
    if (t.type === "audio") {
      d.length = lengthFor(p, d.start, duration(p, c.start, c.length));
      el.style.width = "calc(" + d.length * unit + "% - 3px)";
    }
    el.style.left = d.start * unit + "%";
  }
});
function endDrag() {
  if (!dragging) return;
  const { c, length, start, moved } = dragging;
  dragging = null;
  u.tab = "editor";
  u.closed = false;
  if (moved) {
    lastTap = {};
    change(() => {
      if (length) c.length = length;
      if (start != null) c.start = start;
    });
  } else draw();
}
document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);
app.addEventListener("contextmenu", (e) => {
  const el = e.target.closest(".clip");
  if (!el) return;
  e.preventDefault();
  const t = p.tracks.find((t) => t.id === el.closest(".lane").dataset.track);
  select(
    t,
    t.clips.find((c) => c.id === el.dataset.clip),
  );
  draw();
  options(t, selected());
});
let adjusting;
app.addEventListener("input", (e) => {
  const el = e.target,
    k = el.dataset.key,
    v = +el.value;
  if (!k) return;
  el.style.setProperty(
    "--fill",
    (100 * (v - el.min)) / (el.max - el.min) + "%",
  );
  if (k === "zoom") return;
  if (!adjusting) {
    remember();
    adjusting = true;
  }
  const t =
    p.tracks.find((t) => t.id === el.closest("[data-track]")?.dataset.track) ||
    current();
  const target = k === "master" ? p : t;
  target[k] = v;
  if (graph) mix(graph, p);
  if (el.previousElementSibling?.tagName === "OUTPUT")
    el.previousElementSibling.value =
      k === "filter" ? v + " Hz" : Math.round(v * 100) + "%";
});
app.addEventListener("change", (e) => {
  const el = e.target,
    k = el.dataset.key;
  if (k === "zoom") {
    u.zoom = +el.value;
    draw();
  } else if (k) {
    adjusting = false;
    refresh(k === "drive");
  }
  if (el.id === "kit") change(() => (current().kit = +el.value));
  if (el.id === "duration") u.duration = +el.value;
  if (el.id === "snap") {
    u.grid = +el.value;
    u.snap = true;
    draw();
  }
  if (el.id === "bpm") {
    try {
      applyTiming({ bpm: clamp(Math.round(+el.value || p.bpm), 40, 240) });
    } catch (error) {
      notice(error.message);
      draw();
    }
  }
});
function applyTiming(timing) {
  change(() => {
    const step = clock(p).step(pos);
    setTiming(p, timing);
    pos = clock(p).seconds(step);
  });
}
$("#sample").onchange = async (e) => {
  await importFiles([...e.target.files]);
  e.target.value = "";
};
$("#open").onchange = async (e) => {
  try {
    const next = validate(JSON.parse(await e.target.files[0].text()));
    await loadAssets(audio(), next);
    replace(next);
  } catch {
    notice("This project file could not be opened.");
  }
  e.target.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  if (!recorder && !requesting && !document.querySelector("dialog[open]"))
    importFiles([...e.dataTransfer.files]);
};
$("#midiFile").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const { rows, bpm, meter, tempos } = readMidi(
      new Uint8Array(await file.arrayBuffer()),
      snap(clock(p).step(pos)),
    );
    insertParts(rows, bpm, meter, tempos);
    notice(
      "Imported " + rows.length + " MIDI part" + (rows.length === 1 ? "" : "s"),
    );
  } catch (error) {
    notice(error.message || "Unable to read MIDI file.");
  }
};
window.onkeydown = (e) => {
  if (
    document.querySelector("dialog[open]") ||
    e.target.matches("input:not([type=range]),select")
  )
    return;
  const key = e.key.toLowerCase();
  const action =
    e.ctrlKey || e.metaKey
      ? {
          d: "duplicate",
          z: e.shiftKey ? "redo" : "undo",
          y: "redo",
          s: "save",
        }[key]
      : {
          " ": "play",
          home: "back",
          r: "record",
          a: "automation",
          l: "loop",
          delete: "delete",
          backspace: "delete",
          v: "select",
          b: "cut",
        }[key];
  if (action) {
    e.preventDefault();
    if (!e.repeat) act(action);
  }
};
window.onresize = () => {
  if (!dragging) draw();
};
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
});
if (
  import.meta.env.PROD &&
  location.protocol !== "file:" &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() =>
      notice(
        "Offline install unavailable. Download the standalone version to work offline.",
      ),
    );
async function boot() {
  try {
    const store = await db;
    const last = await new Promise((resolve, reject) => {
      const r = store
        .transaction("projects")
        .objectStore("projects")
        .get("last");
      r.onsuccess = () => resolve(r.result);
      r.onerror = reject;
    });
    if (last) {
      validate(last);
      if (Object.keys(last.assets).length)
        await loadAssets((ctx ??= new AudioContext()), last);
      p = last;
      status = icon("Check", 14) + " Saved locally";
    }
  } catch {
    status = "Use Save for backups";
  }
  initialize();
  frame();
  if (/^#(join|remix)=/.test(location.hash)) {
    const incoming = location.href;
    window.history.replaceState(null, "", location.pathname);
    act("share", { incoming });
  }
}
boot();

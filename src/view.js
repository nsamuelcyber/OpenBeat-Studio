import { barSteps, duration } from "./timing";
import {
  ChartSpline,
  Share2,
  AudioLines,
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  Undo2,
  Redo2,
  Download,
  Save,
  FolderOpen,
  FilePlus2,
  Check,
  HardDrive,
  Ellipsis,
  Keyboard,
  Play,
  Pause,
  Square,
  SkipBack,
  Repeat2,
  Volume2,
  VolumeX,
  MousePointer2,
  Scissors,
  Copy,
  Trash2,
  Magnet,
  ZoomIn,
  ZoomOut,
  Drum,
  Piano,
  Cloud,
  Mic,
  Waves,
  Music2,
  SlidersVertical,
  SlidersHorizontal,
  Grid2X2,
  Shuffle,
  RotateCcw,
  X,
  Upload,
  Headphones,
  Maximize2,
  Minimize2,
  FolderInput,
  PenLine,
  Disc3,
  Loader,
  PanelBottom,
  Settings2,
  CircleHelp,
  Menu,
  FileDown,
  FileAudio,
  Radio,
  createElement,
} from "lucide";
import {
  instruments,
  voices,
  kits,
  end,
  audible,
  clamp,
  stepTime,
} from "./song";
import { bufferFor } from "./audio";
const icons = {
  ChartSpline,
  Share2,
  AudioLines,
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  Undo2,
  Redo2,
  Download,
  Save,
  FolderOpen,
  FilePlus2,
  Check,
  HardDrive,
  Ellipsis,
  Keyboard,
  Play,
  Pause,
  Square,
  SkipBack,
  Repeat2,
  Volume2,
  VolumeX,
  MousePointer2,
  Scissors,
  Copy,
  Trash2,
  Magnet,
  ZoomIn,
  ZoomOut,
  Drum,
  Piano,
  Cloud,
  Mic,
  Waves,
  Music2,
  SlidersVertical,
  SlidersHorizontal,
  Grid2X2,
  Shuffle,
  RotateCcw,
  X,
  Upload,
  Headphones,
  Maximize2,
  Minimize2,
  FolderInput,
  PenLine,
  Disc3,
  Loader,
  PanelBottom,
  Settings2,
  CircleHelp,
  Menu,
  FileDown,
  FileAudio,
  Radio,
};
export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function icon(name, size = 17) {
  if (name === "Metro")
    return '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="M4 21 10 3h4l2 6M18 14l2 7H4m3-5h10m-5 0L21 4"/></svg>';
  const svg = createElement(icons[name]);
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  svg.setAttribute("stroke-width", "1.8");
  return svg.outerHTML;
}
export const btn = (id, ic, title, txt = "", cls = "", more = "") =>
  `<button type="button" class="${cls}" title="${esc(title)}" aria-label="${esc(title)}" data-do="${id}" ${more}>${ic ? icon(ic) : ""}${txt}</button>`;
export const range = (k, v, title, min = 0, max = 1, step = 0.01) =>
  `<input type="range" aria-label="${title}" title="${title}" data-key="${k}" min="${min}" max="${max}" step="${step}" value="${v}" style="--fill:${(100 * (v - min)) / (max - min)}%">`;
const sep = '<i class="sep"></i>';
export const desktopVersion = document.querySelector(
  'meta[name="openbeat-desktop"]',
)?.content;
export function shell(p, u) {
  return `<header>
 <div class="brand"><svg width="34" height="32" viewBox="0 0 36 32" fill="none" stroke="var(--lime)" stroke-width="4.4" stroke-linecap="round"><path d="M4 13v6m7-12v18m7-22v26m7-20v14m7-10v6"/></svg>OpenBeat <span>Studio</span></div>
 ${sep}${btn("project", null, "Project menu", "<b>" + esc(p.title) + "</b>" + icon("ChevronDown", 14), "project")}
 <span id="status"></span>
 <div class="push"></div>
 ${btn("share", "Share2", "Share & collaborate", u.shared ? "<span>Shared</span>" : "<span>Share</span>", "share-open")}
 ${btn("downloadApp", "FileDown", desktopVersion ? "OpenBeat Studio updates" : "Download OpenBeat Studio to your PC", desktopVersion ? "Updates" : "Get app", "get-app")}
 ${btn("undo", "Undo2", "Undo (Ctrl+Z)", "", "", u.undo ? "" : "disabled")}${btn("redo", "Redo2", "Redo (Ctrl+Shift+Z)", "", "", u.redo ? "" : "disabled")}
 ${sep}${btn("help", "Keyboard", "Keyboard shortcuts")}${btn("save", "Save", "Save project file (Ctrl+S)", "<span>Save</span>", "save")}
 ${btn("export", "Download", "Export mix as WAV", "Export", "primary")}
 </header>
 <section class="transport">
 <div class="tempo"><input type="number" min="40" max="240" aria-label="Tempo" value="${p.bpm}" id="bpm"><span>BPM</span></div>
 ${sep}${btn("timing", null, "Tempo & time signature", (p.meter ?? "4/4") + (p.tempos?.length ? " •" : ""), "signature " + (p.tempos?.length ? "on" : ""))}${sep}${btn("metro", "Metro", "Metronome", "", "toggle " + (u.metro ? "on" : ""))}
 ${btn("input", "Settings2", "Recording settings", "", "input-settings")}
 ${u.liveActive ? btn("monitorMute", u.monitorMuted ? "VolumeX" : "Headphones", u.monitorMuted ? "Unmute monitoring" : "Mute monitoring", '<span id="livePitch">' + (u.monitorMuted ? "Muted" : "Listening…") + "</span>", "monitoring " + (u.monitorMuted ? "" : "on")) : btn("live", "Headphones", "Live Tune", "<span>Live Tune</span>", "live-open " + (u.live ? "on" : ""))}
 <div class="central">${btn("loop", "Repeat2", "Loop song (L)", "", "toggle " + (u.loop ? "on" : ""))}${btn("back", "SkipBack", "Return to start (Home)")}${btn("stop", "Square", "Stop and rewind")}${btn("play", u.playing ? "Pause" : "Play", u.playing ? "Pause (Space)" : "Play (Space)", "", "play")}${btn("record", null, u.recording ? "Finish recording" : "Record microphone (R)", "<i></i>", "record " + (u.recording ? "active" : ""))}${sep}<time>00:00<span>.000</span></time></div>
 <div class="push"></div>
 <div class="meters"><i></i><i></i></div>
 ${btn("sound", p.master ? "Volume2" : "VolumeX", "Toggle master mute")}${range("master", p.master, "Master volume")}
 </section>
 <section class="tools">
 <div class="actions">${btn("add", "Plus", "Add track", "Add track", "raised")}${btn("import", "Upload", "Import audio", "Import")}</div>
 ${btn("select", "MousePointer2", "Select and drag (V)", "", "tool " + (u.tool === "select" ? "on" : ""))}${btn("cut", "Scissors", "Split tool (B)", "", "tool " + (u.tool === "cut" ? "on" : ""))}
 ${sep}${btn("duplicate", "Copy", "Duplicate clip (Ctrl+D)")}${btn("delete", "Trash2", "Delete clip")}
 ${btn("tune", "Waves", "Vocal Tune", "<span>Vocal Tune</span>", "vocal")}
 ${btn("automation", "ChartSpline", "Automation lanes (A)", "<span>Automation</span>", "auto-toggle " + (u.automation ? "on" : ""), 'aria-pressed="' + !!u.automation + '"')}
 ${btn("separate", "AudioLines", "AI Stems", "<span>AI Stems</span>", "ai-button")}
 ${btn("mastering", "SlidersVertical", "Mastering", "<span>Mastering</span>", "master-tool" + (p.mastering ? " on" : ""))}
 <div class="push"></div>
 ${btn("snap", "Magnet", "Toggle snapping", "", "toggle " + (u.snap ? "on" : ""))}
 <label class="choice"><select id="snap" aria-label="Snap interval">${[
   [0, "Bar"],
   [4, "1/4"],
   [2, "1/8"],
   [1, "1/16"],
 ]
   .map(
     ([k, v]) =>
       '<option value="' +
       k +
       '" ' +
       (u.grid === k ? "selected" : "") +
       ">" +
       v +
       "</option>",
   )
   .join("")}</select>${icon("ChevronDown", 13)}</label>
 ${sep}${btn("out", "ZoomOut", "Zoom out")}${range("zoom", u.zoom, "Timeline zoom", 0.5, 3, 0.125)}${btn("in", "ZoomIn", "Zoom in")}${btn("fit", "Maximize2", "Fit to song")}
 </section>
 <main><div class="arrangement"></div></main>
 <section id="dock"></section>`;
}
const controls = (t) =>
  btn("mute", null, "Mute " + t.name, "M", "ms " + (t.mute ? "muted" : "")) +
  btn("solo", null, "Solo " + t.name, "S", "ms " + (t.solo ? "solo" : ""));
export function timeline(p, u) {
  const bars = Math.max(16, Math.ceil(end(p) / barSteps(p)));
  let barCount = Math.max(bars, Math.ceil(16 / u.zoom));
  const unit = 100 / barCount / barSteps(p);
  const flags = new Map();
  for (const [s, bpm] of p.tempos ?? []) {
    const index = Math.floor(s / barSteps(p));
    flags.set(
      index,
      (flags.get(index) ?? "") +
        '<b class="tempoFlag" style="left:' +
        (100 * (s % barSteps(p))) / barSteps(p) +
        '%">' +
        bpm +
        "</b>",
    );
  }
  return (
    `<div class="ruler"><div class="labels"><span>TRACKS</span><span>${p.tracks.length}</span></div><div class="scale">${Array.from({ length: barCount }, (_, i) => "<span>" + (i + 1) + (flags.get(i) ?? "") + "</span>").join("")}</div></div>` +
    p.tracks
      .map(
        (
          t,
          i,
        ) => `<div class="lane ${u.t === t.id ? "chosen" : ""}" data-track="${t.id}" style="--color:${t.color}">
 <div class="labels"><div class="instrument">${icon(instruments[t.type][2], 21)}</div>
 <div class="info"><div><strong>${esc(t.name)}</strong>${btn("trackMenu", "Ellipsis", "Track options")}</div>
 <div>${controls(t)}${range("volume", t.volume, "Volume for " + esc(t.name))}</div></div></div>
 <div class="grid ${audible(p, t) ? "" : "silent"}">${t.clips.map((c) => `<div tabindex="0" role="button" class="clip ${c.muted ? "muted-clip" : ""} ${u.c === c.id ? "selected" : ""}" data-clip="${c.id}" style="left:${c.start * unit}%;width:calc(${c.length * unit}% - 3px)" title="${esc(c.name)} · Double-click for options"><b>${icon(["bass", "keys"].includes(t.type) ? "Music2" : "AudioLines", 13)}${esc(c.name)}</b><canvas></canvas><i class="trim"></i></div>`).join("")}</div></div>`,
      )
      .join("") +
    `<div class="blank"><div class="labels">${btn("add", "Plus", "Add a track")}</div><div class="grid"></div></div><div class="overlay"><div class="needle"></div></div>`
  );
}
export function paint(canvas, p, t, c, audio = false) {
  const w = (canvas.width = Math.min(8192, Math.ceil(canvas.clientWidth * 2))),
    h = (canvas.height = canvas.clientHeight * 2);
  if (!w || !h) return;
  const g = canvas.getContext("2d");
  g.fillStyle = t.color;
  if (!audio && ["bass", "keys"].includes(t.type)) {
    const pitches = c.pattern.map((n) => n[1]),
      lo = Math.min(...pitches),
      hi = Math.max(...pitches);
    const scale = w / c.length;
    for (let i = 0; i < c.length + c.offset; i += 64)
      for (const [at, n, l] of c.pattern) {
        const y = 4 + ((hi - n) * (h - 15)) / Math.max(1, hi - lo);
        g.beginPath();
        g.roundRect(
          (i + at - c.offset) * scale,
          y,
          Math.max(1, l * scale - 3),
          Math.min(8, (h / (hi - lo + 1)) * 1.65),
          2,
        );
        g.fill();
      }
    return;
  }
  const b = bufferFor(t, c, p.bpm);
  if (!b) return;
  const data = b.getChannelData(0),
    samplesPerPx = (c.length * stepTime(p) * b.sampleRate) / w,
    off = c.offset * stepTime(p) * b.sampleRate;
  const peaks = [];
  let peak = 0.01;
  for (let x = 0; x < w; x += 3) {
    let amp = 0;
    const from =
      t.type === "audio"
        ? duration(p, c.start, (x * c.length) / w) * b.sampleRate
        : x * samplesPerPx;
    const count =
      t.type === "audio"
        ? duration(p, c.start + (x * c.length) / w, (3 * c.length) / w) *
          b.sampleRate
        : 3 * samplesPerPx;
    for (let j = 0; j < count; j += Math.max(1, count / 81)) {
      let k = Math.floor(off + from + j);
      if (t.type !== "audio") k %= data.length;
      amp = Math.max(amp, Math.abs(data[k] || 0));
    }
    peaks.push(amp);
    peak = Math.max(peak, amp);
  }
  peaks.forEach((a, i) => {
    const y = Math.max(1, h * 0.47 * (a / peak) ** 0.77);
    g.fillRect(i * 3, h / 2 - y, 2.2, y * 2);
  });
  if (c.fadeIn || c.fadeOut) {
    g.fillStyle = "#0006";
    g.strokeStyle = "#fff9";
    g.lineWidth = 2;
    for (const [start, x] of [
      [0, w * c.fadeIn],
      [w, w * (1 - c.fadeOut)],
    ]) {
      if (!Number.isFinite(x) || x === start) continue;
      g.beginPath();
      g.moveTo(start, h);
      g.lineTo(x, 0);
      g.lineTo(start, 0);
      g.fill();
      g.stroke();
    }
  }
}
const notes = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
export function dock(p, u, t, c) {
  const drum = t?.type === "drums",
    audio = t?.type === "audio";
  const name = drum ? "Drum Machine" : audio ? "Audio Editor" : "Piano Roll";
  const tabs =
    btn(
      "editor",
      "Grid2X2",
      "Clip editor",
      t ? name : "Editor",
      u.tab === "editor" ? "tab active" : "tab",
    ) +
    btn(
      "mixer",
      "SlidersVertical",
      "Mixer",
      "Mixer",
      u.tab === "mixer" ? "tab active" : "tab",
    ) +
    btn(
      "fx",
      "SlidersHorizontal",
      "Track effects",
      "Effects",
      u.tab === "fx" ? "tab active" : "tab",
    );
  let tools = "",
    body = "";
  const empty = (msg, button) =>
    '<div class="empty">' + msg + button + "</div>";
  if (u.tab === "mixer") {
    tools =
      btn("autoMix", "SlidersHorizontal", "Auto balance", "Auto balance") +
      btn("mastering", "SlidersVertical", "Mastering", "Mastering");
    body =
      '<div class="mixer">' +
      p.tracks
        .map(
          (r) =>
            `<div style="--color:${r.color}" data-track="${r.id}"><strong>${esc(r.name)}</strong><div>${controls(r)}</div><label>Level ${range("volume", r.volume, "Level")}</label><label>Pan ${range("pan", r.pan, "Pan", -1, 1)}</label></div>`,
        )
        .join("") +
      "</div>";
  } else if (!t)
    body = empty(
      "Add an instrument or import audio to begin.",
      btn("add", "Plus", "Add track", "Add track", "raised"),
    );
  else if (u.tab === "fx") {
    tools =
      '<strong style="color:' +
      t.color +
      '">' +
      esc(t.name) +
      "</strong>" +
      btn("rack", "AudioLines", "EQ and processing", "EQ & processing") +
      btn("reset", "RotateCcw", "Reset effects", "Reset");
    body =
      '<div class="effects">' +
      [
        ["filter", "Low-pass filter", 200, 20000, 1],
        ["drive", "Drive", 0, 1, 0.01],
        ["echo", "Echo", 0, 1, 0.01],
      ]
        .map(
          ([k, n, min, max, step]) =>
            `<label>${n}<output>${k === "filter" ? t[k] + " Hz" : Math.round(t[k] * 100) + "%"}</output>${range(k, t[k], n, min, max, step)}</label>`,
        )
        .join("") +
      "</div>";
  } else if (!c)
    body = empty(
      "This track is empty.",
      audio
        ? btn("import", "Upload", "Import audio", "Import")
        : btn("newClip", "Plus", "New clip", "Create clip"),
    );
  else if (audio) {
    tools =
      btn("split", "Scissors", "Split at playhead", "Split") +
      btn("duplicate", "Copy", "Duplicate clip", "Duplicate");
    body = `<div class="audioedit"><div class="wave"><canvas></canvas><button class="fade-handle" data-fade="fadeIn" title="Drag fade in" style="left:${100 * (c.fadeIn || 0)}%"></button><button class="fade-handle" data-fade="fadeOut" title="Drag fade out" style="left:${100 * (1 - (c.fadeOut || 0))}%"></button></div><div class="cliptools">${btn("fades", "SlidersHorizontal", "Clip gain and fades", "Gain & fades")}${btn("tune", "Waves", "Tune audio clip", "Vocal Tune")}${btn("cleanup", "AudioLines", "Vocal Cleanup", "Vocal Cleanup")}</div></div>`;
  } else {
    tools =
      (drum
        ? `<label class="choice kit">${icon("Drum", 16)}<select id="kit" aria-label="Drum kit">${kits.map((n, i) => '<option value="' + i + '" ' + (t.kit === i ? "selected" : "") + ">" + n + "</option>").join("")}</select>${icon("ChevronDown", 14)}</label>`
        : `<label class="choice duration"><select id="duration" aria-label="Note length">${[1, 2, 4, 8, 16].map((n) => '<option value="' + n + '" ' + (u.duration === n ? "selected" : "") + ">1/" + 16 / n + "</option>").join("")}</select>${icon("ChevronDown", 14)}</label>` +
          Array.from({ length: 4 }, (_, i) =>
            btn(
              "bar",
              null,
              "Pattern page " + (i + 1),
              i + 1,
              u.bar === i ? "on" : "",
              'data-bar="' + i + '"',
            ),
          ).join("")) +
      '<span class="steps">16 steps</span>' +
      sep +
      (drum ? btn("random", "Shuffle", "Randomize pattern", "Randomize") : "") +
      btn("clear", "RotateCcw", "Clear pattern", "Clear");
    const start = u.bar * 16;
    const rows = drum
      ? voices.map((name, i) => [i, name])
      : Array.from({ length: 77 }, (_, i) => [
          96 - i,
          notes[(96 - i) % 12] + (Math.floor((96 - i) / 12) - 1),
        ]);
    body =
      `<div class="sequence ${drum ? "" : "piano"}" style="--color:${t.color}"><div class="seqrow numbers"><div></div>${Array.from({ length: 16 }, (_, i) => "<b>" + (i + 1) + "</b>").join("")}</div>` +
      rows
        .map(
          ([n, name]) =>
            `<div class="seqrow"><button class="voice" data-preview="${n}">${drum ? "<i></i>" : ""}${name}${drum ? icon("Volume2", 14) : ""}</button>${Array.from(
              { length: 16 },
              (_, i) => {
                const note = drum
                  ? c.pattern[n].includes(i)
                  : c.pattern.find(
                      ([s, k, l]) =>
                        k === n && start + i >= s && start + i < s + l,
                    );
                return `<button aria-label="${name} step ${i + 1}" aria-pressed="${!!note}" data-row="${n}" data-step="${i}" class="step ${note ? "hit" : ""} ${!drum && note && note[0] !== start + i ? "held" : ""}"></button>`;
              },
            ).join("")}</div>`,
        )
        .join("") +
      "</div>";
  }
  return (
    '<div class="dockhead">' +
    tabs +
    '<div class="push"></div>' +
    (u.closed ? "" : tools + sep) +
    btn(
      "collapse",
      u.closed ? "ChevronUp" : "ChevronDown",
      "Toggle bottom panel",
    ) +
    "</div>" +
    (u.closed ? "" : body)
  );
}

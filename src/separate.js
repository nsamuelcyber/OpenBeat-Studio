import Worker from "./separate-worker.js?worker&inline";
import { panel, field } from "./panels";
import { icon } from "./view";
import { wav, bufferFor, render } from "./audio";
import { barSteps, duration, lengthFor } from "./timing";
import { stepTime, track, uid } from "./song";
import { zipSync } from "fflate";
const labels = {
  vocals: ["Vocals", "#ef94d7", "Mic"],
  drums: ["Drums", "#ff806d", "Drum"],
  bass: ["Bass", "#b194ff", "AudioLines"],
  other: ["Other", "#52dfbf", "Piano"],
  instrumental: ["Instrumental", "#62b6ff", "Music2"],
};

async function binary(name, signal) {
  const tag = document.getElementById(name);
  if (tag) {
    if (Uint8Array.fromBase64)
      return Uint8Array.fromBase64(tag.textContent).buffer;
    const str = atob(tag.textContent),
      a = new Uint8Array(str.length);
    for (let i = 0; i < a.length; i++) a[i] = str.charCodeAt(i);
    return a.buffer;
  }
  const response = await fetch(new URL(name, document.baseURI), { signal });
  if (!response.ok)
    throw Error(
      "AI files unavailable. Reopen the studio online or use the full download.",
    );
  return response.arrayBuffer();
}
export function separator({ ctx, p, t, c, asset, download, add, at }) {
  const selected = t?.type === "audio" && c;
  const box = panel(
    "AI Stems",
    "Separate a mixed recording on this device. Your audio stays local.",
    `<div class="stemsource">
 <button class="raised" id="browseMix">${icon("Upload")}Choose audio</button>
 <input id="mixFile" type="file" accept="audio/*" hidden>
 ${selected ? '<button class="raised" id="useClip">Selected clip</button>' : ""}
 ${p.tracks.length ? '<button class="raised" id="mixDemo">First 4 bars of mix</button>' : ""}
 </div>
 <p id="sourceName"></p>
 <div class="fields">
 ${field("layout", "Output", [
   ["four", "Vocals, drums, bass, other"],
   ["pair", "Vocals and instrumental"],
 ])}
 ${field("quality", "Processing", ["Standard", "Fine"])}</div>
 <div class="stemicons"></div>
 <div id="job" role="status"></div><progress hidden id="jobBar"></progress>
 <div id="results"></div>
 <div class="panelbuttons"><button id="cancelJob">Cancel</button>
 <button id="zipJob" hidden class="raised">Download ZIP</button>
 <button id="runJob" class="primary">Separate audio</button>
 <button id="addJob" class="primary" hidden>Add tracks</button></div>`,
  );
  const $ = (id) => box.querySelector("#" + id);
  let input,
    worker,
    player,
    results,
    job,
    adding = false;
  const stop = () => {
    player?.stop();
    player = null;
    box
      .querySelectorAll(".stemlisten")
      .forEach((el) => (el.textContent = "Play"));
  };
  function reset(next) {
    stop();
    input = next;
    results = null;
    $("sourceName").textContent = next
      ? next.name
      : "Choose a file or select an audio clip in the timeline.";
    $("job").textContent =
      "SCNet uses substantial memory. Try a short clip first. Fine takes longer.";
    $("runJob").disabled = !next;
    $("runJob").hidden = false;
    $("results").replaceChildren();
    $("addJob").hidden = $("zipJob").hidden = true;
    $("layout").disabled = $("quality").disabled = false;
    $("jobBar").hidden = true;

    box.querySelector(".stemicons").innerHTML = (
      $("layout").value === "pair"
        ? ["vocals", "instrumental"]
        : ["vocals", "drums", "bass", "other"]
    )
      .map(
        (k) =>
          '<span style="color:' +
          labels[k][1] +
          '">' +
          icon(labels[k][2]) +
          labels[k][0] +
          "</span>",
      )
      .join("");
  }
  const use = () => reset({ name: "Clip · " + c.name, clip: true });
  if (selected) {
    $("useClip").onclick = use;
    use();
  } else reset(null);
  $("layout").onchange = $("quality").onchange = () => reset(input);
  $("browseMix").onclick = () => $("mixFile").click();
  $("mixFile").onchange = (e) => {
    const file = e.target.files[0];
    if (file) reset({ file, name: file.name });
  };
  if ($("mixDemo"))
    $("mixDemo").onclick = () =>
      reset({ mix: true, name: "Project mix · first 4 bars" });
  function dispose() {
    job?.abort();
    worker?.terminate();
    stop();
  }
  box.addEventListener("close", dispose);
  box.oncancel = (e) => {
    if (adding) e.preventDefault();
  };
  $("cancelJob").onclick = () => box.close();
  function busy(on) {
    box
      .querySelectorAll(".stemsource button,select,#runJob")
      .forEach((el) => (el.disabled = on));
    $("jobBar").hidden = !on;
  }
  function fail(err) {
    dispose();
    busy(false);
    $("job").textContent =
      "Separation failed. " +
      (err?.message || String(err)).slice(0, 210) +
      " Try a shorter clip in desktop Chrome.";
  }
  function show(stems, rate) {
    worker.terminate();
    busy(false);
    results = [];
    for (const [key, channels] of Object.entries(stems)) {
      const [name, color] = labels[key];
      const b = ctx.createBuffer(2, channels[0].length, rate);
      b.copyToChannel(channels[0], 0);
      b.copyToChannel(channels[1] || channels[0], 1);
      const row = document.createElement("div");
      row.className = "stemrow";
      row.innerHTML =
        '<input checked aria-label="Include ' +
        name +
        '" type="checkbox"><b style="color:' +
        color +
        '">' +
        name +
        '</b><canvas width="520" height="58"></canvas><button class="stemlisten">Play</button>';
      const canvas = row.querySelector("canvas"),
        g = canvas.getContext("2d"),
        a = channels[0];
      g.fillStyle = color;
      for (let x = 0; x < 520; x += 4) {
        let peak = 0;
        for (
          let i = Math.floor((x * a.length) / 520);
          i < ((x + 4) * a.length) / 520;
          i += Math.max(1, Math.floor(a.length / 50000))
        )
          peak = Math.max(peak, Math.abs(a[i] || 0));
        const amp = Math.max(1, Math.min(28, Math.sqrt(peak) * 30));
        g.fillRect(x, 29 - amp, 3, 2 * amp);
      }
      const listen = row.querySelector("button");
      listen.onclick = () => {
        const was = listen.textContent === "Stop";
        stop();
        if (was) return;
        ctx.resume();
        player = ctx.createBufferSource();
        player.buffer = b;
        const volume = ctx.createGain();
        volume.gain.value = p.master;
        player.connect(volume).connect(ctx.destination);
        listen.textContent = "Stop";
        player.onended = (e) => {
          if (e.target === player) stop();
        };
        player.start();
      };
      $("results").append(row);
      results.push({ name, color, b, check: row.querySelector("input") });
    }
    $("job").textContent =
      "Listen and select stems to keep. " +
      (input.clip ? "Adding tracks mutes the source clip." : "");
    $("runJob").hidden = true;
    $("zipJob").hidden = $("addJob").hidden = false;
  }
  $("runJob").onclick = async () => {
    try {
      busy(true);
      job = new AbortController();
      $("job").textContent = "Preparing audio…";
      $("jobBar").removeAttribute("value");
      const b = input.clip
        ? bufferFor(t, c)
        : await ctx.decodeAudioData(
            await (
              input.mix ? await render(p, barSteps(p) * 4) : input.file
            ).arrayBuffer(),
          );
      const rate = b.sampleRate,
        offset = input.clip ? Math.round(c.offset * stepTime(p) * rate) : 0;
      const count = input.clip
        ? Math.round(duration(p, c.start, c.length) * rate)
        : b.length;
      if (count < rate * 0.1) throw Error("Select at least 0.1 seconds.");
      const channels = [0, 1].map((i) =>
        b
          .getChannelData(Math.min(i, b.numberOfChannels - 1))
          .slice(offset, offset + count),
      );
      $("job").textContent = "Loading the local model…";
      const [model, wasm] = await Promise.all(
        ["scnet.int8.onnx", "inference.wasm"].map((name) =>
          binary(name, job.signal),
        ),
      );
      if (!box.open) return;
      worker = new Worker();
      worker.onmessage = ({ data }) => {
        if (data.error) return fail(Error(data.error));
        if (data.stems) {
          show(data.stems, rate);
          return;
        }
        $("job").textContent =
          "Separating section " + data.chunk + " of " + data.totalChunks + "…";
        $("jobBar").max = data.totalChunks;
        $("jobBar").value = data.chunk - 0.5;
      };
      worker.onerror = fail;
      worker.postMessage(
        {
          channels,
          model,
          wasm,
          rate,
          mode: $("layout").value,
          quality: $("quality").value,
        },
        [model, wasm, ...channels.map((a) => a.buffer)],
      );
    } catch (err) {
      if (box.open) fail(err);
    }
  };
  async function finish(zip) {
    const chosen = results.filter((r) => r.check.checked);
    if (!chosen.length) {
      $("job").textContent = "Select at least one stem.";
      return;
    }
    stop();
    adding = true;
    box
      .querySelectorAll("button,input,select")
      .forEach((el) => (el.disabled = true));
    const files = {},
      rows = [],
      assets = {};
    try {
      for (const { name, color, b } of chosen) {
        $("job").textContent = "Preparing " + name + "…";
        const file = wav(b);
        if (zip) {
          files[name + ".wav"] = new Uint8Array(await file.arrayBuffer());
          continue;
        }
        const { id, data } = await asset(file);
        const row = track("audio", true);
        row.name = name;
        row.color = color;
        row.volume = input.clip ? t.volume : 1;
        if (input.mix) row.mute = true;
        row.clips = [
          {
            id: uid(),
            name,
            asset: id,
            start: input.clip ? c.start : input.mix ? 0 : at,
            offset: 0,
            length: lengthFor(
              p,
              input.clip ? c.start : input.mix ? 0 : at,
              b.duration,
            ),
          },
        ];
        assets[id] = data;
        rows.push(row);
      }
      if (zip) {
        download(
          new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }),
          " - AI stems.zip",
        );
        $("job").textContent = "ZIP prepared.";
      } else {
        add(rows, assets, input.clip ? c : null);
        box.close();
      }
    } catch (e) {
      $("job").textContent = e.message;
    } finally {
      adding = false;
      box
        .querySelectorAll("button,input,select")
        .forEach((el) => (el.disabled = false));
    }
  }
  $("zipJob").onclick = () => finish(true);
  $("addJob").onclick = () => finish(false);
}

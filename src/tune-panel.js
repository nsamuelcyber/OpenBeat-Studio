import VoiceWorker from "./voice-worker.js?worker&inline";
import { names, scales, midi, label, nearest, guessKey, melody } from "./voice";
import { field, panel, slider, sliders } from "./panels";
import { icon } from "./view";
import { wav } from "./audio";

const presets = {
  Natural: [65, 45, 0, 0],
  "Hard tune": [100, 0, 0, 0],
  "Soft touch": [32, 90, 0, 0],
  "Fifth above": [92, 20, 7, 0],
  "Low double": [80, 32, -12, 0],
  "Deep voice": [80, 20, 0, -5],
  "High voice": [86, 15, 0, 5],
  "Stretch only": [0, 0, 0, 0],
};
export function practice(ctx) {
  const rate = ctx.sampleRate,
    b = ctx.createBuffer(2, rate * 4, rate);
  let phase = 0;
  const a = b.getChannelData(0);
  for (let i = 0; i < a.length; i++) {
    const t = i / rate,
      s = t % 0.5;
    const n = [57.32, 59.74, 62.31, 63.68, 66.72, 64.3, 59.74, 57.2][
      Math.floor(2 * t)
    ];
    phase +=
      (440 *
        2 **
          ((n + 0.11 * Math.sin(32 * t) - 0.44 * Math.exp(-45 * s) - 69) / 12) *
        2 *
        Math.PI) /
      rate;
    a[i] =
      0.28 *
      (Math.sin(phase) +
        0.49 * Math.sin(phase * 2) +
        0.29 * Math.sin(phase * 3) +
        0.2 * Math.sin(phase * 5)) *
      Math.min(1, 30 * s, 17 * (0.5 - s));
  }
  b.copyToChannel(a, 1);
  return wav(b);
}

export function tunePanel({
  ctx,
  buffer,
  offset,
  duration,
  title,
  bpm,
  download,
  apply,
  addMelody,
  volume,
}) {
  const rate = buffer.sampleRate,
    start = Math.round(offset * rate);
  const channels = Array.from(
    { length: Math.min(2, buffer.numberOfChannels) },
    (_, i) =>
      buffer
        .getChannelData(i)
        .slice(start, start + Math.round(duration * rate)),
  );
  const box = panel(
    "Vocal Tune",
    title + "  ·  " + duration.toFixed(2) + " s  ·  Best with one voice",
    `<div class="pitchmap"><canvas width="1250" height="210"></canvas><button id="keyGuess" disabled>Suggest key</button><span id="reading">Finding notes…</span></div>
 <div class="fields three">
 ${field("preset", "Preset", Object.keys(presets))}
 ${field(
   "key",
   "Key",
   names.map((n, i) => [i, n]),
 )}
 ${field("scale", "Scale", [...Object.keys(scales), "Custom"])}</div>
 <div class="pitchkeys">${names.map((n, i) => '<button data-note="' + i + '">' + n + "</button>").join("")}</div>
 <div class="fields">
 ${slider("amount", "Correction", 0, 100, 65, "%")}${slider("speed", "Retune time", 0, 180, 45, " ms")}
 ${slider("transpose", "Transpose", -12, 12, 0, " st")}${slider("stretch", "Duration", 50, 200, 100, "%")}
 ${field("harmony", "Harmony", [
   [0, "Off"],
   [3, "+3 semitones"],
   [4, "+4 semitones"],
   [7, "+7 semitones"],
   [-5, "−5 semitones"],
   [-12, "Octave below"],
   [12, "Octave above"],
 ])}
 <label class="check"><input type="checkbox" id="clean">Clean low rumble & quiet gaps</label>
 </div>
 <details><summary>Fine-tune individual notes</summary><div class="fields"><label>Detected note<select id="segment"></select></label>${slider("cents", "Offset", -200, 200, 0, " cents")}</div></details>
 <div class="panelbuttons">
 <button id="dry">${icon("Play", 14)}Original</button><button id="wet" class="raised" disabled>${icon("Headphones", 15)}Preview</button>
 <button id="stopVoice">Stop</button><button id="midi" disabled>${icon("Download", 14)}MIDI</button>
 <button id="toNotes" disabled>Piano roll</button>
 <button class="primary" id="applyVoice" disabled>Apply to clip</button></div>`,
  );
  const $ = (id) => box.querySelector("#" + id);
  const update = sliders(box),
    worker = new VoiceWorker();
  let analysis,
    allowed = [...scales.Chromatic],
    edits = {},
    source,
    busy = false,
    action;
  function stop() {
    source?.stop();
    source = null;
  }
  function play(b, at = 0, len = b.duration) {
    stop();
    ctx.resume();
    source = ctx.createBufferSource();
    source.buffer = b;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(ctx.destination);
    source.start(0, at, len);
  }
  box.addEventListener("close", () => {
    worker.terminate();
    stop();
  });
  const opts = () => ({
    allowed,
    amount: +$("amount").value / 100,
    speed: +$("speed").value,
    transpose: +$("transpose").value,
    harmony: +$("harmony").value,
    stretch: +$("stretch").value / 100,
    edits,
    clean: $("clean").checked,
  });
  function paint() {
    box
      .querySelectorAll("[data-note]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", allowed.includes(+b.dataset.note)),
      );
    if (!analysis) return;
    const canvas = box.querySelector("canvas"),
      g = canvas.getContext("2d");
    const { notes, regions } = analysis,
      w = canvas.width,
      h = canvas.height;
    const shift = +$("transpose").value;
    const low =
        notes.reduce((n, k) => (k ? Math.min(n, k) : n), 120) -
        2 +
        Math.min(0, shift),
      high = Math.max(
        low + 8,
        notes.reduce((n, k) => Math.max(n, k), 0) + 2 + Math.max(0, shift),
      );
    const x = (i) => (w * i) / notes.length,
      y = (n) => (h * (high - n)) / (high - low);
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#393b45";
    for (let n = Math.ceil(low); n <= high; n++) g.fillRect(0, y(n), w, 1);
    const settings = opts();
    g.fillStyle = "#b598ff";
    notes.forEach((n, i) => {
      if (n) g.fillRect(x(i), y(n), Math.max(2, x(1)), 5);
    });
    regions.forEach(({ from, to, pitch }, i) => {
      const target =
        pitch +
        (nearest(pitch, allowed) - pitch) * settings.amount +
        settings.transpose +
        (edits[i] || 0) / 100;
      g.fillStyle =
        box.querySelector("details").open && i === +$("segment").value
          ? "white"
          : "#bcf976";
      g.fillRect(
        x(from),
        Math.max(1, Math.min(h - 6, y(target))),
        x(to - from),
        5,
      );
    });
    $("reading").textContent = busy
      ? "Processing…"
      : regions.length
        ? regions.length + " notes · original in purple · target in green"
        : "No sustained pitch detected";
  }
  function scale() {
    allowed = (scales[$("scale").value] || scales.Chromatic).map(
      (n) => (n + +$("key").value) % 12,
    );
    paint();
  }
  box.querySelector(".pitchkeys").onclick = (e) => {
    if (!e.target.dataset.note) return;
    const n = +e.target.dataset.note;
    if (!allowed.includes(n)) allowed.push(n);
    else if (allowed.length > 1) allowed = allowed.filter((v) => v !== n);
    $("scale").value = "Custom";
    paint();
  };
  box.oninput = (e) => {
    const id = e.target.id;
    if (id === "preset") {
      ["amount", "speed", "harmony", "transpose"].forEach(
        (k, i) => ($(k).value = presets[e.target.value][i]),
      );
    }
    if (id === "scale" || id === "key") {
      if (id === "key" && $("scale").value === "Custom")
        $("scale").value = "Major";
      scale();
    }
    if (id === "segment") $("cents").value = edits[$("segment").value] || 0;
    if (id === "cents") edits[$("segment").value] = +$("cents").value;
    update();
    paint();
  };
  box.querySelector("details").ontoggle = paint;
  box.querySelector("canvas").onclick = (e) => {
    if (!analysis) return;
    const f = (e.offsetX / e.target.clientWidth) * analysis.notes.length;
    const i = analysis.regions.findIndex((r) => f >= r.from && f < r.to);
    if (i < 0) return;
    box.querySelector("details").open = true;
    $("segment").value = i;
    $("cents").value = edits[i] || 0;
    update();
    paint();
  };
  function lock(v) {
    busy = v;
    box
      .querySelectorAll(
        "select, input, .pitchkeys button, #wet, #applyVoice, #dry",
      )
      .forEach((el) => (el.disabled = v));
    $("midi").disabled = v || !analysis?.regions.length;
    $("toNotes").disabled = $("midi").disabled;
    $("keyGuess").disabled = $("midi").disabled;
    paint();
  }
  $("dry").onclick = () => play(buffer, offset, duration);
  $("stopVoice").onclick = stop;
  $("keyGuess").onclick = () => {
    const key = guessKey(analysis.regions);
    if (!key) {
      $("reading").textContent = "Need at least three different notes.";
      return;
    }
    $("key").value = key.root;
    $("scale").value = key.scale;
    scale();
    $("reading").textContent =
      "Estimated " +
      names[key.root] +
      " " +
      key.scale.toLowerCase() +
      " · check by ear";
  };
  $("toNotes").onclick = () => {
    addMelody(melody(analysis, rate, bpm, opts()));
    box.close();
  };
  $("midi").onclick = () =>
    download(
      new Blob([midi(analysis, rate, bpm, opts())], { type: "audio/midi" }),
      ".mid",
    );
  for (const id of ["wet", "applyVoice"])
    $(id).onclick = () => {
      action = id;
      stop();
      lock(true);
      worker.postMessage({ opts: opts() });
    };
  worker.onmessage = async ({ data }) => {
    if (data.analysis) {
      analysis = data.analysis;
      $("segment").innerHTML = analysis.regions
        .map(
          ({ pitch, from }, i) =>
            '<option value="' +
            i +
            '">' +
            label(pitch) +
            " · " +
            ((from * analysis.hop) / rate).toFixed(2) +
            " s</option>",
        )
        .join("");
      lock(false);
    } else {
      try {
        const a = data.output,
          b = ctx.createBuffer(2, a[0].length, rate);
        b.copyToChannel(a[0], 0);
        b.copyToChannel(a[1] || a[0], 1);
        if (action === "wet") play(b);
        else {
          await apply(wav(b));
          box.close();
        }
        lock(false);
      } catch (error) {
        lock(false);
        $("reading").textContent = error.message;
      }
    }
  };
  worker.onerror = () => {
    $("reading").textContent =
      "Could not process this clip. Try a shorter section.";
  };
  scale();
  worker.postMessage(
    { channels, rate },
    channels.map((a) => a.buffer),
  );
}

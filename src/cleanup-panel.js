import Worker from "./cleanup-worker.js?worker&inline";
import { panel, slider, sliders, field } from "./panels";
import { wav } from "./audio";

export function cleanupPanel({
  ctx,
  buffer,
  offset,
  duration,
  title,
  volume,
  apply,
}) {
  const rate = buffer.sampleRate,
    first = Math.round(offset * rate);
  const original = [0, 1].map((i) =>
    buffer
      .getChannelData(Math.min(i, buffer.numberOfChannels - 1))
      .subarray(first, first + Math.round(duration * rate)),
  );
  const length = original[0].length;
  const box = panel(
    "Vocal Cleanup",
    title +
      " · " +
      (length / rate).toFixed(1) +
      " seconds · On-device processing",
    '<canvas class="cleanWave" width="1200" height="176" aria-label="Clip waveform"></canvas>' +
      '<div class="fields">' +
      slider("noise", "Noise reduction", 0, 100, 78, "%") +
      slider("room", "Reverb reduction", 0, 100, 58, "%") +
      field("profile", "Noise profile", [
        ["auto", "Auto · whole clip"],
        ["intro", "Learn first 0.5 s"],
      ]) +
      slider("decay", "Room decay", 0.2, 2, 0.7, " s", 0.1) +
      "</div>" +
      '<small id="cleanHint"></small><progress id="cleanBar" max="1" hidden></progress>' +
      '<div class="panelbuttons"><button class="raised" id="dryVoice">Original</button><button class="raised" id="cleanVoice">Cleaned</button><button class="raised" id="removed">Removed</button><button class="primary" id="useClean">Apply to clip</button></div>',
  );
  const $ = (id) => box.querySelector("#" + id);
  sliders(box);
  let worker, processed, player, active;
  const hint = $("cleanHint"),
    bar = $("cleanBar");
  function draw(data, color) {
    const canvas = box.querySelector("canvas"),
      g = canvas.getContext("2d");
    g.clearRect(0, 0, 1200, 176);
    g.fillStyle = color;
    for (let i = 0; i < 400; i++) {
      let peak = 0;
      for (
        let k = Math.floor((i * length) / 400);
        k < ((i + 1) * length) / 400;
        k++
      )
        peak = Math.max(peak, Math.abs(data[k]));
      const h = Math.min(86, Math.max(1, peak * 104));
      g.fillRect(3 * i, 88 - h, 2, 2 * h);
    }
  }
  function stop() {
    player?.stop();
    player = null;
    active?.classList.remove("listening");
    active = null;
  }
  function toBuffer(channels) {
    const b = ctx.createBuffer(2, length, rate);
    channels.forEach((a, i) => b.copyToChannel(a, i));
    return b;
  }
  function listen(id, channels, color) {
    const was = active;
    stop();
    if (was === $(id)) return;
    ctx.resume();
    const node = ctx.createBufferSource(),
      gain = ctx.createGain();
    gain.gain.value = volume;
    node.buffer = toBuffer(channels);
    node.connect(gain).connect(ctx.destination);
    active = $(id);
    active.classList.add("listening");
    player = node;
    node.onended = () => {
      if (player === node) stop();
    };
    node.start();
    draw(channels[0], color);
  }
  function release() {
    stop();
    worker?.terminate();
    worker = null;
  }
  function process() {
    release();
    processed = null;
    $("cleanVoice").disabled =
      $("removed").disabled =
      $("useClean").disabled =
        true;
    draw(original[0], "#b0b6c4");
    if (!length) {
      hint.textContent = "This clip is empty.";
      $("dryVoice").disabled = true;
      return;
    }
    hint.textContent = "Analyzing noise and room reflections…";
    bar.hidden = false;
    bar.value = 0;
    const settings = {
      profile: $("profile").value,
      noise: +$("noise").value,
      room: +$("room").value,
      decay: +$("decay").value,
    };
    function fail() {
      release();
      bar.hidden = true;
      hint.textContent = "Could not process this audio. Try a shorter clip.";
    }
    try {
      const task = (worker = new Worker());
      task.onerror = fail;
      task.onmessage = ({ data }) => {
        if (task !== worker) return;
        if (data.error) return fail();
        if (!data.result) {
          bar.value = data.progress;
          return;
        }
        processed = data.result;
        task.terminate();
        worker = null;
        bar.hidden = true;
        $("cleanVoice").disabled =
          $("removed").disabled =
          $("useClean").disabled =
            false;
        hint.textContent =
          settings.profile === "intro"
            ? "Use this profile only when the first half second contains room noise alone."
            : "Listen to Removed. If you hear words, lower the reduction amounts.";
        if (!active) draw(processed[0], "#82e2cb");
      };
      const channels = original.map((a) => a.slice());
      task.postMessage(
        { channels, rate, settings },
        channels.map((a) => a.buffer),
      );
    } catch {
      fail();
    }
  }
  box.addEventListener("input", () => {
    release();
    $("cleanVoice").disabled =
      $("removed").disabled =
      $("useClean").disabled =
        true;
    hint.textContent = "Release to update the preview.";
  });
  box.addEventListener("change", process);
  $("dryVoice").onclick = () => listen("dryVoice", original, "#b0b6c4");
  $("cleanVoice").onclick = () => listen("cleanVoice", processed, "#82e2cb");
  $("removed").onclick = () =>
    listen(
      "removed",
      original.map((a, i) => a.map((v, k) => v - processed[i][k])),
      "#ffb581",
    );
  $("useClean").onclick = async () => {
    release();
    const controls = box.querySelectorAll("button,select,input");
    controls.forEach((el) => (el.disabled = true));
    box.oncancel = (e) => e.preventDefault();
    try {
      await apply(wav(toBuffer(processed)));
      box.close();
    } catch {
      controls.forEach((el) => (el.disabled = false));
      box.oncancel = null;
      hint.textContent =
        "Unable to save the cleaned clip. Try a shorter selection.";
    }
  };
  box.addEventListener("close", release);
  process();
}

import { barSteps, beatSteps, clock, duration } from "./timing.js";
import { panel, field, slider, sliders } from "./panels";
export const recording = {
  device: "",
  bars: 0,
  latency: 0,
  punch: 0,
  replace: false,
};
export const microphone = (id) =>
  navigator.mediaDevices.getUserMedia({
    audio: {
      deviceId: id ? { exact: id } : undefined,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
function beep(ctx, time, volume = 0.1) {
  const osc = ctx.createOscillator(),
    v = ctx.createGain();
  osc.frequency.value = 1350;
  v.gain.setValueAtTime(volume, time);
  v.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
  osc.connect(v).connect(ctx.destination);
  osc.start(time);
  osc.stop(time + 0.05);
}
// Estimate round-trip delay from three quiet speaker clicks captured by the mic.
async function calibrate(ctx, device, box) {
  const stream = await microphone(device);
  try {
    if (!box.open) return;
    const rec = new MediaRecorder(stream),
      chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const pending = new Promise((resolve, reject) => {
      rec.onstop = resolve;
      rec.onerror = reject;
    });
    const start = ctx.currentTime;
    rec.start();
    for (const t of [0.4, 1.2, 2]) beep(ctx, start + t, 0.17);
    await new Promise((resolve) => setTimeout(resolve, 2700));
    rec.stop();
    await pending;
    const buffer = await ctx.decodeAudioData(
      await new Blob(chunks).arrayBuffer(),
    );
    const a = buffer.getChannelData(0),
      rate = buffer.sampleRate;
    const offsets = [0.4, 1.2, 2]
      .map((time) => {
        let peak = 0,
          at = 0;
        for (let ms = 0; ms < 480; ms += 2) {
          let x = 0,
            y = 0;
          for (let j = 0; j < rate * 0.01; j++) {
            const phase = (j * 2 * Math.PI * 1350) / rate,
              v = a[Math.round((time + ms / 1000) * rate) + j] || 0;
            x += v * Math.cos(phase);
            y += v * Math.sin(phase);
          }
          const strength = Math.hypot(x, y);
          if (strength > peak) {
            peak = strength;
            at = ms;
          }
        }
        return peak > 0.06 ? at : NaN;
      })
      .sort((a, b) => a - b);
    if (
      !Number.isFinite(offsets[0] + offsets[1] + offsets[2]) ||
      offsets[2] - offsets[0] > 35
    )
      throw Error(
        "Clicks unclear. Use speakers near the mic or adjust manually.",
      );
    return offsets[1];
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}
export function recordingPanel(audio) {
  const box = panel(
    "Recording settings",
    "Settings apply to the next take on this device.",
    `<div class="fields">${field("device", "Microphone", [["", "System default"]])}
 ${field(
   "countIn",
   "Count-in",
   [
     [0, "Off"],
     [1, "1 bar"],
     [2, "2 bars"],
   ],
   recording.bars,
 )}
 ${field("punch", "Record from playhead", [[0, "Until stopped"], ...[1, 2, 4, 8, 16].map((n) => [n, n + " bar" + (n > 1 ? "s" : "")])], recording.punch)}
 ${field(
   "destination",
   "Destination",
   [
     [0, "New track"],
     [1, "Punch into selected audio track"],
   ],
   +recording.replace,
 )}
 </div>
 ${slider("latency", "Input delay compensation", 0, 500, recording.latency, " ms")}
 <p id="calibration">Calibration plays three clicks. Use speakers near your mic at a comfortable volume. Switch to headphones before recording.</p>
 <div class="panelbuttons"><button id="devices">Find inputs</button><button id="calibrate" class="raised">Calibrate</button><button id="saveInput" class="primary">Save settings</button></div>`,
  );
  const $ = (id) => box.querySelector("#" + id),
    update = sliders(box);
  const list = async (id) => {
    const devices = (await navigator.mediaDevices?.enumerateDevices()) || [];
    $("device").options.length = 1;
    for (const d of devices.filter(
      (d) => d.kind === "audioinput" && d.deviceId,
    )) {
      $("device").add(
        new Option(d.label || "Microphone " + $("device").length, d.deviceId),
      );
    }
    $("device").value = id;
  };
  list(recording.device).catch(() => {});
  $("devices").onclick = async () => {
    try {
      const s = await microphone("");
      s.getTracks().forEach((t) => t.stop());
      await list($("device").value);
    } catch {
      $("calibration").textContent = "Allow microphone access to list devices.";
    }
  };
  $("calibrate").onclick = async () => {
    $("calibrate").disabled = true;
    $("calibration").textContent = "Listening for clicks…";
    try {
      const ms = await calibrate(audio(), $("device").value);
      $("latency").value = ms;
      update();
      $("calibration").textContent =
        "Estimated delay: " + ms + " ms. Check timing after recording.";
    } catch (e) {
      $("calibration").textContent = e.message;
    } finally {
      $("calibrate").disabled = false;
    }
  };
  $("saveInput").onclick = () => {
    Object.assign(recording, {
      device: $("device").value,
      latency: +$("latency").value,
      bars: +$("countIn").value,
      punch: +$("punch").value,
      replace: !!+$("destination").value,
    });
    box.close();
  };
}
export async function countIn(ctx, p, notify, signal, at) {
  const beatsPerBar = barSteps(p) / beatSteps(p),
    beats = beatsPerBar * recording.bars,
    period = beatSteps(p) * clock(p).unit(at);
  const start = ctx.currentTime;
  for (let i = 0; i < beats; i++) {
    if (signal.aborted) return;
    beep(ctx, ctx.currentTime, i % beatsPerBar ? 0.09 : 0.14);
    notify("Recording in " + (beats - i) + "…");
    await new Promise((resolve) =>
      setTimeout(
        resolve,
        Math.max(0, start + period * (i + 1) - ctx.currentTime) * 1000,
      ),
    );
  }
}
export function punchIn(t, c, p) {
  const end = c.start + c.length;
  const retained = [];
  for (const old of t.clips) {
    const tail = old.start + old.length;
    if (old.start >= end || tail <= c.start) {
      retained.push(old);
      continue;
    }
    if (old.start < c.start)
      retained.push({ ...old, length: c.start - old.start, fadeOut: 0 });
    if (tail > end)
      retained.push({
        ...old,
        id: crypto.randomUUID(),
        start: end,
        offset:
          old.offset +
          (p
            ? (duration(p, old.start, end - old.start) * p.bpm) / 15
            : end - old.start),
        length: tail - end,
        fadeIn: 0,
      });
  }
  t.clips = [...retained, c].sort((a, b) => a.start - b.start);
}

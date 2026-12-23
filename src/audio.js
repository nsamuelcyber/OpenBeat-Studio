import { rack } from "./mix.js";
import { parameters, activeLane, scheduleLanes } from "./automation.js";
import { audible, end, stepTime, clamp, envelope, swung } from "./song.js";
const rate = 44100,
  tau = 2 * Math.PI;
const { sin, exp, min, tanh } = Math;
const sounds = new Map(),
  samples = new Map();
export async function loadAssets(ctx, p) {
  const decoded = new Map();
  for (const [id, data] of Object.entries(p.assets)) {
    if (!data.startsWith("data:") || !data.includes(";base64,"))
      throw Error("Expected embedded audio");
    const encoded = data.slice(data.indexOf(",") + 1);
    let bytes;
    if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(encoded);
    else {
      const binary = atob(encoded);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    }
    decoded.set(id, await ctx.decodeAudioData(bytes.buffer));
  }
  for (const [id, buffer] of decoded) samples.set(id, buffer);
}
function drum(row, kit) {
  const key = "d" + row + kit;
  if (sounds.has(key)) return sounds.get(key);
  const a = new Float32Array(rate * 0.65);
  let seed = 46,
    prev = 0;
  for (let i = 0; i < a.length; i++) {
    const t = (i / rate) * [1, 0.84, 1.28][kit];
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1,
      hp = (noise - prev) * 0.5;
    prev = noise;
    if (row === 0)
      a[i] =
        0.77 *
          tanh(1.9 * sin(tau * (49 * t + 2.65 * (1 - exp(-t * 52))))) *
          exp(-7 * t) +
        noise * 0.12 * exp(-280 * t);
    if (row === 1)
      a[i] =
        (0.38 * noise + 0.29 * sin(tau * 184 * t) * exp(-17 * t)) *
        exp(-14 * t);
    if (row === 2 || row === 3)
      a[i] = hp * 0.28 * exp(-(row === 2 ? 60 : 12) * t);
    if (row === 4)
      a[i] = hp * 0.31 * exp(-19 * (t < 0.036 ? t % 0.012 : t - 0.036));
    if (kit === 1) a[i] = Math.round(a[i] * 128) / 128;
  }
  sounds.set(key, a);
  return a;
}
function stamp(a, data, i, gain) {
  for (let j = 0; j < data.length; j++) a[(i + j) % a.length] += data[j] * gain;
}
function tone(a, start, n, duration, type, gain = 1) {
  const hz = 440 * 2 ** ((n - 69) / 12);
  const len = Math.ceil(duration * rate);
  for (let i = 0; i < len; i++) {
    const t = i / rate,
      phase = tau * hz * t;
    let v;
    if (type === "bass")
      v = 0.48 * tanh(1.7 * sin(phase) + 0.32 * sin(phase * 2)) * exp(-1.3 * t);
    if (type === "keys")
      v =
        0.135 *
        sin(phase + 1.35 * sin(2 * phase) * exp(-5 * t)) *
        exp(-2.1 * t);
    if (type === "lead")
      v =
        0.18 *
        (sin(phase + 0.55 * sin(phase)) + 0.44 * sin(phase * 1.004)) *
        exp(-2.6 * t);
    if (type === "pad")
      v = 0.053 * (sin(phase) + sin(phase * 0.994) + sin(phase * 2.008));
    a[(start + i) % a.length] +=
      v *
      gain *
      min(
        1,
        i / (type === "pad" ? 14500 : 290),
        (len - i) / (type === "pad" ? 21000 : 1300),
      );
  }
}
export function bufferFor(t, c, bpm) {
  if (t.type === "audio") return samples.get(c.asset);
  const key = JSON.stringify([
    t.type,
    t.kit,
    c.pattern,
    bpm,
    t.swing,
    c.velocities,
  ]);
  if (sounds.has(key)) return sounds.get(key);
  const unit = 15 / bpm,
    drums = t.type === "drums";
  const b = new AudioBuffer({
    length: Math.round(rate * unit * (drums ? 16 : 64)),
    sampleRate: rate,
    numberOfChannels: 1,
  });
  const a = b.getChannelData(0);
  if (drums)
    c.pattern.forEach((steps, row) =>
      steps.forEach((s) =>
        stamp(
          a,
          drum(row, t.kit),
          Math.round(rate * unit * swung(t, s)),
          (c.velocities?.[row + "-" + s] ?? 100) / 100,
        ),
      ),
    );
  else
    for (let [s, n, l, v = 100] of c.pattern) {
      const onset = swung(t, s);
      tone(
        a,
        Math.round(rate * unit * onset),
        n,
        unit * (l + s - onset),
        t.type,
        v / 100,
      );
    }
  if (sounds.size > 64) sounds.clear();
  sounds.set(key, b);
  return b;
}
export function preview(ctx, t, n, master) {
  const data =
    t.type === "drums" ? drum(n, t.kit) : new Float32Array(rate * 0.4);
  if (t.type !== "drums") tone(data, 0, n, 0.4, t.type);
  const b = ctx.createBuffer(1, data.length, rate);
  b.copyToChannel(data, 0);
  const src = ctx.createBufferSource();
  src.buffer = b;
  const level = ctx.createGain();
  level.gain.value = t.volume * master * 0.7;
  src.connect(level).connect(ctx.destination);
  src.start();
}
function strip(ctx, bus, t, unit) {
  const filter = ctx.createBiquadFilter(),
    gate = ctx.createGain(),
    gain = ctx.createGain(),
    pan = ctx.createStereoPanner();
  const delay = ctx.createDelay(2),
    wet = ctx.createGain(),
    dist = ctx.createWaveShaper();
  delay.delayTime.value = unit * 3;
  dist.curve = Float32Array.from({ length: 2049 }, (_, i) =>
    t.drive ? tanh((i / 1024 - 1) * (1 + t.drive * 6)) : i / 1024 - 1,
  );
  const processed = rack(ctx, dist.connect(filter), t.rack);
  processed.connect(gain).connect(pan).connect(gate).connect(bus);
  processed.connect(delay).connect(wet).connect(gain);
  return {
    input: dist,
    gate: gate.gain,
    volume: gain.gain,
    pan: pan.pan,
    filter: filter.frequency,
    echo: wet.gain,
  };
}
export function mix(graph, p) {
  graph.master.gain.value = p.master;
  for (const t of p.tracks) {
    const row = graph.rows.get(t.id);
    if (!row) continue;
    row.gate.value = audible(p, t) ? 1 : 0;
    for (const k of Object.keys(parameters))
      if (!activeLane(t, k)) row[k].value = t[k];
  }
}
export function schedule(ctx, p, from = 0, click = false, loop = false) {
  const when =
    ctx.currentTime + (ctx instanceof OfflineAudioContext ? 0 : 0.035);
  const unit = stepTime(p),
    total = end(p) * unit,
    master = ctx.createGain(),
    meter = ctx.createAnalyser();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 5;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  rack(ctx, master, p.mastering)
    .connect(limiter)
    .connect(meter)
    .connect(ctx.destination);
  const graph = {
    master,
    meter,
    when,
    rows: new Map(),
    sources: [],
    total,
    from,
    loop,
  };
  for (const t of p.tracks) graph.rows.set(t.id, strip(ctx, master, t, unit));
  mix(graph, p);
  function add(begin, time) {
    for (const t of p.tracks)
      scheduleLanes(graph.rows.get(t.id), t, begin, time, unit, total);
    for (const t of p.tracks)
      for (const c of t.clips) {
        if (c.muted) continue;
        const start = c.start * unit,
          skip = Math.max(0, begin - start),
          length = c.length * unit - skip;
        if (length <= 0) continue;
        const src = ctx.createBufferSource();
        src.buffer = bufferFor(t, c, p.bpm);
        src.loop = t.type !== "audio";
        const offset = skip + c.offset * unit;
        const at = time + Math.max(0, start - begin);
        const amp = ctx.createGain(),
          full = c.length * unit;
        amp.gain.setValueAtTime(envelope(c, skip / full), at);
        const fi = c.fadeIn || 0,
          fo = c.fadeOut || 0;
        const breaks = fi + fo > 1 ? [fi / (fi + fo), 1] : [fi, 1 - fo, 1];
        for (const f of new Set(breaks))
          if (f * full > skip)
            amp.gain.linearRampToValueAtTime(
              envelope(c, f),
              at + full * f - skip,
            );
        src.connect(amp).connect(graph.rows.get(t.id).input);
        src.start(
          time + Math.max(0, start - begin),
          src.loop ? offset % src.buffer.duration : offset,
          length,
        );
        graph.sources.push(src);
        src.onended = () => (src.endedFlag = true);
      }
    if (click)
      for (let i = Math.ceil(begin / unit / 4) * 4; i < end(p); i += 4) {
        const osc = ctx.createOscillator(),
          v = ctx.createGain(),
          at = time + i * unit - begin;
        osc.frequency.value = i % 16 === 0 ? 1320 : 880;
        v.gain.setValueAtTime(0.25, at);
        v.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
        osc.connect(v).connect(master);
        osc.start(at);
        osc.stop(at + 0.06);
        graph.sources.push(osc);
        osc.onended = () => (osc.endedFlag = true);
      }
  }
  add(from, when);
  let next = when + total - from;
  if (loop)
    graph.timer = setInterval(() => {
      if (ctx.currentTime + 0.3 >= next) {
        graph.sources = graph.sources.filter((s) => !s.endedFlag);
        add(0, next);
        next += total;
      }
    }, 75);

  graph.stop = () => {
    clearInterval(graph.timer);
    master.disconnect();
    for (const src of graph.sources) src.stop();
  };
  return graph;
}
export function wav(buffer) {
  const size = buffer.length * 4,
    a = new ArrayBuffer(size + 44),
    v = new DataView(a);
  const label = (offset, text) =>
    [...text].forEach((c, i) => v.setUint8(i + offset, c.charCodeAt(0)));
  label(0, "RIFF");
  v.setUint32(4, size + 36, true);
  label(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, buffer.sampleRate, true);
  v.setUint32(28, buffer.sampleRate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  label(36, "data");
  v.setUint32(40, size, true);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i++)
      v.setInt16(
        44 + i * 4 + ch * 2,
        Math.round(clamp(data[i], -1, 1) * 32767),
        true,
      );
  }
  return new Blob([a], { type: "audio/wav" });
}
export async function render(p, steps = end(p)) {
  const seconds = steps * stepTime(p);
  if (seconds > 1200) throw Error("WAV export supports up to 20 minutes");
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  schedule(ctx, p);
  return wav(await ctx.startRendering());
}

import { clock, barSteps, beatSteps } from "./timing.js";
import { rack } from "./mix.js";
import { activeLane, scheduleLanes } from "./automation.js";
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
export function bufferFor(t, c, bpm, localPoints = []) {
  if (t.type === "audio") return samples.get(c.asset);
  const key = JSON.stringify([
    t.type,
    t.kit,
    c.pattern,
    bpm,
    t.swing,
    c.velocities,
    localPoints,
  ]);
  if (sounds.has(key)) return sounds.get(key);
  const { seconds } = clock({ bpm, tempos: localPoints }),
    drums = t.type === "drums";
  const b = new AudioBuffer({
    length: Math.round(rate * seconds(drums ? 16 : 64)),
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
          Math.round(rate * seconds(swung(t, s))),
          (c.velocities?.[row + "-" + s] ?? 100) / 100,
        ),
      ),
    );
  else
    for (let [s, n, l, v = 100] of c.pattern) {
      const onset = swung(t, s);
      tone(
        a,
        Math.round(rate * seconds(onset)),
        n,
        seconds(l + s) - seconds(onset),
        t.type,
        v / 100,
      );
    }
  if (sounds.size > 64) sounds.clear();
  sounds.set(key, b);
  return b;
}
export function preview(ctx, t, n, master, output) {
  if (output && t.type !== "drums") {
    const osc = ctx.createOscillator(),
      amp = ctx.createGain(),
      now = ctx.currentTime;
    osc.type = {
      keys: "sine",
      pad: "sine",
      bass: "triangle",
      lead: "triangle",
    }[t.type];
    osc.frequency.value = 440 * 2 ** ((n - 69) / 12);
    amp.gain.setValueAtTime(0, now);
    amp.gain.linearRampToValueAtTime(master * t.volume * 0.19, now + 0.01);
    osc.connect(amp).connect(output);
    osc.start(now);
    return () => {
      const off = Math.max(now + 0.045, ctx.currentTime);
      amp.gain.setTargetAtTime(0, off, 0.016);
      osc.stop(off + 0.1);
    };
  }
  const data =
    t.type === "drums" ? drum(n, t.kit) : new Float32Array(rate * 0.4);
  if (t.type !== "drums") tone(data, 0, n, 0.4, t.type);
  const b = ctx.createBuffer(1, data.length, rate);
  b.copyToChannel(data, 0);
  const src = ctx.createBufferSource();
  src.buffer = b;
  const level = ctx.createGain();
  level.gain.value = t.volume * master * 0.7;
  src.connect(level).connect(output ?? ctx.destination);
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
  const controls = {};
  const processed = rack(ctx, dist.connect(filter), t.rack, t, controls);
  processed.connect(gain).connect(pan).connect(gate).connect(bus);
  processed.connect(delay).connect(wet).connect(gain);
  return {
    ...controls,
    input: dist,
    delay: delay.delayTime,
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
    for (const k of ["volume", "pan", "filter", "echo"])
      if (!activeLane(t, k)) row[k].value = t[k];
  }
}
export function schedule(
  ctx,
  p,
  from = 0,
  click = false,
  loop = false,
  songEnd = end(p),
) {
  const when =
    ctx.currentTime + (ctx instanceof OfflineAudioContext ? 0 : 0.035);
  const map = clock(p),
    unit = stepTime(p),
    total = map.seconds(songEnd),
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
    const beginStep = map.step(begin);
    for (const t of p.tracks) {
      const row = graph.rows.get(t.id);
      scheduleLanes(row, t, begin, time, map, total);
      row.delay.setValueAtTime(3 * map.unit(beginStep), time);
      for (const [s, bpm] of p.tempos ?? [])
        if (s > beginStep && s < songEnd)
          row.delay.setValueAtTime(45 / bpm, time + map.seconds(s) - begin);
    }
    for (const t of p.tracks)
      for (const c of t.clips) {
        const first = Math.max(beginStep, c.start),
          last = c.start + c.length;
        if (c.muted || first >= last) continue;
        const amp = ctx.createGain(),
          at = (s) => time + map.seconds(s) - begin;
        amp.connect(graph.rows.get(t.id).input);
        const level = (s) => envelope(c, (s - c.start) / c.length);
        amp.gain.setValueAtTime(level(first), at(first));
        const fi = c.fadeIn || 0,
          fo = c.fadeOut || 0;
        const breaks = fi + fo > 1 ? [fi / (fi + fo), 1] : [fi, 1 - fo, 1];
        const anchors = new Set(breaks.map((f) => c.start + f * c.length));
        for (const [s] of p.tempos ?? [])
          if (s > first && s < last) anchors.add(s);
        for (const s of [...anchors].sort((a, b) => a - b))
          if (s > first) amp.gain.linearRampToValueAtTime(level(s), at(s));
        function play(buffer, s, e, offset, loop) {
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          src.loop = loop;
          src.connect(amp);
          src.start(
            at(s),
            loop ? offset % buffer.duration : offset,
            map.seconds(e) - map.seconds(s),
          );
          graph.sources.push(src);
          src.onended = () => (src.endedFlag = true);
        }
        if (t.type === "audio") {
          play(
            bufferFor(t, c),
            first,
            last,
            c.offset * unit + map.seconds(first) - map.seconds(c.start),
            false,
          );
        } else if (!p.tempos?.length) {
          play(
            bufferFor(t, c, p.bpm),
            first,
            last,
            (first - c.start + c.offset) * unit,
            true,
          );
        } else {
          // Render each pattern at its actual event times. A held note can
          // span a tempo change without restarting or changing pitch.
          const size = t.type === "drums" ? 16 : 64;
          const origin = c.start - c.offset;
          for (
            let base = origin + Math.floor((first - origin) / size) * size;
            base < last;
            base += size
          ) {
            const s = Math.max(base, first),
              e = Math.min(last, base + size);
            if (e - s < 1e-8) continue;
            const points = p.tempos
              .filter(([x]) => x > base && x < base + size)
              .map(([x, b]) => [x - base, b]);
            play(
              bufferFor(t, c, 15 / map.unit(base), points),
              s,
              e,
              map.seconds(s) - map.seconds(base),
              true,
            );
          }
        }
      }
    if (click)
      for (
        let i = Math.ceil(beginStep / beatSteps(p)) * beatSteps(p);
        i < songEnd;
        i += beatSteps(p)
      ) {
        const osc = ctx.createOscillator(),
          v = ctx.createGain(),
          at = time + map.seconds(i) - begin;
        osc.frequency.value = i % barSteps(p) === 0 ? 1320 : 880;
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
export async function renderBuffer(p, steps = end(p)) {
  const seconds = clock(p).seconds(steps);
  if (seconds > 1200) throw Error("WAV export supports up to 20 minutes");
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  schedule(ctx, p);
  return ctx.startRendering();
}
export async function render(p, steps = end(p)) {
  return wav(await renderBuffer(p, steps));
}

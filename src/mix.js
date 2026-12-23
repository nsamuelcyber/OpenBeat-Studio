import { moduleKeys, extension, validChain } from "./effects.js";
import { activeLane } from "./automation.js";
import { clamp } from "./song.js";
export const flat = {
  low: 0,
  mid: 0,
  high: 0,
  center: 1200,
  q: 1,
  compress: 0,
  reverb: 0,
  boost: 0,
  intensity: 100,
};
export const presets = {
  Flat: [0, 0, 0, 0, 0, 0],
  Air: [0, -1, 3, 28, 1, 6],
  "Warm tape": [2, 1, -2, 35, 2, 0],
  Club: [3, -2, 2, 54, 3, 0],
  "Vocal focus": [-2, 3, 2, 46, 2, 7],
  Forward: [0, 2, 1, 62, 4, 0],
  "Wide hall": [0, -2, 2, 22, 0, 24],
  Midnight: [2, -1, -3, 25, 1, 5],
  Acoustic: [-1, 1, 2, 18, 1, 10],
};
export function presetSettings(name) {
  const [low, mid, high, compress, boost, reverb] = presets[name];
  return { ...flat, low, mid, high, compress, boost, reverb };
}
export function validRack(f) {
  if (f == null) return true;
  return (
    typeof f === "object" &&
    validChain(f) &&
    Object.entries({
      low: [-12, 12],
      mid: [-12, 12],
      high: [-12, 12],
      center: [200, 6000],
      q: [0.2, 6],
      compress: [0, 100],
      reverb: [0, 70],
      boost: [-12, 12],
      intensity: [0, 100],
    }).every(([k, [a, b]]) => Number.isFinite(f[k]) && f[k] >= a && f[k] <= b)
  );
}
export function filters(ctx, f) {
  const amount = f.intensity / 100;
  return [
    ["lowshelf", 180, "low"],
    ["peaking", f.center, "mid"],
    ["highshelf", 5500, "high"],
  ].map(([type, hz, band]) => {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.gain.value = f[band] * amount;
    node.Q.value = f.q;
    return node;
  });
}
const rooms = new Map();
function impulse(ctx) {
  const rate = ctx.sampleRate;
  if (rooms.has(rate)) return rooms.get(rate);
  const b = ctx.createBuffer(2, rate * 1.65, rate);
  let state = 3721;
  for (let ch = 0; ch < 2; ch++) {
    const data = b.getChannelData(ch);
    for (let i = Math.floor(rate * 0.019); i < b.length; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      data[i] = (state / 2147483648 - 1) * (1 - i / b.length) ** 3;
    }
  }
  rooms.set(rate, b);
  return b;
}
export function rack(ctx, source, f, track, controls = {}) {
  if (
    f === null ||
    (!f &&
      !["low", "mid", "high", "reverb"].some(
        (k) => track && activeLane(track, k),
      ))
  )
    return source;
  f ??= flat;
  if (!f.intensity) return source;
  const amount = f.intensity / 100;
  let signal = source;
  const automated = (key) => track && activeLane(track, key);
  for (const key of f.order ?? moduleKeys(f)) {
    if (f.bypass?.includes(key)) continue;
    if (key === "eq") {
      const nodes = filters(ctx, f);
      for (const [i, band] of ["low", "mid", "high"].entries()) {
        const node = nodes[i];
        signal = signal.connect(node);
        controls[band] = { param: node.gain, scale: amount };
      }
    } else if (key === "compress" && f.compress) {
      const comp = ctx.createDynamicsCompressor(),
        k = (f.compress * amount) / 100;
      comp.threshold.value = -6 - 26 * k;
      comp.knee.value = 8;
      comp.ratio.value = 1 + 5 * k;
      comp.attack.value = 0.012;
      comp.release.value = 0.19;
      const makeup = ctx.createGain();
      makeup.gain.value = 10 ** ((0.035 * f.compress * amount) / 20);
      signal = signal.connect(comp).connect(makeup);
    } else if (key === "boost") {
      const gain = ctx.createGain();
      gain.gain.value = 10 ** ((amount * f.boost) / 20);
      signal = signal.connect(gain);
    } else if (key === "reverb" && (f.reverb || automated("reverb"))) {
      const verb = ctx.createConvolver(),
        wet = ctx.createGain(),
        sum = ctx.createGain();
      verb.buffer = impulse(ctx);
      wet.gain.value = (amount * f.reverb) / 65;
      controls.reverb = { param: wet.gain, scale: amount / 65 };
      signal.connect(verb).connect(wet).connect(sum);
      signal.connect(sum);
      signal = sum;
    } else if (key === "effect")
      signal = extension(ctx, signal, f.effect, amount);
  }
  return signal;
}
// Estimate relative bass, midrange and treble energy using two one-pole filters.
export function spectrum(buffer) {
  const rate = buffer.sampleRate,
    lo = 1 - Math.exp((-2 * Math.PI * 180) / rate),
    hi = 1 - Math.exp((-2 * Math.PI * 5000) / rate);
  let l = 0,
    m = 0,
    h = 0;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    let bass = 0,
      body = 0;
    for (let i = 0; i < Math.min(data.length, rate * 30); i++) {
      bass += lo * (data[i] - bass);
      body += hi * (data[i] - body);
      l += bass * bass;
      m += (body - bass) ** 2;
      h += (data[i] - body) ** 2;
    }
  }
  if (l + m + h < 0.0001)
    throw Error(
      "Choose a reference and mix with audible sound in the first 30 seconds.",
    );
  return [l, m, h].map((x) => 10 * Math.log10((x + 0.00001) / (l + m + h)));
}
export function match(reference, mix) {
  const target = spectrum(reference),
    source = spectrum(mix);
  return target.map((n, i) => clamp(Math.round(n - source[i]), -6, 6));
}
export function describe(text) {
  const settings = { ...flat },
    rules = [
      [/warm|thick|bass|deep/, { low: 3, high: -1 }],
      [/bright|air|spark|crisp/, { high: 4 }],
      [
        /vocal|clear|present|speech/,
        { low: -2, mid: 3, center: 2600, compress: 40 },
      ],
      [/punch|tight|loud|glue/, { compress: 55, boost: 2 }],
      [/room|space|ambient|hall|dream/, { reverb: 28 }],
      [/dark|soft|mellow/, { high: -4, mid: -1 }],
      [/radio|phone/, { low: -10, mid: 6, high: -9, center: 1650, q: 1.8 }],
    ];
  let hits = 0;
  for (const [rule, params] of rules)
    if (rule.test(text.toLowerCase())) {
      Object.assign(settings, params);
      hits++;
    }
  return hits ? settings : null;
}

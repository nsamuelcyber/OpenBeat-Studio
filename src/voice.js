export const names = [
  "C",
  "C♯",
  "D",
  "D♯",
  "E",
  "F",
  "F♯",
  "G",
  "G♯",
  "A",
  "A♯",
  "B",
];
export const scales = {
  Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
  "Minor pentatonic": [0, 3, 5, 7, 10],
};
export const label = (n) =>
  names[Math.round(n) % 12] + (Math.floor(Math.round(n) / 12) - 1);
const { min, max, round, abs, floor } = Math;
export function nearest(note, allowed) {
  let best = round(note),
    distance = Infinity;
  for (let n = floor(note) - 12; n <= note + 12; n++)
    if (allowed.includes((n + 120) % 12) && abs(n - note) < distance) {
      distance = abs(n - note);
      best = n;
    }
  return best;
}
// A normalized autocorrelation tracker for one singing voice. Downsample
// before correlation and choose the first strong peak to avoid octave errors.
export function analyse(input, rate) {
  const stride = max(1, floor(rate / 8000)),
    sr = rate / stride;
  const data = new Float32Array(floor(input.length / stride));
  for (let i = 0; i < data.length; i++) {
    for (let k = 0; k < stride; k++) data[i] += input[i * stride + k] / stride;
  }
  const hop = round(rate * 0.012),
    lim = Math.ceil(sr / 68),
    low = floor(sr / 1050),
    win = round(sr * 0.03);
  const corr = new Float32Array(lim + 2),
    notes = [];
  for (let sample = 0; sample < input.length; sample += hop) {
    const start = max(
      0,
      min(
        data.length - win - lim - 2,
        round(sample / stride - win / 2 - lim / 2),
      ),
    );
    let energy = 0;
    for (let i = start; i < start + win; i++) energy += data[i] ** 2;
    if (!(energy > win * 0.00001) || data.length < win + lim + 2) {
      notes.push(0);
      continue;
    }
    let peak = 0;
    for (let lag = low - 1; lag <= lim + 1; lag++) {
      let dot = 0,
        q = 0;
      for (let i = start; i < start + win; i++) {
        let v = data[i + lag];
        dot += v * data[i];
        q += v * v;
      }
      corr[lag] = (2 * dot) / (energy + q);
      if (lag >= low && lag <= lim) peak = max(peak, corr[lag]);
    }
    let pitch = 0;
    for (let i = low; i <= lim; i++) {
      let a = corr[i - 1],
        b = corr[i],
        c = corr[i + 1];
      if (b >= max(0.69, 0.91 * peak) && b > a && b >= c) {
        const period = i + (0.5 * (a - c)) / (a - 2 * b + c);
        pitch = 69 + 12 * Math.log2(sr / period / 440);
        break;
      }
    }
    notes.push(pitch);
  }
  const regions = [];
  for (let i = 0; i < notes.length;) {
    if (!notes[i]) {
      i++;
      continue;
    }
    const from = i;
    let sum = notes[i++];
    while (
      i < notes.length &&
      notes[i] &&
      abs(notes[i] - sum / (i - from)) < 0.85
    )
      sum += notes[i++];
    if (i - from >= 4) regions.push({ from, to: i, pitch: sum / (i - from) });
  }
  return { notes, hop, regions };
}
export function ratios(analysis, opts, interval = 0) {
  const {
    amount = 1,
    allowed = scales.Chromatic,
    speed = 0,
    transpose = 0,
    edits = {},
  } = opts;
  let last = 0;
  const manual = new Float32Array(analysis.notes.length);
  for (const [i, region] of analysis.regions.entries())
    manual.fill(edits[i] || 0, region.from, region.to);
  return analysis.notes.map((n, i) => {
    if (!n) {
      last = 0;
      return 1;
    }
    const delta =
      (nearest(n, allowed) - n) * amount +
      transpose +
      interval +
      manual[i] / 100;
    last += (delta - last) * (speed ? 1 - Math.exp(-12 / speed) : 1);
    return 2 ** (last / 12);
  });
}
// Resample short grains at the requested local pitch. Align consecutive grains
// by waveform similarity, sharing the same alignment across stereo channels.
export function shift(channels, rate, hop, factors, stretch = 1) {
  const input = channels[0],
    length = round(input.length * stretch);
  const out = channels.map(() => new Float32Array(length));
  const step = round(rate * 0.016),
    search = round(rate * 0.009),
    stride = max(1, floor(rate / 12000));
  function read(a, x) {
    const i = floor(x);
    if (i < 0 || i >= a.length) return 0;
    return a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i);
  }
  for (let pos = 0; pos < length; pos += step) {
    const expected = pos / stretch;
    const ratio = factors[min(factors.length - 1, round(expected / hop))] || 1;
    let anchor = expected;
    if (pos && !(ratio === 1 && stretch === 1)) {
      let best = -Infinity;
      const score = (s, inc) => {
        let d = 0,
          e = 0.0000001;
        for (let j = 0; j < step && pos + j < length; j += inc) {
          let a = out[0][pos + j],
            b = read(input, s + j * ratio);
          d += a * b;
          e += a * a + b * b;
        }
        return (2 * d) / e - (0.025 * abs(s - expected)) / search;
      };
      for (
        let s = max(0, round(expected) - search);
        s <= expected + search;
        s += stride
      ) {
        const v = score(s, 8 * stride);
        if (v > best) {
          anchor = s;
          best = v;
        }
      }
      const center = anchor;
      best = -Infinity;
      for (let s = max(0, center - stride); s <= center + stride; s++) {
        const v = score(s, stride);
        if (v > best) {
          anchor = s;
          best = v;
        }
      }
    }
    for (let j = 0; j < 2 * step && pos + j < length; j++) {
      const w =
        !pos || j >= step ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * j) / step);
      for (let ch = 0; ch < channels.length; ch++) {
        const dest = out[ch],
          k = pos + j;
        dest[k] =
          dest[k] * (1 - w) + read(channels[ch], anchor + ratio * j) * w;
      }
    }
  }
  return out;
}
export function processVoice(channels, rate, analysis, opts) {
  const stretch = opts.stretch ?? 1;
  let output = shift(
    channels,
    rate,
    analysis.hop,
    ratios(analysis, opts),
    stretch,
  );
  if (opts.harmony) {
    const layered = shift(
      channels,
      rate,
      analysis.hop,
      ratios(analysis, opts, opts.harmony),
      stretch,
    );
    output.forEach((a, ch) => {
      for (let i = 0; i < a.length; i++)
        a[i] = 0.72 * a[i] + 0.28 * layered[ch][i];
    });
  }
  if (opts.clean)
    for (const a of output) {
      let x = 0,
        y = 0,
        env = 0;
      const hp = Math.exp((-2 * Math.PI * 78) / rate),
        release = Math.exp(-1 / (rate * 0.055));
      for (let i = 0; i < a.length; i++) {
        y = hp * (y + a[i] - x);
        x = a[i];
        env = max(abs(y), release * env);
        a[i] = y * min(1, (env / 0.015) ** 2);
      }
    }
  return output;
}
export function guessKey(regions) {
  const weights = new Array(12).fill(0);
  for (const r of regions) weights[round(r.pitch) % 12] += r.to - r.from;
  if (weights.filter(Boolean).length < 3) return null;
  let best = { score: -Infinity };
  for (let root = 0; root < 12; root++)
    for (const scale of ["Major", "Minor"]) {
      const score = weights.reduce((sum, w, n) => {
        const degree = scales[scale].indexOf((12 + n - root) % 12);
        return (
          sum +
          w *
            (degree < 0
              ? -2
              : degree === 0
                ? 2
                : degree === 2 || degree === 4
                  ? 1.4
                  : 1)
        );
      }, 0);
      if (score > best.score) best = { root, scale, score };
    }
  return best;
}
export function melody(analysis, rate, bpm, opts) {
  const steps = (frame) =>
    ((((frame * analysis.hop) / rate) * bpm) / 15) * (opts.stretch ?? 1);
  return analysis.regions.map((r, i) => ({
    start: steps(r.from),
    end: steps(r.to),
    pitch: max(
      0,
      min(
        127,
        round(
          r.pitch +
            (nearest(r.pitch, opts.allowed) - r.pitch) * opts.amount +
            opts.transpose +
            (opts.edits[i] || 0) / 100,
        ),
      ),
    ),
  }));
}
export function midi(analysis, rate, bpm, opts) {
  const events = [],
    tempo = round(60000000 / bpm);
  function delta(t) {
    const nums = [t & 127];
    while ((t >>= 7)) nums.unshift((t & 127) | 128);
    events.push(...nums);
  }
  events.push(0, 255, 81, 3, tempo >> 16, (tempo >> 8) & 255, tempo & 255);
  let last = 0;
  for (const { start, end, pitch: n } of melody(analysis, rate, bpm, opts)) {
    delta(round(start * 120) - last);
    events.push(144, n, 96);
    delta(round(end * 120) - round(start * 120));
    events.push(128, n, 0);
    last = round(end * 120);
  }
  events.push(0, 255, 47, 0);
  const size = events.length;
  return new Uint8Array([
    77,
    84,
    104,
    100,
    0,
    0,
    0,
    6,
    0,
    0,
    0,
    1,
    1,
    224,
    77,
    84,
    114,
    107,
    size >>> 24,
    (size >>> 16) & 255,
    (size >>> 8) & 255,
    size & 255,
    ...events,
  ]);
}

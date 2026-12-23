import { fft, ifft } from "fourier-transform";

// Estimate each frequency's noise power from distributed snapshots, or
// average the opening room tone when the singer knows it contains no voice.
export function cleanVoice(
  input,
  rate,
  { noise, room, decay, profile },
  progress = () => {},
) {
  if (!noise && !room) return input.slice();
  const size = 2 ** Math.round(Math.log2(rate * 0.043)),
    hop = size / 4,
    bins = size / 2 + 1;
  const window = Float64Array.from(
    { length: size },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size),
  );
  const frame = new Float64Array(size);
  function analyse(at) {
    for (let j = 0; j < size; j++) frame[j] = (input[at + j] ?? 0) * window[j];
    return fft(frame);
  }
  const floor = new Float64Array(bins);
  if (noise) {
    const learn = profile === "intro";
    const length = learn
      ? Math.min(input.length, Math.round(rate * 0.5))
      : input.length;
    const count = Math.min(
      128,
      Math.max(1, Math.floor((length - size) / hop) + 1),
    );
    const history = Array.from({ length: bins }, () => new Float32Array(count));
    for (let i = 0; i < count; i++) {
      const [re, im] = analyse(
        Math.round((i * Math.max(0, length - size)) / Math.max(1, count - 1)),
      );
      for (let k = 0; k < bins; k++) history[k][i] = re[k] ** 2 + im[k] ** 2;
    }
    for (let k = 0; k < bins; k++) {
      const col = history[k];
      floor[k] = learn
        ? col.reduce((a, b) => a + b, 0) / count
        : col.sort()[Math.floor(count * 0.16)] * 3.2;
    }
    // Avoid interpreting strong, sustained narrow-band notes as room tone.
    if (!learn) {
      const copy = floor.slice();
      for (let k = 4; k < bins - 4; k++)
        floor[k] = Math.min(copy[k], 4 * copy.slice(k - 4, k + 5).sort()[4]);
    }
  }
  const result = new Float32Array(input.length);
  const gain = new Float64Array(bins).fill(1),
    target = new Float64Array(bins);
  const late = new Float64Array(bins);
  const delay = Array.from(
    { length: Math.max(1, Math.round((0.05 * rate) / hop)) },
    () => new Float64Array(bins),
  );
  const fall = 10 ** ((-6 * hop) / (rate * decay));
  let index = 0;
  // Hann analysis + synthesis at 75% overlap sums to 1.5, including edges.
  for (let at = hop - size; at < input.length; at += hop) {
    const [re, im] = analyse(at),
      past = delay[index % delay.length];
    for (let k = 0; k < bins; k++) {
      const power = re[k] ** 2 + im[k] ** 2;
      const snr = power / (floor[k] + 1e-15);
      const clean = 1 - (noise / 100) * (1 - snr / (snr + 4));
      // Compare current energy to a delayed, exponentially decaying peak.
      // Preserve rising or sustained harmonics, attenuate late reflections.
      late[k] = Math.max(past[k], late[k] * fall);
      past[k] = power;
      const tail = Math.max(0, 1 - (1.55 * power) / (late[k] + 1e-15));
      target[k] = clean * (1 - (room / 100) * tail * 0.96);
    }
    for (let k = 0; k < bins; k++) {
      const smooth =
        (target[k - 1] ?? target[k]) * 0.15 +
        target[k] * 0.7 +
        (target[k + 1] ?? target[k]) * 0.15;
      gain[k] += (smooth - gain[k]) * (smooth > gain[k] ? 0.86 : 0.42);
      re[k] *= gain[k];
      im[k] *= gain[k];
    }
    const samples = ifft(re, im);
    for (let j = Math.max(0, -at); j < Math.min(size, input.length - at); j++)
      result[at + j] += (samples[j] * window[j]) / 1.5;
    if (++index % 50 === 0) progress(Math.max(0, at / input.length));
  }
  return result;
}

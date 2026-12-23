// Stereo offline export rate. K-weighting, 400 ms blocks at 100 ms
// intervals and two-pass gating follow ITU-R BS.1770 for L/R channels.
export const analysisRate = 44100;
function coefficients(f, q, gainDb = 0) {
  const k = Math.tan((Math.PI * f) / analysisRate);
  const a = 1 + k / q + k * k;
  const vh = 10 ** (gainDb / 20),
    vb = vh ** 0.4996667741545416;
  const numerator = gainDb
    ? [
        (vh + (vb * k) / q + k * k) / a,
        (2 * (k * k - vh)) / a,
        (vh - (vb * k) / q + k * k) / a,
      ]
    : [1, -2, 1];
  return [...numerator, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a];
}
const shelf = coefficients(
  1681.974450955533,
  0.7071752369554196,
  3.999843853973347,
);
const highPass = coefficients(38.13547087602444, 0.5003270373238773);
function filteredPower(input, energy, hop) {
  const [a, b, c, d, e] = shelf,
    [f, g, h, j, k] = highPass;
  let u = 0,
    v = 0,
    w = 0,
    z = 0;
  for (let start = 0, block = 0; start < input.length; start += hop, block++) {
    let sum = 0;
    const stop = Math.min(input.length, start + hop);
    for (let i = start; i < stop; i++) {
      const x = input[i],
        y = a * x + u;
      u = b * x - d * y + v;
      v = c * x - e * y;
      const out = f * y + w;
      w = g * y - j * out + z;
      z = h * y - k * out;
      sum += out * out;
    }
    energy[block] += sum / hop;
  }
}
// Three fractional phases plus the original samples form a 4x peak
// estimate. Normalize each windowed sinc for unity response at DC.
const taps = 32;
const phases = [0.25, 0.5, 0.75].map((fraction) => {
  const weights = Float64Array.from({ length: taps }, (_, i) => {
    const x = i - (taps / 2 - 1) - fraction,
      a = (2 * Math.PI * x) / taps;
    return (
      (Math.sin(Math.PI * x) / (Math.PI * x)) *
      (0.42 + 0.5 * Math.cos(a) + 0.08 * Math.cos(2 * a))
    );
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / sum);
});
function peaks(input) {
  let sample = 0,
    peak = 0;
  const [a, b, c] = phases;
  // Process bounded chunks with context on both sides, including tails.
  const chunk = 16384,
    padded = new Float32Array(chunk + 2 * taps);
  for (let base = -taps / 2; base < input.length + taps / 2; base += chunk) {
    const start = base - taps / 2 + 1;
    padded.fill(0);
    padded.set(
      input.subarray(
        Math.max(0, start),
        Math.min(input.length, start + padded.length),
      ),
      Math.max(0, -start),
    );
    const last = Math.min(chunk, input.length + taps / 2 - base);
    for (let i = 0; i < last; i++) {
      sample = Math.max(sample, Math.abs(padded[i + taps / 2 - 1]));
      let x = 0,
        y = 0,
        z = 0;
      for (let j = 0; j < taps; j++) {
        const s = padded[i + j];
        x += s * a[j];
        y += s * b[j];
        z += s * c[j];
      }
      peak = Math.max(peak, Math.abs(x), Math.abs(y), Math.abs(z));
    }
  }
  return { sample, peak: Math.max(peak, sample) };
}
const loudness = (power) => -0.691 + 10 * Math.log10(power);
export function measure(channels, rate) {
  if (
    rate !== analysisRate ||
    channels.length !== 2 ||
    channels[0].length !== channels[1].length
  )
    throw Error("Expected a stereo 44.1 kHz render.");
  const hop = rate / 10,
    energy = new Float64Array(Math.ceil(channels[0].length / hop));
  let sample = 0,
    peak = 0;
  for (const input of channels) {
    filteredPower(input, energy, hop);
    const result = peaks(input);
    sample = Math.max(sample, result.sample);
    peak = Math.max(peak, result.peak);
  }
  const blocks = [];
  let maxMomentary = 0;
  for (let i = 3; i < Math.floor(channels[0].length / hop); i++) {
    const power =
      (energy[i] + energy[i - 1] + energy[i - 2] + energy[i - 3]) / 4;
    maxMomentary = Math.max(maxMomentary, power);
    if (loudness(power) > -70) blocks.push(power);
  }
  const mean = (xs) =>
    xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  const threshold = mean(blocks) * 0.1;
  return {
    integrated: loudness(mean(blocks.filter((v) => v > threshold))),
    momentary: loudness(maxMomentary),
    sample: 20 * Math.log10(sample),
    peak: 20 * Math.log10(peak),
  };
}

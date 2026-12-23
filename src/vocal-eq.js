// Compare broad, overlapping bands in the selected dry clip. Keep the
// suggestion conservative so it can be auditioned and edited before Apply.
export function vocalEQ(buffer, offset, seconds) {
  const rate = buffer.sampleRate;
  const start = Math.max(0, Math.round(offset * rate)),
    stop = Math.min(
      buffer.length,
      start + Math.round(Math.min(seconds, 30) * rate),
    );
  function power(hz) {
    const w = (2 * Math.PI * hz) / rate,
      alpha = Math.sin(w) / 2;
    const b = alpha / (1 + alpha),
      a1 = (-2 * Math.cos(w)) / (1 + alpha),
      a2 = (1 - alpha) / (1 + alpha);
    let sum = 0;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const samples = buffer.getChannelData(ch);
      let u = 0,
        v = 0;
      for (let i = start; i < stop; i++) {
        const x = b * samples[i],
          y = x + u;
        u = v - a1 * y;
        v = -x - a2 * y;
        sum += y * y;
      }
    }
    return sum / (Math.max(1, stop - start) * buffer.numberOfChannels);
  }
  const bass = power(120),
    body = power(350),
    middle = power(1000),
    clarity = power(3000),
    air = power(7500);
  if (Math.max(bass, body, middle, clarity, air) < 1e-8)
    throw Error("Choose a clip with audible vocals in its first 30 seconds.");
  const db = (a, b) => 10 * Math.log10((a + 1e-10) / (b + 1e-10));
  const limit = (n, lo, hi) => Math.min(hi, Math.max(lo, Math.round(n)));
  const muddy = db(body, middle) > 7;
  return {
    low: limit(-2 - 0.35 * db(bass, body), -5, 0),
    mid: muddy
      ? limit(-0.32 * db(body, middle), -4, -1)
      : limit((db(middle, clarity) - 2) * 0.4, -3, 4),
    center: muddy ? 350 : 3000,
    q: muddy ? 1.2 : 0.8,
    high: limit((db(clarity, air) - 6) * 0.4, -3, 3),
  };
}

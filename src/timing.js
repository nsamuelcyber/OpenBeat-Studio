// Positions are sixteenth notes. BPM always measures quarter notes.
export const meters = ["2/4", "3/4", "4/4", "5/4", "6/8", "7/8", "9/8", "12/8"];
export const beatSteps = (p) => ((p.meter ?? "4/4").endsWith("/8") ? 2 : 4);
export const barSteps = (p) => parseInt(p.meter ?? "4/4", 10) * beatSteps(p);
export function validTiming(p) {
  return (
    (p.meter === undefined || meters.includes(p.meter)) &&
    (p.tempos === undefined ||
      (Array.isArray(p.tempos) &&
        p.tempos.length <= 1024 &&
        p.tempos.every(
          (pair, i, all) =>
            Array.isArray(pair) &&
            pair.length === 2 &&
            Number.isInteger(pair[0]) &&
            pair[0] > (i ? all[i - 1][0] : 0) &&
            pair[0] <= 65536 &&
            Number.isFinite(pair[1]) &&
            pair[1] >= 40 &&
            pair[1] <= 240,
        )))
  );
}
// Replace tempo arrays on edit. Cache the cumulative seconds for fast seeks.
const cache = new WeakMap();
export function clock(p) {
  const old = cache.get(p);
  if (old && old.bpm === p.bpm && old.points === p.tempos) return old;
  const segments = [[0, 0, 15 / p.bpm]];
  for (const [at, bpm] of p.tempos ?? []) {
    const [s, t, unit] = segments.at(-1);
    segments.push([at, t + (at - s) * unit, 15 / bpm]);
  }
  function segment(x, col) {
    let lo = 0,
      hi = segments.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (segments[mid][col] <= x) lo = mid;
      else hi = mid;
    }
    return segments[lo];
  }
  const map = {
    bpm: p.bpm,
    points: p.tempos,
    unit: (step) => segment(step, 0)[2],
    seconds(step) {
      const [s, t, u] = segment(step, 0);
      return t + (step - s) * u;
    },
    step(seconds) {
      const [s, t, u] = segment(seconds, 1);
      return s + (seconds - t) / u;
    },
  };
  cache.set(p, map);
  return map;
}
export function duration(p, at, length) {
  const map = clock(p);
  return map.seconds(at + length) - map.seconds(at);
}
export function lengthFor(p, at, seconds) {
  const map = clock(p);
  return map.step(map.seconds(at) + seconds) - at;
}
// Audio offsets stay in units of the initial tempo, even across tempo changes.
export function setTiming(p, timing) {
  const next = { ...p, ...timing };
  const changes = [];
  for (const t of p.tracks)
    if (t.type === "audio")
      for (const c of t.clips) {
        const length = lengthFor(next, c.start, duration(p, c.start, c.length));
        const offset = (c.offset * next.bpm) / p.bpm;
        if (length > 65536 || offset > 65536 || length < 0.001)
          throw Error("Audio clip exceeds timeline range.");
        changes.push({ c, length, offset });
      }
  for (const { c, length, offset } of changes)
    Object.assign(c, { length, offset });
  Object.assign(p, timing);
}

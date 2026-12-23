export const parameters = {
  volume: ["Volume", 0, 1],
  pan: ["Pan", -1, 1],
  filter: ["Filter", 200, 20000],
  echo: ["Echo", 0, 1],
  low: ["Bass EQ", -12, 12],
  mid: ["Mid EQ", -12, 12],
  high: ["Treble EQ", -12, 12],
  reverb: ["Reverb", 0, 70],
};
export function manualValue(t, k) {
  return t[k] ?? t.rack?.[k] ?? 0;
}
export function movePoints(points, selected, dx, dy, lo, hi, limit) {
  let minX = -Infinity,
    maxX = Infinity,
    minY = -Infinity,
    maxY = Infinity;
  for (const i of selected) {
    const [s, v] = points[i];
    const before =
      i === 0
        ? 0
        : points[i - 1][0] + Math.min(0.001, (s - points[i - 1][0]) / 2);
    const after =
      i === points.length - 1
        ? limit
        : points[i + 1][0] - Math.min(0.001, (points[i + 1][0] - s) / 2);
    if (!selected.has(i - 1)) minX = Math.max(minX, before - s);
    if (!selected.has(i + 1)) maxX = Math.min(maxX, after - s);
    minY = Math.max(lo - v, minY);
    maxY = Math.min(hi - v, maxY);
  }
  dx = Math.max(minX, Math.min(dx, maxX));
  dy = Math.max(minY, Math.min(dy, maxY));
  return points.map(([s, v], i) =>
    selected.has(i) ? [s + dx, Math.max(lo, Math.min(hi, v + dy))] : [s, v],
  );
}
export function validAutomation(lanes) {
  if (lanes === undefined) return true;
  return (
    lanes !== null &&
    typeof lanes === "object" &&
    !Array.isArray(lanes) &&
    Object.entries(lanes).every(([k, lane]) => {
      if (
        !Object.hasOwn(parameters, k) ||
        !Array.isArray(lane?.points) ||
        typeof lane.bypass !== "boolean"
      )
        return false;
      const [, lo, hi] = parameters[k];
      return lane.points.every(
        (pair, i, points) =>
          Array.isArray(pair) &&
          pair.length === 2 &&
          Number.isFinite(pair[0]) &&
          pair[0] >= 0 &&
          pair[0] <= 65536 &&
          (!i || pair[0] > points[i - 1][0]) &&
          Number.isFinite(pair[1]) &&
          pair[1] >= lo &&
          pair[1] <= hi,
      );
    })
  );
}
export function activeLane(t, key) {
  const lane = t.automation?.[key];
  return lane?.points.length && !lane.bypass ? lane.points : null;
}
export function valueAt(points, step) {
  let [x, y] = points[0];
  if (step <= x) return y;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i];
    if (step <= a) return y + ((b - y) * (step - x)) / (a - x);
    x = a;
    y = b;
  }
  return y;
}
// Schedule directly on Web Audio parameters for both realtime and offline renders.
// Re-anchor each loop and start a seek at the interpolated value.
export function scheduleLanes(row, t, begin, time, map, total) {
  for (const key of Object.keys(parameters)) {
    const points = activeLane(t, key);
    if (!points) continue;
    if (!row[key]) continue; // Bypassed processor
    const param = row[key].param ?? row[key],
      scale = row[key].scale ?? 1;
    param.setValueAtTime(valueAt(points, map.step(begin)) * scale, time);
    const anchors = new Map(points);
    for (const [step] of map.points ?? [])
      if (step > points[0][0] && step < points.at(-1)[0])
        anchors.set(step, valueAt(points, step));
    for (const [step, v] of [...anchors].sort((a, b) => a[0] - b[0])) {
      const at = map.seconds(step);
      if (at <= begin) continue;
      const final = Math.min(at, total);
      param.linearRampToValueAtTime(
        (at > total ? valueAt(points, map.step(total)) : v) * scale,
        time + (final - begin),
      );
      if (final === total) break;
    }
  }
}

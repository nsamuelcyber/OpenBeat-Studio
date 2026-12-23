export const parameters = {
  volume: ["Volume", 0, 1],
  pan: ["Pan", -1, 1],
  filter: ["Filter", 200, 20000],
  echo: ["Echo", 0, 1],
};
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
    const param = row[key];
    param.setValueAtTime(valueAt(points, map.step(begin)), time);
    const anchors = new Map(points);
    for (const [step] of map.points ?? [])
      if (step > points[0][0] && step < points.at(-1)[0])
        anchors.set(step, valueAt(points, step));
    for (const [step, v] of [...anchors].sort((a, b) => a[0] - b[0])) {
      const at = map.seconds(step);
      if (at <= begin) continue;
      const final = Math.min(at, total);
      param.linearRampToValueAtTime(
        at > total ? valueAt(points, map.step(total)) : v,
        time + (final - begin),
      );
      if (final === total) break;
    }
  }
}

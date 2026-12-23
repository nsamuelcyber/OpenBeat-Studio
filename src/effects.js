// Data-only extensions. Imported files never supply executable code or URLs.
const types = [
  "highpass",
  "lowpass",
  "peaking",
  "lowshelf",
  "highshelf",
  "notch",
  "allpass",
];
const range = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
export function validEffect(f) {
  return (
    f?.format === "openbeat-fx/1" &&
    typeof f.name === "string" &&
    f.name.trim().length > 0 &&
    f.name.length <= 48 &&
    Array.isArray(f.filters) &&
    f.filters.length >= 1 &&
    f.filters.length <= 8 &&
    f.filters.every(
      (node) =>
        types.includes(node?.type) &&
        range(node.hz, 20, 20000) &&
        range(node.q, 0.1, 12) &&
        range(node.db, -12, 12),
    ) &&
    f.filters.reduce((total, node) => total + Math.max(0, node.db), 0) <= 18
  );
}
export function readEffect(text) {
  const f = JSON.parse(text);
  if (!validEffect(f))
    throw Error("Choose a valid OpenBeat FX file with 1–8 filter stages.");
  return {
    format: f.format,
    name: f.name,
    filters: f.filters.map(({ type, hz, q, db }) => ({ type, hz, q, db })),
  };
}
export const modules = {
  eq: "Equalizer",
  compress: "Compressor",
  reverb: "Room reverb",
  boost: "Output gain",
};
export function moduleKeys(f) {
  return [...Object.keys(modules), ...(f?.effect ? ["effect"] : [])];
}
export function validChain(f) {
  if (f.effect !== undefined && !validEffect(f.effect)) return false;
  const keys = moduleKeys(f);
  const valid = (a) =>
    Array.isArray(a) &&
    a.every((k) => keys.includes(k)) &&
    new Set(a).size === a.length;
  return (
    (f.order === undefined ||
      (valid(f.order) && f.order.length === keys.length)) &&
    (f.bypass === undefined || valid(f.bypass))
  );
}
export function extension(ctx, input, effect, amount) {
  const dry = ctx.createGain(),
    wet = ctx.createGain(),
    out = ctx.createGain();
  dry.gain.value = 1 - amount;
  wet.gain.value = amount;
  input.connect(dry).connect(out);
  let signal = input;
  for (const f of effect.filters) {
    const node = ctx.createBiquadFilter();
    node.type = f.type;
    node.Q.value = f.q;
    node.gain.value = f.db;
    node.frequency.value = f.hz;
    signal = signal.connect(node);
  }
  signal.connect(wet).connect(out);
  return out;
}

import { validTiming, barSteps, duration } from "./timing.js";
import { validRack } from "./mix.js";
import { validAutomation } from "./automation.js";
export const kits = ["Studio 808", "Lo-Fi Kit", "Tight Pop"];
export const voices = ["Kick", "Snare", "Closed Hat", "Open Hat", "Clap"];
export const instruments = {
  drums: ["Drum Machine", "#ff806d", "Drum"],
  bass: ["Sub Bass", "#b194ff", "AudioLines"],
  keys: ["Electric Piano", "#52dfbf", "Piano"],
  lead: ["Lead Synth", "#ffc368", "Waves"],
  pad: ["Atmosphere", "#62b6ff", "Cloud"],
  audio: ["Audio", "#f18ed7", "Mic"],
};
export const uid = () => crypto.randomUUID();
export const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
export const stepTime = (p) => 15 / p.bpm;
export const swung = (t, s) => s + (s % 2 === 1 ? (t.swing ?? 0) / 100 : 0);
export const end = (p) =>
  Math.max(
    barSteps(p),
    ...p.tracks.flatMap((t) => t.clips.map((c) => c.start + c.length)),
  );
export const audible = (p, t) =>
  !t.mute && (!p.tracks.some((a) => a.solo) || t.solo);
export function pattern(type, variant = 0) {
  if (type === "drums")
    return [
      [0, 3, 6, 10, 14],
      [4, 12],
      [0, 2, 4, 6, 8, 10, 12, 14],
      [7, 15],
      [4, 12],
    ].map((r, i) =>
      variant && i === 0
        ? [0, 3, 6, 8, 10, 13, 15]
        : variant && i === 2
          ? [...r, 11, 13, 15]
          : r,
    );
  let notes = [];
  const add = (s, n, l) => notes.push([s, n, l]);
  [45, 41, 48, 43].forEach((root, i) => {
    const b = i * 16,
      third = i === 0 ? 3 : 4;
    if (type === "bass") {
      for (let [s, n, l] of [
        [0, 0, 5],
        [6, 0, 2],
        [9, 7, 2],
        [12, 12, 3],
      ])
        add(b + s, root - 12 + n, l);
    } else if (type === "lead") {
      const melody = [
        [76, 72, 71, 69, 72],
        [72, 69, 67, 64, 67],
        [67, 72, 76, 79, 76],
        [74, 71, 67, 71, 74],
      ][i];
      [0, 3, 6, 10, 12].forEach((s, j) =>
        add(b + s, melody[j] + (variant ? 12 : 0), j === 4 ? 4 : 2),
      );
    } else {
      for (let n of [0, third, 7, i === 0 ? 10 : 11]) {
        if (type === "keys") {
          add(b, root + 12 + n, 6);
          add(b + 8, root + 12 + n, variant ? 4 : 7);
        } else add(b, root + n, 16);
      }
    }
  });
  return notes;
}
export function track(type, empty = false) {
  const [name, color] = instruments[type];
  return {
    id: uid(),
    type,
    name,
    color,
    volume: type === "drums" ? 0.8 : 0.66,
    pan: 0,
    mute: false,
    solo: false,
    kit: 0,
    filter: 20000,
    echo: 0,
    drive: 0,
    clips: empty ? [] : [clip(type, 0)],
  };
}
export function clip(
  type,
  start,
  variant = 0,
  length = 64,
  name = instruments[type][0],
) {
  return {
    id: uid(),
    start,
    length,
    offset: 0,
    name,
    pattern: pattern(type, variant),
  };
}
export function project(demo = true) {
  const tracks = demo
    ? ["drums", "bass", "keys", "lead", "pad"].map((type) => track(type, true))
    : [];
  if (demo) {
    const layouts = [
      [
        [0, 64, "Main Beat"],
        [64, 64, "Main Beat"],
        [128, 64, "Beat Variation", 1],
        [192, 64, "Main Beat"],
      ],
      [
        [0, 64, "Deep Bass"],
        [64, 64, "Deep Bass"],
        [128, 64, "Deep Bass"],
        [192, 48, "Bass Out"],
      ],
      [
        [0, 128, "Soft Chords"],
        [128, 128, "Soft Chords"],
      ],
      [
        [32, 64, "Neon Lead"],
        [128, 64, "Neon Lead"],
        [192, 48, "Lead Octave", 1],
      ],
      [
        [0, 96, "Air Pad"],
        [112, 80, "Air Pad"],
        [192, 64, "Air Pad"],
      ],
    ];
    tracks.forEach((t, i) => {
      t.clips = layouts[i].map(([s, l, n, v]) => clip(t.type, s, v, l, n));
    });
    tracks[3].echo = 0.26;
    tracks[3].pan = 0.16;
    tracks[4].pan = -0.2;
  }
  return {
    version: 1,
    title: demo ? "Midnight Drive" : "Untitled Project",
    bpm: 100,
    master: 0.8,
    tracks,
    assets: {},
  };
}
export function splitClip(t, c, at, p) {
  if (at <= c.start || at >= c.start + c.length) return;
  const right = {
    ...structuredClone(c),
    start: at,
    offset:
      c.offset +
      (p && t.type === "audio"
        ? duration(p, c.start, at - c.start) / stepTime(p)
        : at - c.start),
    length: c.start + c.length - at,
    id: uid(),
  };
  c.length = at - c.start;
  c.fadeOut = 0;
  right.fadeIn = 0;
  t.clips.push(right);
  return right;
}
export function validate(p) {
  const between = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  const str = (x) => typeof x === "string" && x.length <= 256;
  const ids = new Set();
  const id = (x) =>
    str(x) && /^[a-zA-Z0-9-]+$/.test(x) && !ids.has(x) && ids.add(x);
  if (
    p?.version !== 1 ||
    !validTiming(p) ||
    !validRack(p.mastering) ||
    !str(p.title) ||
    !between(p.bpm, 40, 240) ||
    !between(p.master, 0, 1) ||
    !p.assets ||
    !Array.isArray(p.tracks)
  )
    throw Error("Invalid project");
  for (const t of p.tracks) {
    if (
      !id(t.id) ||
      !validRack(t.rack) ||
      !validAutomation(t.automation) ||
      !str(t.type) ||
      !Object.hasOwn(instruments, t.type) ||
      !str(t.name) ||
      !/^#[a-fA-F0-9]{6}$/.test(t.color) ||
      !between(t.volume, 0, 1) ||
      !between(t.pan, -1, 1) ||
      !between(t.swing ?? 0, 0, 65) ||
      !between(t.filter, 200, 20000) ||
      !between(t.drive, 0, 1) ||
      !between(t.echo, 0, 1) ||
      !Number.isInteger(t.kit) ||
      !kits[t.kit] ||
      !Array.isArray(t.clips)
    )
      throw Error("Invalid track");
    for (const c of t.clips) {
      if (
        !id(c.id) ||
        !str(c.name) ||
        !between(c.gainDb ?? 0, -48, 12) ||
        !between(c.fadeIn ?? 0, 0, 1) ||
        !between(c.fadeOut ?? 0, 0, 1) ||
        !between(c.start, 0, 65536) ||
        !between(c.length, 0.001, 65536) ||
        !between(c.offset, 0, 65536)
      )
        throw Error("Invalid clip");
      if (t.type === "audio") {
        if (!str(c.asset) || !/^data:.*?;base64,/.test(p.assets[c.asset]))
          throw Error("Missing audio");
      } else if (
        !Array.isArray(c.pattern) ||
        (t.type === "drums"
          ? c.pattern.length !== 5 ||
            Object.values(c.velocities ?? {}).some(
              (v) => !Number.isInteger(v) || !between(v, 1, 127),
            ) ||
            c.pattern.some(
              (row) =>
                !row.every((s) => Number.isInteger(s) && between(s, 0, 15)),
            )
          : c.pattern.some(
              ([s, n, l, v = 100]) =>
                !Number.isInteger(v) ||
                !between(v, 1, 127) ||
                !between(s, 0, 63) ||
                !between(n, 0, 127) ||
                !between(l, 1, 64),
            ))
      )
        throw Error("Invalid pattern");
    }
  }
  return p;
}
export function crossfade(t, c) {
  for (const other of t.clips) {
    if (other === c) continue;
    const [a, b] = c.start < other.start ? [c, other] : [other, c];
    const length = a.start + a.length - b.start;
    if (length <= 0 || length > Math.min(a.length, b.length)) continue;
    a.fadeOut = length / a.length;
    b.fadeIn = length / b.length;
  }
}
export function envelope(c, fraction) {
  const base = 10 ** ((c.gainDb || 0) / 20);
  return (
    base *
    Math.min(
      1,
      c.fadeIn ? fraction / c.fadeIn : 1,
      c.fadeOut ? (1 - fraction) / c.fadeOut : 1,
    )
  );
}

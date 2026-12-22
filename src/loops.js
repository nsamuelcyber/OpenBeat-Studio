import { track, clip, uid } from "./song.js";
const grooves = {
  "Garage shuffle": [
    [0, 7, 10],
    [4, 12],
    [0, 3, 6, 8, 11, 14, 15],
    [2, 9],
    [5, 12],
  ],
  "Disco pulse": [
    [0, 4, 8, 12],
    [4, 11, 12],
    [0, 3, 4, 7, 8, 11, 12, 15],
    [2, 6, 10, 14],
    [4, 12],
  ],
  "Dusty soul": [
    [0, 3, 9, 10],
    [4, 12],
    [0, 2, 5, 6, 8, 10, 13, 14],
    [15],
    [12],
  ],
  Minimal: [[0, 4, 8, 12], [12], [3, 7, 11, 15], [6, 14], [4]],
  "Late night": [
    [0, 6, 10, 14],
    [4, 12],
    [0, 2, 4, 6, 8, 10, 12, 14],
    [7, 15],
    [12],
  ],
  House: [
    [0, 4, 8, 12],
    [4, 12],
    [0, 4, 8, 12],
    [2, 6, 10, 14],
    [4, 12],
  ],
  "Half time": [
    [0, 7, 10, 13],
    [8],
    [0, 2, 4, 6, 7, 8, 10, 12, 14, 15],
    [3, 11],
    [8],
  ],
  Breaks: [
    [0, 3, 6, 10, 11],
    [4, 9, 12],
    [0, 2, 5, 6, 8, 10, 13, 14],
    [7],
    [4, 12],
  ],
};
export const styles = Object.keys(grooves);
export function loopTracks(style, root, scale, parts, at) {
  const key =
    scale === "Minor" ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const pitch = (n) => key[n % 7] + 12 * Math.floor(n / 7) + root;
  const chordSets = [
    [0, 5, 2, 6],
    [0, 3, 5, 4],
    [5, 3, 0, 4],
    [0, 6, 5, 3],
  ];
  const progression = chordSets[Math.floor(Math.random() * chordSets.length)];
  return parts.map((type) => {
    const t = track(type, true),
      c = clip(type, at, 0, 64, style + " · " + t.name);
    t.clips = [c];
    if (type === "drums") {
      if (style === "Garage shuffle" || style === "Dusty soul") t.swing = 28;
      t.kit = style === "House" ? 2 : style === "Late night" ? 1 : 0;
      c.pattern = structuredClone(grooves[style]);
      return t;
    }
    c.pattern = [];
    for (const [i, degree] of progression.entries()) {
      const bar = i * 16;
      if (type === "bass") {
        for (const s of grooves[style][0])
          c.pattern.push([bar + s, 24 + pitch(degree), 2]);
      } else if (type === "lead") {
        for (const s of [0, 3, 6, 9, 12]) {
          const n = degree + [0, 2, 4, 7][Math.floor(Math.random() * 4)];
          c.pattern.push([bar + s, 60 + pitch(n), s === 12 ? 4 : 2]);
        }
      } else {
        for (const n of [degree, degree + 2, degree + 4, degree + 6])
          for (const s of type === "pad" ? [0] : [0, 8])
            c.pattern.push([
              bar + s,
              (type === "pad" ? 36 : 48) + pitch(n),
              type === "pad" ? 16 : 6,
            ]);
      }
    }
    return t;
  });
}
export function variation(t, c, append) {
  const next = structuredClone(c);
  next.id = uid();
  next.name = c.name.slice(0, 220) + " · Variation";
  if (t.type === "drums") {
    for (const [i, row] of next.pattern.entries()) {
      const step = i === 0 ? 14 : Math.floor(Math.random() * 16);
      next.pattern[i] = row.includes(step)
        ? row.filter((n) => n !== step)
        : [...row, step];
    }
  } else {
    for (const [i, note] of next.pattern.entries()) {
      if (i % 3 === 0) note[1] += note[1] > 72 ? -12 : 12;
    }
  }
  if (append) {
    next.start = Math.max(...t.clips.map((k) => k.start + k.length));
    t.clips.push(next);
  } else t.clips[t.clips.indexOf(c)] = next;
  return next;
}

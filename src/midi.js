import midiFile from "midi-file";
import { clip, track, clamp, swung } from "./song.js";

export const drumMidi = [36, 38, 42, 46, 39];
export function padFor(n) {
  if (n === 35 || n === 36) return 0;
  if (n === 38 || n === 40) return 1;
  if (n === 39 || n === 37) return 4;
  if (n === 46 || n >= 49) return 3;
  return 2;
}
// Imported and performed parts share the arranger's sixteenth-note grid.
export function partFromEvents(type, events, at = 0, name) {
  const t = track(type, true);
  if (name) t.name = name.slice(0, 60);
  const drum = type === "drums",
    size = drum ? 16 : 64,
    parts = new Map();
  for (const e of events) {
    let start = Math.max(0, Math.round(e.start));
    const until = drum ? start + 1 : Math.max(start + 1, Math.round(e.end));
    if (!Number.isFinite(until) || until + at > 65536)
      throw Error("Part exceeds timeline range");
    const velocity = clamp(Math.round(e.velocity ?? 100), 1, 127);
    while (start < until) {
      const base = Math.floor(start / size) * size,
        s = start - base;
      if (!parts.has(base)) {
        const c = clip(type, at + base, 0, size, t.name);
        c.pattern = drum ? [[], [], [], [], []] : [];
        if (drum) c.velocities = {};
        parts.set(base, c);
      }
      const c = parts.get(base),
        l = Math.min(until - start, size - s);
      if (drum) {
        const row = padFor(e.note);
        if (!c.pattern[row].includes(s)) c.pattern[row].push(s);
        c.velocities[row + "-" + s] = velocity;
      } else {
        const note = clamp(e.note, 20, 96);
        const old = c.pattern.find(([time, n]) => time === s && n === note);
        if (old) {
          old[2] = Math.max(old[2], l);
          old[3] = velocity;
        } else c.pattern.push([s, note, l, velocity]);
      }
      start += l;
    }
  }
  t.clips = [...parts.values()].sort((a, b) => a.start - b.start);
  return t;
}
export function readMidi(bytes, at) {
  const { header, tracks } = midiFile.parseMidi(bytes);
  if (!header.ticksPerBeat || header.format === 2)
    throw Error("Use a beat-based type 0 or 1 MIDI file.");
  let bpm;
  const rows = [];
  for (const events of tracks) {
    let tick = 0,
      name;
    const groups = new Map();
    for (const e of events) {
      tick += e.deltaTime;
      if (e.type === "setTempo" && !bpm)
        bpm = clamp(Math.round(60000000 / e.microsecondsPerBeat), 40, 240);
      if (e.type === "trackName") name = e.text;
      if (!["noteOn", "noteOff", "programChange"].includes(e.type)) continue;
      if (!groups.has(e.channel))
        groups.set(e.channel, {
          type: e.channel === 9 ? "drums" : "keys",
          notes: [],
          open: new Map(),
        });
      const g = groups.get(e.channel),
        n = e.noteNumber;
      if (e.type === "programChange") {
        const k = e.programNumber;
        if (e.channel !== 9)
          g.type =
            k >= 32 && k < 40
              ? "bass"
              : k >= 80 && k < 88
                ? "lead"
                : k >= 88 && k < 96
                  ? "pad"
                  : "keys";
        continue;
      }
      const step = (tick * 4) / header.ticksPerBeat;
      if (g.open.has(n)) {
        g.open.get(n).end = step;
        g.open.delete(n);
      }
      if (e.type === "noteOn" && e.velocity) {
        const note = {
          start: step,
          end: step + 1,
          note: n,
          velocity: e.velocity,
        };
        g.notes.push(note);
        g.open.set(n, note);
      }
    }
    for (const g of groups.values())
      if (g.notes.length) rows.push(partFromEvents(g.type, g.notes, at, name));
  }
  if (!rows.length) throw Error("No MIDI notes found.");
  return { rows, bpm };
}
export function writeMidi(p) {
  const header = { format: 1, ticksPerBeat: 480 };
  const end = { type: "endOfTrack", deltaTime: 0 };
  const tracks = [
    [
      {
        type: "setTempo",
        microsecondsPerBeat: Math.round(60000000 / p.bpm),
        deltaTime: 0,
      },
      end,
    ],
  ];
  let index = 0;
  for (const t of p.tracks) {
    if (t.type === "audio" || !t.clips.length) continue;
    const drums = t.type === "drums";
    const channel = drums ? 9 : index++ % 15;
    const ch = !drums && channel >= 9 ? channel + 1 : channel;
    const events = [];
    for (const c of t.clips) {
      if (c.muted) continue;
      const notes = drums
        ? c.pattern.flatMap((row, i) =>
            row.map((s) => [
              s,
              drumMidi[i],
              0.5,
              c.velocities?.[i + "-" + s] ?? 100,
            ]),
          )
        : c.pattern;
      for (
        let cycle = 0;
        cycle < c.offset + c.length;
        cycle += drums ? 16 : 64
      ) {
        for (const [s, n, l, v = 100] of notes) {
          const start = cycle + swung(t, s) - c.offset;
          const finish = Math.min(
            c.length,
            drums ? start + l : cycle + s + l - c.offset,
          );
          if (start >= finish || finish <= 0) continue;
          const a = Math.round((c.start + Math.max(0, start)) * 120),
            b = Math.max(a + 1, Math.round((c.start + finish) * 120));
          events.push(
            { at: a, type: "noteOn", noteNumber: n, velocity: v, channel: ch },
            { at: b, type: "noteOff", noteNumber: n, velocity: 0, channel: ch },
          );
        }
      }
    }
    if (!events.length) continue;
    events.sort(
      (a, b) =>
        a.at - b.at ||
        Number(a.type === "noteOn") - Number(b.type === "noteOn"),
    );
    let last = 0;
    for (const e of events) {
      e.deltaTime = e.at - last;
      last = e.at;
    }
    const trackEvents = [
      { type: "trackName", text: t.name.replace(/[^ -~]/g, "_"), deltaTime: 0 },
    ];
    if (!drums)
      trackEvents.push({
        type: "programChange",
        programNumber: { bass: 33, keys: 4, lead: 80, pad: 89 }[t.type],
        channel: ch,
        deltaTime: 0,
      });
    tracks.push(trackEvents.concat(events, end));
  }
  if (tracks.length === 1)
    throw Error("Add an instrument part before MIDI export.");
  return new Uint8Array(midiFile.writeMidi({ header, tracks }));
}

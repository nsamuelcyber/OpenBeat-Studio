import test from "node:test";
import assert from "node:assert/strict";
import midiFile from "midi-file";
import { project, validate, track } from "../src/song.js";
import { partFromEvents, readMidi, writeMidi } from "../src/midi.js";
test("MIDI export and import preserve instrument types, tempo, notes and dynamics", () => {
  const p = project(false);
  p.bpm = 119;
  const notes = [
    { start: 3.1, end: 6.8, note: 64, velocity: 74 },
    { start: 62, end: 68, note: 71, velocity: 57 },
  ];
  p.tracks = ["keys", "bass", "lead", "pad"].map((k) =>
    partFromEvents(k, notes, 16),
  );
  p.tracks.push(
    partFromEvents("drums", [{ start: 1, end: 2, note: 36, velocity: 65 }]),
    track("audio", true),
  );
  const file = writeMidi(validate(p));
  const { rows, bpm } = readMidi(file, 0);
  assert.equal(bpm, 119);
  assert.deepEqual(
    rows.map((t) => t.type),
    ["keys", "bass", "lead", "pad", "drums"],
  );
  assert.deepEqual(rows[0].clips[0].pattern, [[19, 64, 4, 74]]);
  assert.deepEqual(rows[0].clips[1].pattern, [
    [14, 71, 2, 57],
    [16, 71, 4, 57],
  ]);
  assert.equal(rows[4].clips[0].velocities["0-1"], 65);
  validate({ ...p, tracks: rows });
});
test("swing shifts repeated drum hits without losing them, muted clips skipped", () => {
  const t = partFromEvents("drums", [
    { start: 1, end: 2, note: 38, velocity: 98 },
  ]);
  t.swing = 65;
  t.clips[0].length = 32;
  const p = { ...project(false), tracks: [t] };
  const restored = validate(JSON.parse(JSON.stringify(p)));
  const { tracks } = midiFile.parseMidi(writeMidi(restored));
  let tick = 0,
    hits = [];
  for (const e of tracks[1]) {
    tick += e.deltaTime;
    if (e.type === "noteOn") hits.push(tick);
  }
  assert.deepEqual(hits, [198, 2118]);
  t.clips[0].muted = true;
  assert.throws(() => writeMidi(p), /instrument/);
  t.clips[0].velocities["1-1"] = 128;
  assert.throws(() => validate(p), /pattern/);
});

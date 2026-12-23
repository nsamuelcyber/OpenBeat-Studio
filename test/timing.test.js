import test from "node:test";
import assert from "node:assert/strict";
import {
  clock,
  barSteps,
  beatSteps,
  duration,
  lengthFor,
  setTiming,
} from "../src/timing.js";
import { project, track, validate, splitClip, stepTime } from "../src/song.js";
import { scheduleLanes } from "../src/automation.js";
import { readMidi, writeMidi, applyControllers } from "../src/midi.js";
import midiFile from "midi-file";
const song = () => ({
  ...project(),
  meter: "7/8",
  bpm: 120,
  tempos: [
    [14, 60],
    [28, 180],
  ],
});
test("meter, elapsed time, inverse seeks and legacy 4/4", () => {
  const p = song(),
    m = clock(p);
  assert.equal(barSteps(project()), 16);
  assert.equal(barSteps(p), 14);
  assert.equal(beatSteps(p), 2);
  assert.equal(m.seconds(28), 5.25);
  for (const s of [0, 13.5, 14, 18, 28, 30.55, 44, 8192])
    assert.ok(Math.abs(m.step(m.seconds(s)) - s) < 1e-8);
  assert.equal(duration(p, 10, 8), 1.5);
  assert.equal(lengthFor(p, 10, 1.5), 8);
  assert.equal(validate(JSON.parse(JSON.stringify(p))).meter, "7/8");
  for (const tempos of [
    [[0, 90]],
    [[1.1, 90]],
    [[1, 39]],
    [[1, 250]],
    [
      [1, 80],
      [1, 90],
    ],
    null,
  ])
    assert.throws(() => validate({ ...p, tempos }));
  assert.throws(() => validate({ ...p, meter: "3/0" }));
});
test("tempo edits and splits preserve audio content and wall-clock duration", () => {
  const p = song(),
    t = track("audio", true),
    c = { start: 10, offset: 2, length: 8 };
  t.clips.push(c);
  p.tracks.push(t);
  setTiming(p, { bpm: 60, tempos: [[12, 120]] });
  assert.equal(duration(p, c.start, c.length), 1.5);
  assert.equal(c.offset * stepTime(p), 0.25);
  const tail = splitClip(t, c, 14, p);
  assert.equal(tail.offset * stepTime(p), 1);
  assert.equal(duration(p, tail.start, tail.length), 0.75);
});
test("automation remains linear in steps across tempo changes and seeks", () => {
  const ops = [];
  scheduleLanes(
    {
      volume: {
        setValueAtTime: (...v) => ops.push(v),
        linearRampToValueAtTime: (...v) => ops.push(v),
      },
    },
    {
      automation: {
        volume: {
          points: [
            [10, 0],
            [18, 1],
          ],
          bypass: false,
        },
      },
    },
    1.5,
    0,
    clock(song()),
    4,
  );
  assert.deepEqual(ops, [
    [0.25, 0],
    [0.5, 0.25],
    [1, 1.25],
  ]);
});
test("MIDI conductor track, volume and pan round trip", () => {
  const p = song(),
    t = p.tracks[0];
  applyControllers(
    t,
    [
      [0, 7, 100],
      [3, 10, 64],
      [3, 10, 127],
      [7, 7, 0],
    ],
    0,
  );
  const result = readMidi(writeMidi(validate(p)));
  assert.equal(result.meter, p.meter);
  assert.deepEqual(result.tempos, p.tempos);
  assert.deepEqual(result.rows[0].automation, t.automation);
});
test("MIDI CC64 extends only released notes on that channel until pedal up", () => {
  const base = { channel: 0, deltaTime: 0 };
  const events = [
    { type: "controller", controllerType: 64, value: 127 },
    { type: "noteOn", noteNumber: 60, velocity: 100 },
    { type: "noteOn", channel: 1, noteNumber: 67, velocity: 100 },
    { type: "noteOff", noteNumber: 60, velocity: 0, deltaTime: 120 },
    { type: "noteOff", channel: 1, noteNumber: 67, velocity: 0 },
    { type: "controller", controllerType: 64, value: 0, deltaTime: 360 },
    { type: "endOfTrack" },
  ];
  const bytes = midiFile.writeMidi({
    header: { format: 0, ticksPerBeat: 480 },
    tracks: [events.map((e) => ({ ...base, ...e }))],
  });
  assert.deepEqual(
    readMidi(bytes).rows.map((t) => t.clips[0].pattern[0][2]),
    [4, 1],
  );
});

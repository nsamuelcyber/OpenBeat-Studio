import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { measure } from "../src/loudness.js";
import { readEffect, validEffect } from "../src/effects.js";
import { flat, validRack } from "../src/mix.js";
import { vocalEQ } from "../src/vocal-eq.js";
import { project, validate } from "../src/song.js";
import { clock } from "../src/timing.js";
import { movePoints, scheduleLanes } from "../src/automation.js";
import { applyControllers, writeMidi, readMidi } from "../src/midi.js";
const rate = 44100;
const tone = (hz, gain = 1, seconds = 1) =>
  Float32Array.from(
    { length: rate * seconds },
    (_, i) => gain * Math.sin((2 * Math.PI * hz * i) / rate),
  );
const silence = tone(0);
test("K-weighted stereo loudness, gated tails, silent and short files", () => {
  const s = tone(1000, 0.1, 2);
  const a = measure([s, s], rate);
  assert.ok(Math.abs(a.integrated + 20) < 0.08, a.integrated);
  assert.ok(Math.abs(a.sample + 20) < 0.01);
  assert.ok(a.peak >= a.sample);
  const mono = measure([s, new Float32Array(s.length)], rate);
  assert.ok(Math.abs(a.integrated - mono.integrated - 3.01) < 0.01);
  const gated = new Float32Array(8 * rate);
  gated.set(s);
  assert.ok(
    Math.abs(measure([gated, gated], rate).integrated - a.integrated) < 0.5,
  );
  const empty = measure([silence, silence], rate);
  assert.equal(empty.integrated, -Infinity);
  assert.equal(empty.peak, -Infinity);
  const short = s.slice(0, 1000);
  assert.equal(measure([short, short], rate).integrated, -Infinity);
});
test("oversampling detects peaks missed by sample meters across chunk boundaries", () => {
  const wave = Float32Array.from(
    { length: rate },
    (_, i) =>
      Math.sin((Math.PI * i) / 2 + Math.PI / 4) *
      Math.min(1, i / 500, (rate - 1 - i) / 500),
  );
  const values = measure([wave, wave], rate);
  assert.ok(Math.abs(values.sample + 3.01) < 0.02);
  assert.ok(Math.abs(values.peak) < 0.02, values.peak);
});
test("effect validation, legacy chains and bypass order survive a project round trip", () => {
  const effect = readEffect(readFileSync("examples/Telephone.obfx", "utf8"));
  const rack = {
    ...flat,
    order: ["boost", "compress", "effect", "eq", "reverb"],
    bypass: ["compress"],
    effect,
  };
  const p = project();
  p.tracks[0].rack = rack;
  p.mastering = { ...flat };
  assert.deepEqual(
    validate(JSON.parse(JSON.stringify(p))).tracks[0].rack,
    rack,
  );
  assert.equal(validRack({ ...rack, order: ["eq", "eq"] }), false);
  assert.equal(validRack({ ...rack, bypass: ["unknown"] }), false);
  assert.equal(
    validEffect({
      ...effect,
      filters: [{ ...effect.filters[0], type: "script" }],
    }),
    false,
  );
  assert.throws(() =>
    readEffect(
      JSON.stringify({ ...effect, filters: Array(10).fill(effect.filters[0]) }),
    ),
  );
  assert.throws(() =>
    readEffect(
      JSON.stringify({
        ...effect,
        filters: [{ ...effect.filters[0], hz: -100 }],
      }),
    ),
  );
});
test("vocal EQ uses only the requested region and rejects silence", () => {
  const data = new Float32Array(2 * rate);
  data.set(tone(180, 0.3), rate);
  const b = {
    sampleRate: rate,
    numberOfChannels: 1,
    length: data.length,
    getChannelData: () => data,
  };
  assert.throws(() => vocalEQ(b, 0, 1), /audible/);
  const eq = vocalEQ(b, 1, 1);
  assert.ok(eq.low < 0);
  assert.ok(validRack({ ...flat, ...eq }));
});
test("grouped points move together without colliding or leaving the lane", () => {
  const points = [
    [0, 0],
    [4, 0.5],
    [8, 0.75],
    [12, 0],
  ];
  const moved = movePoints(points, new Set([1, 2]), 20, 1, 0, 1, 16);
  assert.equal(moved[2][1], 1);
  assert.equal(moved[1][1], 0.75);
  assert.ok(moved[2][0] < 12);
  assert.equal(moved[2][0] - moved[1][0], 4);
  assert.deepEqual(points[1], [4, 0.5]);
});
test("effect controllers survive MIDI round trip and reverb wet level respects intensity", () => {
  const p = project(),
    t = p.tracks[0];
  applyControllers(
    t,
    [
      [0, 91, 127],
      [4, 91, 0],
      [1, 74, 81],
      [2, 94, 101],
    ],
    0,
  );
  const row = readMidi(writeMidi(p)).rows[0];
  assert.deepEqual(row.automation, t.automation);
  const calls = [];
  const param = {
    setValueAtTime: (v) => calls.push(v),
    linearRampToValueAtTime: (v) => calls.push(v),
  };
  scheduleLanes({ reverb: { param, scale: 0.5 / 65 } }, t, 0, 0, clock(p), 5);
  assert.ok(Math.abs(calls[0] - 35 / 65) < 1e-10);
  assert.equal(calls[1], 0);
});

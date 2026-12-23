import { clock } from "../src/timing.js";
import test from "node:test";
import assert from "node:assert/strict";
import { project, validate } from "../src/song.js";
import { activeLane, valueAt, scheduleLanes } from "../src/automation.js";
const points = [
  [4, 0],
  [12, 1],
  [20, 0],
];
test("automation holds edge values and interpolates from a seek through a loop boundary", () => {
  assert.equal(valueAt(points, 0), 0);
  assert.equal(valueAt(points, 8), 0.5);
  assert.equal(valueAt(points, 21), 0);
  const t = { automation: { pan: { points, bypass: false } } };
  const ops = [];
  const row = {
    pan: {
      setValueAtTime: (v, s) => ops.push(["set", v, s]),
      linearRampToValueAtTime: (v, s) => ops.push(["line", v, s]),
    },
  };
  scheduleLanes(row, t, 2, 5, clock({ bpm: 60 }), 4);
  scheduleLanes(row, t, 0, 7, clock({ bpm: 60 }), 4);
  assert.deepEqual(ops, [
    ["set", 0.5, 5],
    ["line", 1, 6],
    ["line", 0.5, 7],
    ["set", 0, 7],
    ["line", 0, 8],
    ["line", 1, 10],
    ["line", 0.5, 11],
  ]);
  t.automation.pan.bypass = true;
  assert.equal(activeLane(t, "pan"), null);
});
test("automation persists, rejects invalid keys, times, duplicate points and out-of-range values", () => {
  const p = project(),
    t = p.tracks[1];
  t.automation = { echo: { points, bypass: false } };
  assert.deepEqual(
    validate(JSON.parse(JSON.stringify(p))).tracks[1].automation,
    t.automation,
  );
  for (const bad of [
    [
      [2, 0],
      [2, 1],
    ],
    [
      [2, 0],
      [1, 1],
    ],
    [[-1, 0]],
    [[1, 1.4]],
    [[1, NaN]],
  ]) {
    t.automation.echo.points = bad;
    assert.throws(() => validate(p), /track/);
  }
  t.automation = { unknown: { points, bypass: false } };
  assert.throws(() => validate(p), /track/);
});

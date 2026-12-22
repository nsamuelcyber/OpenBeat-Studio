import test from "node:test";
import assert from "node:assert/strict";
import {
  project,
  validate,
  end,
  stepTime,
  splitClip,
  audible,
} from "../src/song.js";
import { wav } from "../src/audio.js";
test("demo survives project serialization and lasts sixteen bars", () => {
  const p = validate(JSON.parse(JSON.stringify(project())));
  assert.equal(end(p), 256);
  assert.equal(end(p) * stepTime(p), 38.4);
  assert.equal(p.tracks.length, 5);
});
test("split twice preserves source offsets and duration", () => {
  const t = project().tracks[0],
    c = t.clips[0],
    r = splitClip(t, c, 23),
    last = splitClip(t, r, 42);
  assert.deepEqual([c.length, r.length, last.length], [23, 19, 22]);
  assert.equal(last.offset, 42);
  assert.equal(splitClip(t, c, 0), undefined);
});
test("mute overrides solo and multiple tracks may be soloed", () => {
  const p = project(),
    [a, b] = p.tracks;
  a.solo = true;
  assert(!audible(p, b));
  b.solo = true;
  assert(audible(p, b));
  b.mute = true;
  assert(!audible(p, b));
});
test("malformed project and beat data are rejected", () => {
  const p = project();
  p.tracks[0].clips[0].pattern[0] = [99];
  assert.throws(() => validate(p));
  assert.throws(() => validate({ ...project(), bpm: 0 }));
  assert.throws(() => validate({}));
});
test("WAV contains interleaved 16-bit stereo with amplitude limits", async () => {
  const blob = wav({
    length: 2,
    sampleRate: 44100,
    getChannelData: (ch) => (ch ? [0.5, -0.5] : [2, -2]),
  });
  const v = new DataView(await blob.arrayBuffer());
  assert.equal(v.byteLength, 52);
  assert.equal(v.getUint32(24, true), 44100);
  assert.equal(v.getInt16(44, true), 32767);
  assert.equal(v.getInt16(46, true), 16384);
  assert.equal(v.getInt16(48, true), -32767);
});
import { envelope, crossfade } from "../src/song.js";
test("overlapping clips crossfade with complementary ramps", () => {
  const a = { start: 0, length: 8 },
    b = { start: 6, length: 8 };
  crossfade({ clips: [a, b] }, b);
  assert.equal(a.fadeOut, 0.25);
  assert.equal(b.fadeIn, 0.25);
  assert.equal(envelope(a, 7 / 8) + envelope(b, 1 / 8), 1);
  assert.equal(envelope(a, 1), 0);
  assert.equal(envelope(b, 0), 0);
});

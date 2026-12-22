import test from "node:test";
import assert from "node:assert/strict";
import { analyse, processVoice, nearest, midi, scales } from "../src/voice.js";
const rate = 44100,
  tone = (hz, seconds = 1) =>
    Float32Array.from(
      { length: rate * seconds },
      (_, i) => 0.5 * Math.sin((i * 2 * Math.PI * hz) / rate),
    );
function measured(a) {
  let cycles = 0;
  for (let i = 5000; i < a.length - 5000; i++)
    if (a[i] < 0 && a[i + 1] >= 0) cycles++;
  return (cycles * rate) / (a.length - 10000);
}
test("corrects a flat A to 440 Hz and keeps the duration", () => {
  const dry = tone(431),
    track = analyse(dry, rate);
  assert.equal(track.regions.length, 1);
  const [wet] = processVoice([dry], rate, track, { amount: 1 });
  assert.equal(wet.length, dry.length);
  assert.ok(Math.abs(measured(wet) - 440) < 2, measured(wet));
  assert.deepEqual(processVoice([dry], rate, track, { amount: 0 })[0], dry);
});
test("custom scale, manual offsets, stretch and audio-to-MIDI", () => {
  const a = tone(220),
    info = analyse(a, rate);
  assert.equal(nearest(69, [0]), 72);
  const opts = {
    allowed: scales.Major,
    edits: { 0: 100 },
    transpose: 0,
    amount: 1,
    stretch: 1.35,
  };
  const [b] = processVoice([a], rate, info, opts);
  assert.ok(Math.abs(measured(b) - 233.08) < 2, measured(b));
  assert.equal(b.length, Math.round(rate * 1.35));
  const file = midi(info, rate, 100, opts);
  assert.equal(Buffer.from(file.slice(0, 4)).toString(), "MThd");
  assert.equal(file[file.indexOf(144, 28) + 1], 70 - 12);
});
test("silence is unvoiced and stays silent", () => {
  const a = tone(0),
    info = analyse(a, rate);
  assert.equal(info.regions.length, 0);
  assert.deepEqual(
    processVoice([a], rate, info, { clean: true, harmony: 7 })[0],
    a,
  );
});

import test from "node:test";
import assert from "node:assert/strict";
import { cleanVoice } from "../src/cleanup.js";
const rate = 44100;
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
const options = { room: 0, noise: 100, decay: 0.7, profile: "auto" };
test("noise suppression reduces hiss beneath a sustained note, preserving pitch energy", () => {
  let x = 512;
  const tone = Float32Array.from({ length: rate * 2 }, (_, i) =>
    i > rate * 0.6 && i < rate * 1.7
      ? 0.26 * Math.sin((i * 2 * Math.PI * 330) / rate)
      : 0,
  );
  const signal = tone.map(
    (v) =>
      v +
      0.06 *
        ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2147483648 - 1),
  );
  for (const profile of ["auto", "intro"]) {
    const result = cleanVoice(signal, rate, { ...options, profile });
    const err = (a) =>
      rms(a.map((v, i) => v - tone[i]).slice(rate, 1.5 * rate));
    assert.ok(err(result) < err(signal) * 0.72);
    assert.ok(rms(result.slice(rate, 1.5 * rate)) > 0.17);
  }
});
test("late reflections attenuated while sustained note is preserved", () => {
  const input = Float32Array.from(
    { length: rate * 2 },
    (_, i) =>
      0.4 *
      Math.sin((i * 2 * Math.PI * 420) / rate) *
      Math.exp(-12 * Math.max(0, i / rate - 1)),
  );
  const result = cleanVoice(input, rate, { ...options, noise: 0, room: 100 });
  assert.ok(rms(result.slice(rate * 0.3, rate * 0.8)) > 0.26);
  assert.ok(
    rms(result.slice(rate * 1.1)) < 0.66 * rms(input.slice(rate * 1.1)),
  );
  assert.equal(result.length, input.length);
});
test("bypass is exact and short silent clips remain finite", () => {
  const input = new Float32Array([0, 0.2, 0.5]);
  assert.deepEqual(cleanVoice(input, 48000, { ...options, noise: 0 }), input);
  assert.deepEqual(
    cleanVoice(new Float32Array(127), 48000, options),
    new Float32Array(127),
  );
});

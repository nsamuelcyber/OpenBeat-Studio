import test from "node:test";
import assert from "node:assert/strict";
import { LivePitch } from "../src/live-dsp.js";
import { scales } from "../src/voice.js";
function tune(hz, rate, amount = 100, allowed = scales.Chromatic) {
  const engine = new LivePitch(rate, { amount, speed: 0, allowed });
  const input = Float32Array.from(
    { length: 2 * rate },
    (_, i) => Math.sin((2 * Math.PI * i * hz) / rate) * 0.4,
  );
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i += 128)
    engine.process(input.subarray(i, i + 128), out.subarray(i, i + 128));
  let crossings = 0;
  for (let i = rate; i < out.length; i++)
    if (out[i - 1] < 0 && out[i] >= 0) crossings++;
  return { engine, input, out, crossings };
}
test("live correction runs continuously across 128-sample audio blocks", () => {
  for (const rate of [44100, 48000, 96000]) {
    for (const hz of [430, 451, 217, 109]) {
      const { engine, crossings, out } = tune(hz, rate);
      const target = hz > 400 ? 440 : hz > 200 ? 220 : 110;
      assert.ok(Math.abs(engine.hz - hz) < 1);
      assert.ok(
        Math.abs(crossings - target) <= 1,
        "output " + crossings + " Hz",
      );
      assert.ok(out.every(Number.isFinite));
    }
  }
});
test("live bypass preserves samples, silence and transport latency", () => {
  const { engine, out, input } = tune(431, 48000, 0);
  assert.deepEqual(out.slice(engine.latency), input.slice(0, -engine.latency));
  assert.equal(tune(0, 44100).engine.target, 0);
});
test("key restriction changes live target and partial correction blends pitch", () => {
  assert.equal(tune(440, 48000, 100, [10]).engine.target, 70);
  assert.ok(Math.abs(tune(430, 48000, 50).crossings - 435) <= 1);
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  match,
  validRack,
  describe,
  presets,
  presetSettings,
} from "../src/mix.js";
import { project, validate } from "../src/song.js";
import { styles, loopTracks, variation } from "../src/loops.js";
test("reference estimate is gain independent and bounded", () => {
  const ref = (freq, gain) => ({
    sampleRate: 44100,
    numberOfChannels: 1,
    getChannelData: () =>
      Float32Array.from(
        { length: 44100 },
        (_, i) => gain * Math.sin((2 * Math.PI * i * freq) / 44100),
      ),
  });
  const same = match(ref(100, 0.1), ref(100, 0.9));
  assert.ok(same.every((n) => n === 0));
  const [low, , high] = match(ref(100, 0.5), ref(9000, 0.5));
  assert.equal(low, 6);
  assert.equal(high, -6);
});
test("preset and keyword generator produce valid saved settings", () => {
  for (const name in presets) assert.ok(validRack(presetSettings(name)));
  const rack = describe("bright vocal with hall");
  assert.equal(rack.high, 4);
  assert.equal(rack.reverb, 28);
  assert.equal(describe("unknown"), null);
  assert.throws(() =>
    validate({ ...project(false), mastering: { ...rack, boost: 99 } }),
  );
});
test("loop builder creates editable in-range clips and extends without changing the source", () => {
  for (const style of styles) {
    const p = project(false);
    p.tracks = loopTracks(
      style,
      11,
      "Major",
      ["drums", "bass", "keys", "lead", "pad"],
      16,
    );
    for (const t of p.tracks) {
      const old = t.clips[0],
        before = structuredClone(old);
      const next = variation(t, old, true);
      assert.equal(next.start, 80);
      assert.deepEqual(old, before);
      assert.notDeepEqual(next.pattern, old.pattern);
    }
    validate(p);
  }
});

// Optional evaluation with known sources. Run from the repository root.
import { execFileSync, spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { fft, ifft } from "fourier-transform";
import { chromium } from "playwright-core";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
import { cleanVoice } from "../src/cleanup.js";
import { wav } from "../src/audio.js";
import { measure } from "../src/loudness.js";

const run = (args, options = {}) =>
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args], {
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
    ...options,
  });
function decode(id, rate) {
  const out = run([
    "-i",
    ".local/quality/" + id + ".wav",
    "-t",
    "6",
    "-ac",
    "1",
    "-ar",
    String(rate),
    "-f",
    "f32le",
    "pipe:1",
  ]);
  return new Float32Array(out.buffer, out.byteOffset, out.length / 4);
}
const energy = (x) => x.reduce((sum, v) => sum + v * v, 0);
const db = (x) => 10 * Math.log10(x);
const normalize = (samples, target) => {
  const gain = target / Math.sqrt(energy(samples) / samples.length);
  return samples.map((x) => x * gain);
};
function roomTest(id) {
  const rate = 24000,
    size = 262144,
    ir = new Float64Array(size),
    tone = new Float64Array(size);
  ir.set(decode(id, rate));
  for (let i = 0; i < rate; i++) {
    const x = 2 * Math.PI * ((182 * i) / rate + 17 * (i / rate) ** 2);
    tone[i] =
      (0.6 * Math.sin(x) + 0.3 * Math.sin(2 * x) + 0.1 * Math.sin(4 * x)) *
      Math.min(1, i / 240, (rate - i) / 240);
  }
  // fourier-transform reuses scratch buffers for transforms of equal length.
  const [a, b] = fft(tone).map((channel) => channel.slice()),
    [c, d] = fft(ir);
  for (let i = 0; i < a.length; i++) {
    const x = a[i] * c[i] - b[i] * d[i];
    b[i] = a[i] * d[i] + b[i] * c[i];
    a[i] = x;
  }
  const signal = normalize(
    Float32Array.from(ifft(a, b).slice(0, 4 * rate)),
    0.06,
  );
  const cleaned = cleanVoice(signal, rate, {
    noise: 0,
    room: 85,
    decay: 1.5,
    profile: "auto",
  });
  const delta = (from, to) =>
    db(
      energy(cleaned.slice(rate * from, rate * to)) /
        energy(signal.slice(rate * from, rate * to)),
    );
  console.log(
    id,
    "body / late change (dB)",
    delta(0.3, 0.9).toFixed(2),
    delta(1.2, 4).toFixed(2),
  );
  assert.ok(
    Number.isFinite(delta(1.2, 4)) &&
      delta(1.2, 4) < delta(0.3, 0.9) &&
      delta(0.3, 0.9) > -1.5,
  );
}
for (const id of ["church", "york", "reactor"]) roomTest(id);

function checkMeter(hz) {
  const rate = 44100,
    n = rate * 6;
  const a = Float32Array.from(
    { length: n },
    (_, i) =>
      Math.sin((2 * Math.PI * hz * i) / rate + 0.785398) *
      (i < rate ? 0.00001 : i < rate * 4 ? 0.5 : 0.05) *
      Math.min(
        1,
        Math.abs(i - rate) / 500,
        Math.abs(i - 4 * rate) / 500,
        (n - i - 1) / 500,
      ),
  );
  const b = a.map((x) => 0.82 * x),
    raw = Float32Array.from(
      { length: n * 2 },
      (_, i) => (i % 2 ? b : a)[i >> 1],
    );
  const res = spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-f",
      "f32le",
      "-ar",
      "44100",
      "-ac",
      "2",
      "-i",
      "pipe:0",
      "-af",
      "ebur128=peak=true:framelog=verbose",
      "-f",
      "null",
      "-",
    ],
    { input: Buffer.from(raw.buffer), windowsHide: true },
  );
  assert.equal(res.status, 0);
  const ref = res.stderr.toString().split("Summary:").at(-1);
  const ours = measure([a, b], rate);
  const integrated = Number(ref.match(/I:\s*([-.\d]+)/)?.[1]),
    peak = Number(ref.match(/Peak:\s*([-.\d]+)/)?.[1]);
  console.log(
    hz,
    "OpenBeat / FFmpeg",
    ours.integrated.toFixed(2),
    integrated,
    ours.peak.toFixed(2),
    peak,
  );
  assert.ok(
    Math.abs(integrated - ours.integrated) < 0.1 &&
      Math.abs(peak - ours.peak) < 0.1,
  );
}
for (const hz of [80, 997, 5000, 11025]) checkMeter(hz);
if (process.argv.includes("--skip-stems")) process.exit(0);
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL("OpenBeat-Studio.html").href);
  await page.waitForSelector(".clip");
  await page.context().setOffline(true);
  const rate = await page.evaluate(async () => {
    const ctx = new AudioContext();
    const r = ctx.sampleRate;
    await ctx.close();
    return r;
  });
  const n = Math.round(rate * 4.8);
  const sample = (id) => decode(id, rate);
  const kick = sample("Kick-01"),
    hat = sample("Hi-Hat-01"),
    snare = sample("Snare-01"),
    sub = sample("808-01");
  const drum = new Float32Array(n),
    bass = new Float32Array(n);
  function hit(dest, source, beat, gain) {
    const start = Math.round(beat * rate * 0.6);
    for (let i = 0; i < source.length && i + start < n; i++)
      dest[i + start] += gain * source[i];
  }
  for (let i = 0; i < 8; i++) {
    hit(drum, i % 2 ? snare : kick, i, 1);
    hit(drum, hat, i + 0.5, 0.45);
    if (i % 2 === 0) hit(bass, sub, i, 1);
  }
  for (const name of [
    "Spanish Guitars-5",
    "Flute Ambience 2 100BPM",
    "Orchestral Loop 01",
  ]) {
    const music = sample(name);
    const sources = {
      Drums: normalize(drum, 0.045),
      Bass: normalize(bass, 0.04),
      Other: normalize(
        Float32Array.from({ length: n }, (_, i) => music[i % music.length]),
        0.055,
      ),
    };
    const mix = sources.Other.map(
      (s, i) => s + sources.Drums[i] + sources.Bass[i],
    );
    assert.ok(mix.every((x) => Math.abs(x) < 1));
    const data = wav({
      length: n,
      sampleRate: rate,
      getChannelData: () => mix,
    });
    await page.click(".tools [data-do=separate]");
    await page.setInputFiles("#mixFile", {
      name: "fixture.wav",
      mimeType: "audio/wav",
      buffer: Buffer.from(await data.arrayBuffer()),
    });
    await page.click("#runJob");
    await page.waitForSelector("#zipJob:visible", { timeout: 180000 });
    const download = page.waitForEvent("download");
    await page.click("#zipJob");
    const files = unzipSync(await readFile(await (await download).path()));
    const scores = {};
    for (const [key, reference] of Object.entries(sources)) {
      const bytes = files[key + ".wav"],
        view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
      assert.equal(view.getUint32(24, true), rate);
      assert.equal(bytes.length, 44 + 4 * n);
      const estimate = reference.map(
        (_, i) =>
          (view.getInt16(44 + 4 * i, true) + view.getInt16(46 + 4 * i, true)) /
          65534,
      );
      const error = (y) => energy(reference.map((v, i) => v - y[i]));
      const score = db(error(mix) / error(estimate));
      assert.ok(Number.isFinite(score));
      scores[key] = score.toFixed(2);
    }
    console.log(name, "error reduction (dB)", scores);
    await page.keyboard.press("Escape");
  }
} finally {
  await browser.close();
}

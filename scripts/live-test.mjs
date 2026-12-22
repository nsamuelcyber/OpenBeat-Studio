import { preview } from "vite";
import { chromium } from "playwright-core";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { wav } from "../src/audio.js";
import { analyse } from "../src/voice.js";
// Chrome receives a deterministic 430 Hz input in place of a physical microphone.
const rate = 48000,
  tone = Float32Array.from(
    { length: rate * 6 },
    (_, i) => 0.23 * Math.sin((2 * Math.PI * i * 430) / rate),
  );
await mkdir("test-results", { recursive: true });
const path = resolve("test-results/mic.wav");
await writeFile(
  path,
  new Uint8Array(
    await wav({
      length: tone.length,
      sampleRate: rate,
      getChannelData: () => tone,
    }).arrayBuffer(),
  ),
);
const server = await preview({ preview: { host: "127.0.0.1", port: 5197 } });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--use-file-for-fake-audio-capture=" + path,
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (err) => {
    errors.push(err.message);
    console.error(err);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 250));
  });
  p.setDefaultTimeout(9500);
  const portable = process.argv.includes("--portable");
  const url = process.argv.includes("--live")
    ? "https://nsamuelcyber.github.io/OpenBeat-Studio/"
    : portable
      ? pathToFileURL("OpenBeat-Studio.html").href
      : server.resolvedUrls.local[0];
  await p.goto(url);
  await p.waitForSelector(".clip");
  const click = (id) =>
    p
      .locator('[data-do="' + id + '"]:visible')
      .last()
      .click();
  await click("project");
  await click("new");
  await click("go-new");
  for (const wet of [false, true]) {
    await click("live");
    await p.selectOption("#capture", wet ? "1" : "0");
    await p.locator("#liveAmount").fill("100");
    await p.locator("#liveSpeed").fill("0");
    await p.click("#checkMic");
    try {
      await p.waitForFunction(() =>
        document.querySelector("#liveRead").textContent.includes("A4"),
      );
    } catch (e) {
      console.log(await p.locator("dialog[open]").innerText());
      throw e;
    }
    await p.screenshot({ path: "test-results/live-tune.png" });
    await p.click("#checkMic");
    await p.click("#enableLive");
    await click("record");
    await p.waitForFunction(() =>
      document.querySelector("#livePitch")?.textContent.includes("A4"),
    );
    await click("monitorMute");
    await p.waitForSelector('[aria-label="Unmute monitoring"]');
    await click("monitorMute");
    await p.waitForTimeout(1350);
    await click("record");
    await p.waitForFunction(
      (n) => document.querySelectorAll(".lane").length === n,
      wet ? 2 : 1,
    );
    assert.equal(await p.locator(".monitoring").count(), 0);
    const file = p.waitForEvent("download");
    await click("save");
    const song = JSON.parse(await readFile(await (await file).path(), "utf8"));
    const asset = song.assets[song.tracks.at(-1).clips[0].asset];
    const samples = await p.evaluate(async (data) => {
      const ctx = new OfflineAudioContext(1, 48000, 48000);
      const b = await ctx.decodeAudioData(
        await (await fetch(data)).arrayBuffer(),
      );
      return Array.from(b.getChannelData(0).slice(12000, 42000));
    }, asset);
    const notes = analyse(Float32Array.from(samples), 48000)
      .notes.filter(Boolean)
      .sort((a, b) => a - b);
    const hz = 440 * 2 ** ((notes[Math.floor(notes.length / 2)] - 69) / 12);
    console.log(wet ? "Tuned" : "Original", hz, "Hz");
    assert.ok(Math.abs(hz - (wet ? 440 : 430)) < 2);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}

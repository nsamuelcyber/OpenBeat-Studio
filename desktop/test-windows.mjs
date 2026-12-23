// Launch only the locally built app, with an isolated profile and fake devices.
import { _electron } from "playwright-core";
import { createShareServer, newKey } from "../server/server.mjs";
import { mkdtemp, readFile, stat } from "node:fs/promises";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { path7za } from "7zip-bin";

const folder = await mkdtemp(resolve("staging", "test-"));
const name = "OpenBeat Studio.exe";
const unpacked = resolve("release", "win-unpacked");
const setup = resolve("release", "OpenBeat-Studio-Setup.exe");
let root = unpacked;
if (!process.argv.includes("--unpacked")) {
  // 7za reads the embedded 7z payload directly, skipping the NSIS wrapper.
  execFileSync(path7za, ["x", "-y", "-o" + folder, setup], {
    windowsHide: true,
    stdio: "pipe",
  });
  root = folder;
  const hash = async (file) =>
    createHash("sha256")
      .update(await readFile(file))
      .digest("hex");
  for (const file of [name, "resources/app.asar", "resources/Notices.txt"]) {
    assert.equal(
      await hash(join(root, file)),
      await hash(join(unpacked, file)),
    );
  }
  console.log("Verified installer payload hashes");
}
const app = await _electron.launch({
  executablePath: join(root, name),
  args: [
    "--user-data-dir=" + join(folder, "profile"),
    "--use-fake-device-for-media-stream",
    "--mute-audio",
  ],
  timeout: 60000,
});
try {
  const page = await app.firstWindow();
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 190));
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 220));
  });
  const version = JSON.parse(await readFile("package.json", "utf8")).version;
  await page.waitForSelector(".clip");
  assert.equal(
    await page.locator('meta[name="openbeat-desktop"]').getAttribute("content"),
    version,
  );
  assert.equal(await page.evaluate(() => typeof window.require), "undefined");
  const hostKey = newKey();
  const server = createShareServer({ hostKey });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await page.click("header [data-do=share]");
    await page.fill(
      ".sharing [name=server]",
      "http://127.0.0.1:" + server.address().port,
    );
    await page.fill(".sharing [name=key]", hostKey);
    await page.fill(".sharing [name=name]", "Desktop");
    await page.click(".sharing [data-action=create]");
    await page.waitForSelector(".share-link input");
    await page.keyboard.press("Escape");
    console.log("Verified desktop sharing on loopback");
  } finally {
    server.close();
  }
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector(".clip");
  await page.click("header [data-do=share]");
  await page.waitForSelector(".sharing [data-action=create]");
  await page.keyboard.press("Escape");
  await page.click("header [data-do=downloadApp]");
  assert.equal(
    await page.locator(".pcDownload").getAttribute("href"),
    "https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest",
  );
  for (const file of ["SIGNING", "PRIVACY"]) {
    await page.waitForSelector(
      `a[href="https://github.com/nsamuelcyber/OpenBeat-Studio/blob/main/docs/${file}.md"]`,
    );
  }
  await page.click("[data-do=close]");
  await page.click("[data-do=timing]");
  await page.selectOption("#meter", "3/4");
  await page.fill("#tempoBpm", "112");
  await page.click("#setTempo");
  await page.click("#applyTiming");
  assert.equal(await page.locator(".tempoFlag").count(), 1);
  await page.click("[data-do=play]");
  await page.waitForFunction(
    () => !document.querySelector("time").textContent.startsWith("00:00.0"),
  );
  await page.click("[data-do=stop]");
  await page.click("[data-do=undo]");
  assert.equal(await page.locator(".tempoFlag").count(), 0);
  await page.click(".tools [data-do=mastering]");
  await page.click('[data-tab="levels"]');
  await page.click("#measure");
  await page.waitForFunction(
    () => document.querySelector("#reading-integrated").textContent !== "—",
    null,
    { timeout: 90000 },
  );
  assert.ok(Number.isFinite(+(await page.textContent("#reading-peak"))));
  await page.keyboard.press("Escape");
  console.log("Verified offline desktop loudness analysis");
  await page.click("[data-do=tune]");
  await page.click("[data-do=practice]");
  await page.click("#applyVoice");
  await page.waitForSelector('.clip[title*="Tuned"]');
  await page.click("[data-do=cleanup]");
  await page.click("#useClean");
  await page.waitForSelector('.clip[title*="Cleaned"]');
  console.log(
    "Verified desktop version, offline playback and local audio workers",
  );
  const path = join(folder, "song.openbeat");
  await app.evaluate(({ session }, path) => {
    session.defaultSession.once("will-download", (_, item) =>
      item.setSavePath(path),
    );
  }, path);
  await page.click("header [data-do=save]");
  for (let i = 0; i < 100 && !(await stat(path).catch(() => null)); i++)
    await new Promise((r) => setTimeout(r, 100));
  const song = JSON.parse(await readFile(path, "utf8"));
  assert.equal(song.tracks.length, 6);
  console.log("Verified project download via desktop session");
  await app.evaluate(({ dialog }) => {
    globalThis.prompts = [];
    dialog.showMessageBox = async (win, options) => {
      globalThis.prompts.push(options.message);
      return { response: 0 };
    };
  });
  await page.click("[data-do=live]");
  await page.click("#checkMic");
  await page.waitForFunction(
    () =>
      document.querySelector("#checkMic").textContent === "Stop test" ||
      document.querySelector("#liveHelp").textContent.includes("unavailable"),
  );
  console.log(await page.textContent("#liveHelp"));
  assert.equal(await page.textContent("#checkMic"), "Stop test");
  const prompts = await app.evaluate(() => globalThis.prompts);
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /microphone/);
  await page.click("#disableLive");
  console.log("Verified microphone prompt with simulated input and Live Tune");
  await page.click(".tools [data-do=separate]");
  await page.click("#mixDemo");
  await page.click("#runJob");
  await page.waitForFunction(
    () =>
      document.querySelector(".stemrow") ||
      document.querySelector("#job").textContent.includes("failed"),
    null,
    { timeout: 210000 },
  );
  console.log(await page.textContent("#job"));
  assert.equal(await page.locator(".stemrow").count(), 4);
  assert.deepEqual(errors, []);
  console.log("Desktop AI separation succeeded offline");
} finally {
  await app.close();
}

import assert from "node:assert/strict";
import { unzipSync } from "fflate";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { readFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const server = await preview({ preview: { host: "127.0.0.1", port: 5193 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  const count = (s) => page.locator(s).count();
  const click = (id) =>
    page
      .locator('[data-do="' + id + '"]:visible')
      .last()
      .click();
  const download = async (id) => {
    const waiting = page.waitForEvent("download", { timeout: 30000 });
    await click(id);
    const file = await waiting;
    return readFile(await file.path());
  };
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".clip");
  assert.equal(await count(".lane"), 5);
  await page.evaluate(() => document.fonts.ready);
  await mkdir("test-results", { recursive: true });
  await page.screenshot({ path: "test-results/studio.png" });
  await click("timing");
  await page.selectOption("#meter", "6/8");
  await page.fill("#initialBpm", "120");
  for (const [bar, bpm] of [
    [5, 90],
    [9, 132],
    [13, 120],
  ]) {
    await page.fill("#tempoBar", String(bar));
    await page.fill("#tempoBpm", String(bpm));
    await page.click("#setTempo");
  }
  await page.screenshot({ path: "test-results/timing.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/timing-mobile.png" });
  await page.click("#applyTiming");
  await page.screenshot({ path: "test-results/grid-mobile.png" });
  await page.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await count(".tempoFlag"), 3);
  const timed = JSON.parse(await download("save"));
  assert.equal(timed.meter, "6/8");
  assert.deepEqual(timed.tempos, [
    [48, 90],
    [96, 132],
    [144, 120],
  ]);
  const timedMix = await download("export");
  const seconds =
    (48 * 15) / 120 + (48 * 15) / 90 + (48 * 15) / 132 + (112 * 15) / 120;
  assert.ok(Math.abs((timedMix.length - 44) / 176400 - seconds) < 0.0001);
  await click("play");
  await page.waitForFunction(
    () => !document.querySelector("time").textContent.startsWith("00:00.0"),
  );
  await click("stop");
  await click("undo");
  assert.equal(await count(".tempoFlag"), 0);
  console.log("Verified meter, tempo steps, WAV duration, playback and undo");
  await click("downloadApp");
  assert.equal(
    await page.getAttribute(".pcDownload", "href"),
    "https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio-Setup.exe",
  );
  for (const file of ["SIGNING", "PRIVACY"]) {
    await page.waitForSelector(
      `a[href="https://github.com/nsamuelcyber/OpenBeat-Studio/blob/main/docs/${file}.md"]`,
    );
  }
  await page.screenshot({ path: "test-results/download.png" });
  await click("close");
  await page.keyboard.press("a");
  const curve = page.locator(".curve").first();
  const rect = await curve.boundingBox();
  const point = async (x, y) =>
    page.mouse.click(rect.x + x * rect.width, rect.y + y * rect.height);
  await point(0.125, 0.2);
  await point(0.25, 0.75);
  await point(0.375, 0.45);
  await page.waitForSelector(".curve i[data-point='2']");
  const dot = page.locator(".curve i").nth(1);
  await dot.hover();
  await page.mouse.down();
  await page.mouse.move(
    rect.x + 0.3125 * rect.width,
    rect.y + 0.85 * rect.height,
    { steps: 6 },
  );
  await page.mouse.up();
  const savedCurve = JSON.parse(await download("save")).tracks[0].automation
    .volume;
  assert.deepEqual(
    savedCurve.points.map((a) => a[0]),
    [32, 80, 96],
  );
  await curve
    .locator("i")
    .nth(0)
    .click({ modifiers: ["Shift"] });
  await dot.click({ modifiers: ["Shift"] });
  assert.equal(await count(".curve i.picked"), 2);
  await page.screenshot({ path: "test-results/automation.png" });
  await dot.hover();
  await page.mouse.down();
  const handle = await dot.boundingBox();
  await page.mouse.move(handle.x + 5 - rect.width / 16, handle.y + 5 - 4, {
    steps: 6,
  });
  await page.mouse.up();
  const grouped = JSON.parse(await download("save")).tracks[0].automation
    .volume;
  assert.deepEqual(
    grouped.points.map((a) => a[0]),
    [16, 64, 96],
  );
  await click("undo");
  await page.locator(".groupPoints").first().click();
  await curve.locator("i").first().click();
  await dot.click();
  await page.locator(".clearCurve").first().click();
  assert.equal(await count(".curve i"), 1);
  await click("undo");
  await dot.click({ button: "right" });
  assert.equal(await count(".curve i"), 2);
  await click("undo");
  await page.locator(".laneEnable").first().click();
  assert.equal(
    await page.locator(".laneEnable").first().getAttribute("aria-pressed"),
    "false",
  );
  await page.locator(".clearCurve").first().click();
  for (const key of ["low", "mid", "high", "reverb"]) {
    await page.locator(".autoRow select").first().selectOption(key);
    await point(0.25, 0.25);
    const effect = JSON.parse(await download("save")).tracks[0].automation[key];
    assert.ok(effect.points.length);
    await page.locator(".clearCurve").first().click();
  }
  await page.locator(".autoRow select").first().selectOption("volume");
  await click("automation");
  console.log("Verified automation editing, drag, save, undo and bypass");
  await click("play");
  await page.waitForFunction(
    () => document.querySelector("time").textContent !== "00:00.000",
  );
  assert.notEqual(await page.textContent("time"), "00:00.000");
  await click("stop");
  const step = '.step[data-row="0"][data-step="1"]';
  await page.click(step);
  assert.equal(await page.getAttribute(step, "aria-pressed"), "true");
  await click("undo");
  assert.equal(await page.getAttribute(step, "aria-pressed"), "false");
  await click("redo");
  await page.waitForTimeout(750);
  await page.reload();
  await page.waitForSelector(".clip");
  assert.equal(await page.getAttribute(step, "aria-pressed"), "true");
  await page.locator(".lane").nth(1).locator(".clip").first().click();
  await page.waitForSelector(".piano");
  await page.selectOption("#duration", "4");
  await page.click('[data-row="34"][data-step="2"]');
  assert.equal(await count('[data-row="34"].hit'), 4);
  await click("mixer");
  await click("autoMix");
  await page.click("#balance");
  await click("undo");
  await page.locator(".mixer [data-do=solo]").first().click();
  assert.equal(await count(".silent"), 4);
  await click("undo");
  await click("fx");
  await click("rack");
  await page.fill("#description", "bright vocal with hall");
  await page.click("#describe");
  assert.equal(await page.inputValue("#reverb"), "28");
  await page.click("#listen");
  await page.click("#applyRack");
  await click("mastering");
  await page.selectOption("#rackPreset", "Warm tape");
  await page.click('[data-tab="chain"]');
  await page.setInputFiles("#effectFile", "examples/Telephone.obfx");
  await page.waitForSelector('[data-stage="effect"]');
  await page.click('[data-stage="effect"] [data-action="up"]');
  await page.click('[data-stage="compress"] [data-action="bypass"]');
  await page.click("#listen");
  await page.click("#silence");
  await page.screenshot({ path: "test-results/chain.png" });
  await page.click("#applyRack");
  const configured = JSON.parse(await download("save")).mastering;
  assert.deepEqual(configured.bypass, ["compress"]);
  assert.deepEqual(configured.order, [
    "eq",
    "compress",
    "reverb",
    "effect",
    "boost",
  ]);
  await click("mastering");
  await page.click('[data-tab="chain"]');
  assert.equal(
    await page.locator('[data-stage="effect"] b').textContent(),
    "Telephone",
  );
  await page.click('[data-stage="effect"] [data-action="remove"]');
  await page.click("#resetOrder");
  await page.click("#applyRack");
  await click("reset");
  await click("cut");
  const clip = page.locator(".clip").first();
  await clip.click();
  assert.equal(await count(".clip"), 17);
  await click("select");
  await click("delete");
  assert.equal(await count(".clip"), 16);
  await click("undo");
  await click("undo");
  const song = await download("save");
  assert.equal(JSON.parse(song).mastering.low, 2);
  assert.equal(JSON.parse(song).tracks.length, 5);
  async function checkVoice() {
    await click("tune");
    await click("practice");
    await page.waitForSelector("#wet:enabled");
    assert.ok((await count("#segment option")) >= 5);
    await page.click("#keyGuess");
    assert.notEqual(await page.inputValue("#scale"), "Chromatic");
    await page.selectOption("#preset", "Hard tune");
    await page.selectOption("#scale", "Minor");
    await page.selectOption("#key", "9");
    await page.screenshot({ path: "test-results/tuning.png" });
    const file = page.waitForEvent("download");
    await page.click("#midi");
    assert.equal(
      (await readFile(await (await file).path())).toString("ascii", 0, 4),
      "MThd",
    );
    await page.click("#wet");
    await page.waitForSelector("#wet:enabled");
    await page.click("#applyVoice");
    await page.waitForSelector('.clip[title*="Tuned"]');
    await click("fx");
    await click("rack");
    await page.click("#autoVocal");
    assert.match(await page.textContent("#rackMessage"), /EQ suggested/);
    await page.click("#applyRack");
    await click("undo");
    await click("editor");
    await click("cleanup");
    await page.waitForSelector("#cleanVoice:enabled");
    await page.click("#dryVoice");
    await page.click("#removed");
    await page.selectOption("#profile", "intro");
    await page.waitForSelector("#cleanVoice:enabled");
    await page.selectOption("#profile", "auto");
    await page.click("#cleanVoice");
    await page.screenshot({ path: "test-results/cleanup.png" });
    await page.click("#useClean");
    await page.waitForSelector('.clip[title*="Cleaned"]');
    await click("undo");
    assert.equal(await count('.clip[title*="Cleaned"]'), 0);
    console.log(
      "Verified vocal cleanup, noise profiles, previews, apply and undo",
    );
    await click("tune");
    await page.click("#toNotes");
    await page.waitForSelector(".piano .step.hit");
    assert.equal(await count(".lane"), 7);
    await click("undo");
    await click("undo");
    await click("undo");
    assert.equal(await count(".lane"), 5);
  }
  await checkVoice();
  const wav = await download("export");
  await click("mastering");
  await page.setInputFiles("#reference", {
    name: "mix.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await page.waitForFunction(() =>
    document.querySelector("#rackMessage").textContent.startsWith("Applied"),
  );
  await page.screenshot({ path: "test-results/mastering.png" });
  await page.click('[data-tab="levels"]');
  await page.click("#measure");
  await page.waitForFunction(
    () => document.querySelector("#reading-integrated").textContent !== "—",
    null,
    { timeout: 90000 },
  );
  assert.ok(Number.isFinite(Number(await page.textContent("#reading-peak"))));
  await page.screenshot({ path: "test-results/loudness.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tab of ["levels", "chain", "tone"]) {
    await page.click('[data-tab="' + tab + '"]');
    assert.ok(
      await page
        .locator(".panel[open]")
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
      "mobile rack overflow " + tab,
    );
    await page.screenshot({ path: "test-results/" + tab + "-mobile.png" });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  console.log(
    "Mix LUFS, dBTP",
    await page.textContent("#reading-integrated"),
    await page.textContent("#reading-peak"),
  );
  await page.click('[data-tab="tone"]');
  await page.selectOption("#rackPreset", "Flat");
  assert.equal(await page.textContent("#reading-peak"), "—");
  await page.click("#applyRack");
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  assert(wav.length > 6500000 && wav.subarray(200, 100000).some((v) => v > 0));
  console.log(
    "Verified sequencer, undo/redo, autosave, piano roll, mixer, splitting and WAV audio",
  );
  await click("project");
  await click("new");
  await click("go-new");
  assert.equal(await count(".clip"), 0);
  await click("add");
  await click("add-drums");
  await page.click('.step[data-row="0"][data-step="0"]');
  await click("automation");
  const lane = await curve.boundingBox();
  await page.mouse.click(lane.x + 5, lane.y + lane.height + 2);
  await click("automation");
  const silent = await download("export");
  assert.ok(
    !silent.subarray(44).some((v) => v),
    "Volume automation silences exported WAV",
  );
  await click("undo");
  const audible = await download("export");
  assert.ok(audible.subarray(44).some((v) => v));
  await click("undo");
  await click("undo");
  assert.equal(await count(".clip"), 0);
  await click("add");
  await click("perform");
  await page.selectOption("#instrument", "drums");
  await page.keyboard.press("1");
  await page.selectOption("#instrument", "keys");
  await page.click("#armTake");
  await page.keyboard.down("a");
  await page.keyboard.down("e");
  await page.screenshot({ path: "test-results/perform.png" });
  await page.keyboard.up("a");
  await page.keyboard.up("e");
  await page.evaluate(() => {
    const input = { state: "connected", id: "test" };
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: async () => ({ inputs: new Map([["test", input]]) }),
    });
    window.sendMidi = (data) => input.onmidimessage({ data });
  });
  await page.click("#connectMidi");
  await page.evaluate(() => {
    window.sendMidi([0x90, 67, 81]);
    window.sendMidi([0x80, 67, 0]);
  });
  await page.click("#addTake");
  assert.equal(await count(".lane"), 1);
  await click("add");
  await click("perform");
  await page.selectOption("#instrument", "keys");
  await page.check("#overdub");
  await page.click("#connectMidi");
  await page.click("#armTake");
  await page.waitForFunction(() =>
    document.querySelector("#count").textContent.includes("Bar"),
  );
  await page.evaluate(() => {
    window.sendMidi([0xb0, 64, 127]);
    window.sendMidi([0x90, 64, 91]);
    window.sendMidi([0x80, 64, 0]);
    window.sendMidi([0xb0, 7, 88]);
    window.sendMidi([0xb0, 10, 127]);
    window.sendMidi([0xb0, 91, 127]);
    window.sendMidi([0xb0, 74, 127]);
    window.sendMidi([0xb0, 94, 127]);
  });
  await page.waitForTimeout(550);
  assert.equal(await count("#sustain.lit"), 1);
  assert.equal(await count("#beatLights .lit"), 1);
  await page.screenshot({ path: "test-results/overdub.png" });
  await page.evaluate(() => window.sendMidi([0xb0, 64, 0]));
  await page.click("#addTake");
  const dub = JSON.parse(await download("save"));
  assert.equal(dub.tracks.length, 2);
  assert.equal(dub.tracks[1].automation.reverb.points.at(-1)[1], 70);
  assert.equal(dub.tracks[1].automation.filter.points.at(-1)[1], 20000);
  assert.equal(dub.tracks[1].automation.echo.points.at(-1)[1], 1);
  assert.ok(dub.tracks[1].clips[0].pattern[0][2] >= 3);
  assert.equal(dub.tracks[1].automation.pan.points.at(-1)[1], 1);
  assert.equal(dub.tracks[1].automation.volume.points.at(-1)[1], 88 / 127);
  await click("undo");
  console.log("Verified overdub, sustain pedal and continuous control capture");
  await click("project");
  const part = await download("midiExport");
  assert.equal(part.toString("ascii", 0, 4), "MThd");
  await click("add");
  await click("midiImport");
  await page.setInputFiles("#midiFile", {
    name: "phrase.mid",
    mimeType: "audio/midi",
    buffer: part,
  });
  await page.waitForSelector(".lane:nth-of-type(2), .lane ~ .lane");
  const recorded = JSON.parse(await download("save"));
  assert.equal(recorded.tracks[0].clips[0].pattern.length, 3);
  assert.equal(recorded.tracks[0].clips[0].pattern[2][3], 81);
  assert.deepEqual(
    recorded.tracks[1].clips[0].pattern,
    recorded.tracks[0].clips[0].pattern,
  );
  await click("undo");
  await click("undo");
  assert.equal(await count(".clip"), 0);
  await click("add");
  await click("loops");
  await page.click("#createLoops");
  assert.equal(await count(".lane"), 3);
  await page.locator(".clip").first().click({ button: "right" });
  await click("extend");
  assert.equal(await count(".clip"), 4);
  await click("undo");
  await click("undo");
  await click("add");
  await click("add-drums");
  await page.click(step);
  await page.setInputFiles("#sample", {
    name: "mix.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await page.waitForSelector(".audioedit");
  await click("fades");
  await page.locator("#fadeIn").fill("20");
  await page.locator("#clipLevel").fill("-6");
  await page.click("#saveFades");
  assert.equal(
    await page.locator("[data-fade=fadeIn]").evaluate((el) => el.style.left),
    "20%",
  );
  await click("project");
  await click("history");
  await click("backup");
  await page.waitForSelector("[data-do=restore-0]");
  await click("restore-0");
  await page.waitForSelector(".lane:nth-child(3)");
  await page.waitForTimeout(300);
  await click("project");
  const archive = unzipSync(await download("stems"));
  assert.equal(Object.keys(archive).length, 2);
  assert.ok(
    Object.values(archive).every(
      (a) =>
        Buffer.from(a.slice(0, 4)).toString() === "RIFF" &&
        a.length === wav.length,
    ),
  );
  await click("input");
  await page.click("#devices");
  await page.selectOption("#countIn", "1");
  await page.selectOption("#punch", "1");
  await page.click("#saveInput");
  await click("record");
  await page.waitForSelector(".record.active");
  await page.waitForFunction(
    () => document.querySelectorAll(".lane").length === 3,
  );
  await click("input");
  await page.selectOption("#countIn", "0");
  await page.selectOption("#destination", "1");
  await page.click("#saveInput");
  await click("back");
  await click("record");
  await page.waitForSelector(".record.active");
  await page.waitForTimeout(850);
  await click("record");
  await page.waitForSelector(
    ".lane:last-of-type .clip, .lane:nth-child(4) .clip:nth-child(2)",
  );
  console.log(
    "Verified fades, snapshots, zipped stems, count-in, timed stop and punch-in",
  );
  await page.waitForTimeout(800);
  await page.reload();
  await page.waitForSelector(".clip");
  assert.equal(await count(".lane"), 3);
  await page.setInputFiles("#open", {
    name: "song.openbeat",
    mimeType: "application/json",
    buffer: song,
  });
  await page.waitForFunction(
    () => document.querySelectorAll(".lane").length === 5,
  );
  console.log(
    "Verified new project, import, simulated microphone capture and project restore",
  );
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await mobile.goto(server.resolvedUrls.local[0]);
  await mobile.waitForSelector(".clip");
  await mobile.screenshot({ path: "test-results/mobile.png" });
  await mobile.tap("[data-do=play]");
  await mobile.tap("[data-do=stop]");
  await mobile.tap("[data-do=project]");
  await mobile.tap("dialog [data-do=automation]");
  await mobile.tap(".autoGrid >> nth=0");
  assert.equal(await mobile.locator(".curve i").count(), 1);
  await mobile.tap("[data-do=project]");
  await mobile.tap("dialog [data-do=automation]");
  await mobile.tap("[data-do=add]");
  await mobile.tap("[data-do=perform]");
  await mobile.selectOption("#instrument", "drums");
  await mobile.tap("#armTake");
  await mobile.tap('[data-tone="36"]');
  await mobile.tap("#addTake");
  assert.equal(await mobile.locator(".lane").count(), 6);
  console.log(
    "Verified keyboard, simulated MIDI input, MIDI round-trip and touch pads",
  );
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector(".clip");
  await page.context().setOffline(false);
  console.log("Verified offline startup");
  if (process.argv.includes("--portable")) {
    await page.goto(pathToFileURL("OpenBeat-Studio.html").href);
    await page.waitForSelector(".clip");
    await click("play");
    await page.waitForFunction(
      () => document.querySelector("time").textContent !== "00:00.000",
    );
    assert.notEqual(await page.textContent("time"), "00:00.000");
    console.log("Verified standalone file playback");
    await click("stop");
    await checkVoice();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}

import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { project, track } from "../src/song.js";
import { flat } from "../src/mix.js";
import { readEffect } from "../src/effects.js";

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(pathToFileURL("OpenBeat-Studio.html").href);
  await page.waitForSelector(".clip");
  await page.context().setOffline(true);
  const p = project(false),
    t = track("drums");
  t.clips[0].length = 16;
  p.tracks.push(t);
  const render = async (title) => {
    p.title = title;
    await page.setInputFiles("#open", {
      name: "test.openbeat",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(p)),
    });
    await page.waitForFunction(
      (text) =>
        document.querySelector("header .project").textContent.includes(text),
      title,
    );
    const downloading = page.waitForEvent("download");
    await page.click("header [data-do=export]");
    return readFile(await (await downloading).path());
  };
  const dry = await render("Dry drums");
  t.rack = {
    ...flat,
    effect: readEffect(await readFile("examples/Telephone.obfx", "utf8")),
  };
  const telephone = await render("Telephone");
  assert.ok(!dry.equals(telephone));
  t.rack.bypass = ["effect"];
  assert.ok(dry.equals(await render("Bypass")));
  t.rack = { ...flat, compress: 85, boost: 8 };
  const after = await render("Output after compressor");
  t.rack.order = ["boost", "compress", "eq", "reverb"];
  assert.ok(!after.equals(await render("Output before compressor")));
  delete t.rack;
  for (const [key, value] of [
    ["low", 9],
    ["mid", -12],
    ["high", -12],
    ["reverb", 65],
  ]) {
    t.automation = {
      [key]: {
        points: [
          [0, value],
          [16, 0],
        ],
        bypass: false,
      },
    };
    assert.ok(!dry.equals(await render("Automated " + key)));
    t.automation[key].bypass = true;
    assert.ok(dry.equals(await render("Manual " + key)));
  }
  await page.click(".tools [data-do=mastering]");
  await page.selectOption("#rackPreset", "Air");
  await page.click('[data-tab="chain"]');
  const file = page.waitForEvent("download");
  await page.click("#saveFx");
  const eq = readEffect(await readFile(await (await file).path(), "utf8"));
  assert.deepEqual(
    eq.filters.map((f) => f.db),
    [0, -1, 3],
  );
  await page.setInputFiles("#effectFile", {
    name: "bad.obfx",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await page.waitForFunction(() =>
    document
      .querySelector("#effectStatus")
      .textContent.includes("valid OpenBeat FX"),
  );
  assert.equal(await page.locator('[data-stage="effect"]').count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Verified offline WAV processing, effect order, bit-identical bypass, four effect lanes, EQ file export and invalid plug-in handling.",
  );
} finally {
  await browser.close();
}

import { preview, createServer } from "vite";
import { chromium } from "playwright-core";
import { readFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
const dev = process.argv.includes("--dev");
const server = dev
  ? await createServer({ server: { host: "127.0.0.1", port: 5198 } })
  : await preview({ preview: { host: "127.0.0.1", port: 5196 } });
if (dev) await server.listen();
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 350));
  });
  await mkdir("test-results", { recursive: true });
  const portable = process.argv.includes("--portable");
  const url = process.argv.includes("--live")
    ? "https://nsamuelcyber.github.io/OpenBeat-Studio/"
    : portable
      ? pathToFileURL("OpenBeat-Studio.html").href
      : server.resolvedUrls.local[0];
  await page.goto(url);
  await page.waitForSelector(".clip");
  if (!portable && !dev)
    await page.waitForFunction(
      () => navigator.serviceWorker.controller?.state === "activated",
    );
  if (!dev) await page.context().setOffline(true);
  await page.click(".tools [data-do=separate]");
  await page.click("#mixDemo");
  if (portable) await page.selectOption("#layout", "pair");
  await page.click("#runJob");
  const start = Date.now();
  await page.waitForFunction(
    () =>
      document.querySelector("#results").children.length ||
      document.querySelector("#job").textContent.includes("failed"),
    null,
    { timeout: 180000 },
  );
  console.log(
    await page.textContent("#job"),
    (Date.now() - start) / 1000 + " s",
  );
  await page.screenshot({
    path: portable ? "test-results/stems-pair.png" : "test-results/stems.png",
  });
  const count = portable ? 2 : 4;
  assert.equal(await page.locator(".stemrow").count(), count);
  const file = page.waitForEvent("download");
  await page.click("#zipJob");
  const files = unzipSync(await readFile(await (await file).path()));
  assert.equal(Object.keys(files).length, count);
  const rms = [];
  for (const [name, data] of Object.entries(files)) {
    const a = new Int16Array(
      data.buffer,
      data.byteOffset + 44,
      (data.byteLength - 44) / 2,
    );
    const power =
      Math.sqrt(a.reduce((sum, v) => sum + v * v, 0) / a.length) / 32768;
    console.log(name, a.length, power);
    assert.ok(power > 0 && power < 0.9);
    rms.push(power);
  }
  assert.equal(new Set(rms).size, count);
  await page.click("#addJob");
  await page.waitForFunction(
    (n) => document.querySelectorAll(".lane").length === 5 + n,
    count,
  );
  await page.click("[data-do=undo]");
  assert.equal(await page.locator(".lane").count(), 5);
  console.log("Verified stem extraction, WAV contents, import and undo");
} finally {
  await browser.close();
  await server.close();
}

import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { createShareServer, newKey } from "../server/server.mjs";
import { request, parseAddress } from "../src/share-client.js";

const hostKey = newKey();
const server = createShareServer({ hostKey });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const errors = [];
const page = async (url) => {
  const p = await browser.newPage({ viewport: { width: 1300, height: 850 } });
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(url);
  await p.waitForSelector(".clip");
  return p;
};
const action = async (p, id) => {
  await p.click(".sharing [data-action=" + id + "]");
  await p.waitForSelector(".sharing[aria-busy]", {
    state: "detached",
    timeout: 60000,
  });
  const msg = await p
    .locator(".share-status.problem")
    .textContent({ timeout: 180 })
    .catch(() => "");
  if (msg) throw Error(msg);
};
const tab = (p, label) => p.click('.share-tabs [data-value="' + label + '"]');
const share = async (p) => {
  await p.click("header [data-do=share]");
  await p.waitForSelector(".sharing:not([aria-busy])");
};
const link = (p) => p.inputValue(".share-link input");
const close = (p) => p.keyboard.press("Escape");
const field = (p, key, value) => p.fill('[name="' + key + '"]', value);
try {
  await mkdir("test-results", { recursive: true });
  const owner = await page(pathToFileURL("OpenBeat-Studio.html").href);
  await share(owner);
  await owner.screenshot({ path: "test-results/share.png" });
  await field(owner, "server", origin);
  await field(owner, "name", "Producer");
  await field(owner, "key", hostKey);
  await action(owner, "create");
  const account = parseAddress(await link(owner), true);
  await tab(owner, "Invites");
  await field(owner, "guest", "Vocalist");
  await owner.selectOption('[name="role"]', "editor");
  await action(owner, "invite");
  const editor = await page(await link(owner));
  assert.equal(editor.url(), origin + "/");
  await action(editor, "join");
  await editor.fill("#bpm", "117");
  await editor.locator("#bpm").blur();
  await share(editor);
  await tab(editor, "Comments");
  await field(editor, "comment", "Try a longer intro <here>");
  await action(editor, "post");
  await tab(editor, "Versions");
  await field(editor, "summary", "First pass");
  await action(editor, "push");
  await close(editor);
  await tab(owner, "Versions");
  await owner.click("[data-action=push]");
  await owner.getByText(/A newer version exists/).waitFor();
  await owner.screenshot({ path: "test-results/conflict.png" });
  await owner.locator("[data-action=load]").first().click();
  await owner.waitForSelector(".sharing", { state: "detached" });
  assert.equal(await owner.inputValue("#bpm"), "117");
  await share(owner);
  await tab(owner, "Comments");
  await owner.getByText("Try a longer intro <here>").waitFor();
  await action(owner, "seek");
  await share(owner);
  await tab(owner, "Publish");
  await action(owner, "publish");
  const publicUrl = await link(owner);
  const listeners = await browser.newPage();
  await listeners.goto(publicUrl);
  assert.equal(await listeners.locator("footer a").count(), 0);
  await listeners.evaluate(() => document.querySelector("audio").play());
  await listeners.evaluate(() => document.querySelector("audio").pause());
  await listeners.click("form button");
  assert.equal(
    (await request({ origin, token: hostKey }, "admin"))[0].reported,
    1,
  );
  await owner.check('[name="remix"]');
  await action(owner, "publish");
  await listeners.goto(origin + "/songs");
  await listeners.click("footer a");
  await action(listeners, "join");
  await listeners
    .locator("header .project")
    .getByText(/Remix of/)
    .waitFor();
  await action(owner, "withdraw");
  assert.equal((await fetch(publicUrl)).status, 404);
  await tab(owner, "Invites");
  await action(owner, "revoke");
  await share(editor);
  assert.match(await editor.textContent(".share-status"), /Access denied/);
  const room = await request(account, "room");
  assert.equal(room.head, 2);
  assert.equal(room.invites.length, 0);
  assert.deepEqual(errors, []);
  console.log(
    "Passed portable owner, browser editor, private links, conflict, timed comment, publish, playback, report, remix, withdrawal and revocation.",
  );
} finally {
  await browser.close();
  server.close();
}

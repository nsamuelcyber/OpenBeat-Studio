import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { project } from "../src/song.js";
import { wav } from "../src/audio.js";
import { parseAddress, request } from "../src/share-client.js";
import { newKey, createShareServer } from "../server/server.mjs";

async function start(t, database) {
  const hostKey = newKey(),
    server = createShareServer({ hostKey, database });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  const stop = async () => {
    if (server.listening) {
      server.close();
      await once(server, "close");
    }
  };
  t.after(stop);
  const client = (token) => {
    const fn = (path, body) => request({ origin, token }, path, body);
    fn.token = token;
    return fn;
  };
  const host = client(hostKey);
  const create = async (song = project()) =>
    client((await host("create", { name: "Owner", project: song })).token);
  return { origin, stop, client, host, create };
}

test("Only accept local HTTP or HTTPS and explicit root links", () => {
  const url = "https://studio.example/#join=" + newKey();
  assert.equal(parseAddress(url, true).origin, "https://studio.example");
  for (const bad of [
    "http://studio.example",
    "https://x@example.com",
    "file:///",
    "https://example.com/api",
    "https://example.com?x=y",
    url,
  ])
    assert.throws(() => parseAddress(bad));
  assert.throws(() => parseAddress("https://example.com/#join=short", true));
});

test("Room credentials persist across restarts and stay out of shared data", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "openbeat-"));

  const database = join(dir, "test.sqlite");
  const first = await start(t, database);
  const p = project(),
    owner = await first.create(p);
  await first.stop();
  assert.equal((await readFile(database)).includes(owner.token), false);
  const next = await start(t, database);
  t.after(async () => rm(dir, { recursive: true, force: true }));
  const reconnect = next.client(owner.token);
  assert.deepEqual(await reconnect("version/1"), p);
  assert.equal(
    JSON.stringify(await reconnect("room")).includes(owner.token),
    false,
  );
  await reconnect("room", null);
  await assert.rejects(reconnect("room"), { status: 401 });
});

test("Roles, server-side authors, isolated comments and concurrent saves", async (t) => {
  const { client, create, host, origin } = await start(t);
  const owner = await create(),
    other = await create();
  const editor = client(
    (await owner("invite", { role: "editor", name: "Ed" })).token,
  );
  const reviewer = client(
    (await owner("invite", { role: "reviewer", name: "DJ" })).token,
  );
  const song = project(),
    update = { base: 1, project: song };
  await assert.rejects(client(newKey())("room"), { status: 401 });
  await assert.rejects(host("create", { name: "Owner", project: {} }), {
    status: 422,
  });
  await assert.rejects(owner("invite", { role: "owner", name: "X" }), {
    status: 400,
  });
  await assert.rejects(editor("invite", { role: "editor", name: "X" }), {
    status: 403,
  });
  await assert.rejects(reviewer("version", update), { status: 403 });
  await assert.rejects(editor("room", null), { status: 403 });
  await assert.rejects(editor("publish", null), { status: 403 });
  await assert.rejects(owner("admin"), { status: 403 });
  const results = await Promise.allSettled([
    editor("version", update),
    owner("version", update),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.find((r) => r.reason).reason.status, 409);
  assert.deepEqual(await reviewer("version/2"), song);
  await assert.rejects(editor("version", { base: 2, project: {} }), {
    status: 422,
  });
  assert.equal((await owner("room")).head, 2);
  await reviewer("comments", {
    version: 1,
    text: "Hi",
    position: 13.5,
    author: "Fake",
  });
  const room = await editor("room");
  assert.equal(room.invites, undefined);
  assert.equal(room.comments[0].author, "DJ");
  assert.equal(room.comments[0].position, 13.5);
  const del = "comments/" + room.comments[0].id;
  await assert.rejects(editor(del, null), { status: 403 });
  await assert.rejects(other(del, null), { status: 403 });
  await owner(del, null);
  assert.equal((await reviewer("room")).comments.length, 0);
  await owner("invite/" + (await reviewer("room")).member, null);
  await assert.rejects(reviewer("version/1"), { status: 401 });
  const denied = await fetch(origin + "/api/room", {
    headers: {
      Authorization: "Bearer " + owner.token,
      Origin: "https://foreign.example",
    },
  });
  assert.equal(denied.status, 403);
});

test("Only the approved snapshot is public and the host can moderate reports", async (t) => {
  const { client, host, origin, create } = await start(t);
  const song = project();
  song.title = "<script>test</script>";
  const owner = await create(song),
    id = (await owner("room")).id;
  const publicRead = client(),
    remix = "remix/" + id;
  const wave = wav({
    length: 32,
    sampleRate: 44100,
    getChannelData: () => new Float32Array(32),
  });
  const read = (path) => fetch(origin + "/" + path + "/" + id);
  assert.equal((await read("listen")).status, 404);
  await assert.rejects(owner("publish?version=1", new Blob(["bad"])), {
    status: 422,
  });
  await owner("publish?version=1", wave);
  await assert.rejects(publicRead(remix), { status: 403 });
  assert.equal((await read("audio")).headers.get("content-type"), "audio/wav");
  const html = await (await read("listen")).text();
  assert.ok(
    html.includes("&lt;script&gt;") &&
      !html.includes("<script>") &&
      !html.includes(owner.token),
  );
  await owner("publish?version=1&remix=1", wave);
  await owner("version", {
    base: 1,
    project: { ...song, title: "Unpublished title" },
  });
  assert.deepEqual(await publicRead(remix), song);
  await fetch(origin + "/report/" + id, { method: "POST" });
  assert.equal((await host("admin"))[0].reported, 1);
  await host("block/" + id, {});
  await assert.rejects(publicRead(remix), { status: 404 });
  assert.equal((await read("audio")).status, 404);
  await assert.rejects(owner("publish?version=2", wave), { status: 403 });
  await host("unblock/" + id, {});
  await owner("publish?version=2", wave);
  await owner("room", null);
  assert.equal((await read("listen")).status, 404);
});

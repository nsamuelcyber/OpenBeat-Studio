import { createServer } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { createReadStream } from "node:fs";
import { validate } from "../src/song.js";
import { songsPage } from "./pages.mjs";

export const newKey = () => randomBytes(32).toString("base64url");
const digest = (key) => createHash("sha256").update(key).digest("hex");
const uid = () => randomBytes(16).toString("hex");
const MiB = 1024 * 1024;
const loopback = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/;
function check(ok, status = 400, message = "Invalid request") {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function field(value, max) {
  check(typeof value === "string" && value.trim() && value.length <= max);
  return value.trim();
}
async function read(req, max) {
  check(
    !(Number(req.headers["content-length"]) > max),
    413,
    "Upload too large",
  );
  let size = 0;
  const chunks = [];
  for await (const part of req.iterator({ destroyOnReturn: false })) {
    size += part.length;
    check(size <= max, 413, "Upload too large");
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}
function parse(body) {
  try {
    const value = JSON.parse(body);
    if (value && typeof value === "object" && !Array.isArray(value))
      return value;
  } catch {}
  check(false);
}
function encode(project) {
  try {
    validate(project);
    if (
      Array.isArray(project.assets) ||
      typeof project.assets !== "object" ||
      Object.values(project.assets).some(
        (a) => typeof a !== "string" || !/^data:[^,]{0,160};base64,/.test(a),
      )
    )
      throw Error();
    return JSON.stringify(project);
  } catch {
    check(false, 422, "Invalid OpenBeat project");
  }
}
function validWave(a) {
  return (
    a.length >= 48 &&
    a.length % 4 === 0 &&
    a.toString("latin1", 0, 4) === "RIFF" &&
    a.readUInt32LE(4) === a.length - 8 &&
    a.toString("latin1", 8, 16) === "WAVEfmt " &&
    a.readUInt32LE(16) === 16 &&
    a.readUInt16LE(20) === 1 &&
    a.readUInt16LE(22) === 2 &&
    a.readUInt32LE(24) === 44100 &&
    a.readUInt32LE(28) === 176400 &&
    a.readUInt16LE(32) === 4 &&
    a.readUInt16LE(34) === 16 &&
    a.toString("latin1", 36, 40) === "data" &&
    a.readUInt32LE(40) === a.length - 44
  );
}
export function createShareServer({
  database = ":memory:",
  hostKey,
  origin,
  studioFile = "OpenBeat-Studio.html",
}) {
  if (typeof hostKey !== "string" || !/^[A-Za-z0-9_-]{32,128}$/.test(hostKey))
    throw Error("Use a random host key of 32–128 URL-safe characters");
  const db = new DatabaseSync(database);
  db.exec("PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;");
  db.exec(`
 CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY,head INTEGER DEFAULT 1,published INTEGER,remix INTEGER DEFAULT 0,reported INTEGER DEFAULT 0,blocked INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY, room TEXT REFERENCES rooms ON DELETE CASCADE, hash TEXT UNIQUE, name TEXT, role TEXT);
 CREATE TABLE IF NOT EXISTS revisions(room TEXT REFERENCES rooms ON DELETE CASCADE,version INTEGER,author TEXT,created INTEGER,summary TEXT,title TEXT,project TEXT,PRIMARY KEY(room,version));
 CREATE TABLE IF NOT EXISTS comments(id TEXT PRIMARY KEY,room TEXT REFERENCES rooms ON DELETE CASCADE,member TEXT,author TEXT,version INTEGER,position REAL,body TEXT,created INTEGER);
 CREATE TABLE IF NOT EXISTS mixes(room TEXT PRIMARY KEY REFERENCES rooms ON DELETE CASCADE,wav BLOB);
 `);
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const catalog =
    "SELECT r.id,r.published,r.remix,v.title FROM rooms r JOIN revisions v ON v.room=r.id AND v.version=r.published";
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function member(room, name, role) {
    const token = newKey();
    run(
      "INSERT INTO members VALUES(?,?,?,?,?)",
      uid(),
      room,
      digest(token),
      field(name, 48),
      role,
    );
    return { token };
  }
  function addVersion(id, version, author, body) {
    const project = encode(body.project);
    const summary = field(body.summary || "Shared project", 100);
    check(
      version <= 500 &&
        one(
          "SELECT coalesce(sum(length(cast(project as blob))),0) AS bytes FROM revisions WHERE room=?",
          id,
        ).bytes +
          Buffer.byteLength(project) <=
          512 * MiB,
      413,
      "Room is full. Save locally or start a new room.",
    );
    run(
      "INSERT INTO revisions VALUES(?,?,?,?,?,?,?)",
      id,
      version,
      author,
      Date.now(),
      summary,
      body.project.title,
      project,
    );
    return { version };
  }
  function unpublish(id) {
    run("DELETE FROM mixes WHERE room=?", id);
    run("UPDATE rooms SET published=NULL,remix=0 WHERE id=?", id);
  }
  const server = createServer(async (req, res) => {
    const send = (data, type = "application/json", status = 200) => {
      res.writeHead(status, { "Content-Type": type });
      res.end(type === "application/json" ? JSON.stringify(data) : data);
    };
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    try {
      const from = req.headers.origin;
      const own = origin || "http://127.0.0.1:" + server.address().port;
      check(
        req.headers.host === new URL(own).host ||
          req.headers.host === "127.0.0.1:" + server.address().port,
        403,
      );
      if (from) {
        check(
          from === own ||
            from === "null" ||
            from === "https://nsamuelcyber.github.io" ||
            loopback.test(from),
          403,
        );
        res.setHeader("Access-Control-Allow-Origin", from);
        res.setHeader("Vary", "Origin");
      }
      const method = req.method;
      if (method === "OPTIONS") {
        res.setHeader(
          "Access-Control-Allow-Headers",
          "Authorization, Content-Type",
        );
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE");
        res.writeHead(204);
        return res.end();
      }
      const { pathname: path, searchParams: params } = new URL(req.url, own);
      const key = method + " " + path;
      const html = "text/html; charset=utf-8";
      if (key === "GET /") {
        res.setHeader("Content-Type", html);
        return createReadStream(studioFile)
          .on("error", () =>
            send({ error: "Run npm run build first" }, "application/json", 503),
          )
          .pipe(res);
      }
      const pub = /^\/(listen|audio|report|api\/remix)\/([a-f0-9]{32})$/.exec(
        path,
      );
      if (key === "GET /songs" || pub) {
        res.setHeader(
          "Content-Security-Policy",
          "default-src 'none'; media-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'",
        );
        if (!pub)
          return send(
            songsPage(all(catalog + " ORDER BY v.created DESC")),
            html,
          );
        const [, kind, id] = pub;
        const song = one(catalog + " WHERE r.id=?", id);
        check(song, 404, "Song unavailable");
        if (kind === "report" && method === "POST") {
          run("UPDATE rooms SET reported=1 WHERE id=?", id);
          return send(songsPage([song], true, true), html);
        }
        check(method === "GET", 405);
        if (kind === "audio")
          return send(
            one("SELECT wav FROM mixes WHERE room=?", id).wav,
            "audio/wav",
          );
        if (kind === "listen") return send(songsPage([song], true), html);
        check(kind === "api/remix" && song.remix, 403, "Remixing is off");
        return send(
          one(
            "SELECT project FROM revisions WHERE room=? AND version=?",
            id,
            song.published,
          ).project,
          "application/json; charset=utf-8",
        );
      }
      const token = req.headers.authorization?.match(
        /^Bearer ([\w-]{32,128})$/,
      )?.[1];
      const host = token === hostKey;
      const lookup = () =>
        token && one("SELECT * FROM members WHERE hash=?", digest(token));
      check(
        host || lookup(),
        401,
        "Access denied. Check the key or invite link.",
      );
      const big = key === "POST /api/version" || key === "POST /api/create";
      const wave = key === "POST /api/publish";
      if (big || wave)
        check(
          key === "POST /api/create"
            ? host
            : lookup()?.role === "owner" ||
                (!wave && lookup()?.role === "editor"),
          403,
        );
      const raw =
        method === "POST"
          ? await read(req, wave ? 1200 * 176400 + 44 : big ? 64 * MiB : 8192)
          : null;
      const body = raw && !wave && raw.length ? parse(raw) : {};
      if (host) {
        if (key === "POST /api/create")
          return send(
            transaction(() => {
              const id = uid();
              run("INSERT INTO rooms(id) VALUES(?)", id);
              const result = member(id, body.name, "owner");
              addVersion(id, 1, body.name.trim(), body);
              return result;
            }),
          );
        if (key === "GET /api/admin")
          return send(
            all(
              "SELECT r.id,r.reported,r.blocked,r.published,v.title FROM rooms r JOIN revisions v ON v.room=r.id AND v.version=coalesce(r.published,r.head) WHERE r.published IS NOT NULL OR r.blocked ORDER BY reported DESC",
            ),
          );
        const mod =
          /^POST \/api\/(block|unblock|dismiss)\/([a-f0-9]{32})$/.exec(key);
        check(mod, 403);
        const [, action, id] = mod;
        transaction(() => {
          if (action === "block") unpublish(id);
          if (action !== "dismiss")
            run(
              "UPDATE rooms SET blocked=? WHERE id=?",
              Number(action === "block"),
              id,
            );
          run("UPDATE rooms SET reported=0 WHERE id=?", id);
        });
        return send({});
      }
      check(key !== "GET /api/admin", 403);
      // Recheck access and head after the upload. No async work between the check and write.
      const user = lookup();
      check(user, 401, "Link revoked");
      const { room: id, role, name } = user,
        owner = role === "owner";
      const room = one(
        "SELECT id,head,published,remix,blocked FROM rooms WHERE id=?",
        id,
      );
      const version = /^GET \/api\/version\/(\d{1,3})$/.exec(key);
      const del = /^DELETE \/api\/(invite|comments)\/([a-f0-9]{32})$/.exec(key);
      if (key === "GET /api/room")
        return send({
          ...room,
          role,
          name,
          member: user.id,
          versions: all(
            "SELECT version,author,created,summary,title FROM revisions WHERE room=? ORDER BY version DESC",
            id,
          ),
          comments: all(
            "SELECT * FROM comments WHERE room=? ORDER BY created DESC",
            id,
          ),
          invites: owner
            ? all(
                "SELECT id,name,role FROM members WHERE room=? AND role!='owner'",
                id,
              )
            : undefined,
        });
      if (version) {
        const row = one(
          "SELECT project FROM revisions WHERE room=? AND version=?",
          id,
          Number(version[1]),
        );
        check(row, 404);
        return send(row.project, "application/json; charset=utf-8");
      }
      if (key === "POST /api/version") {
        check(role !== "reviewer", 403);
        return send(
          transaction(() => {
            check(
              body.base === room.head,
              409,
              "A newer version exists. Save your local copy before opening the latest version.",
            );
            run("UPDATE rooms SET head=head+1 WHERE id=?", id);
            return addVersion(id, room.head + 1, name, body);
          }),
        );
      }
      if (key === "POST /api/comments") {
        check(
          Number.isInteger(body.version) &&
            body.version >= 1 &&
            body.version <= room.head &&
            Number.isFinite(body.position) &&
            body.position >= 0 &&
            body.position <= 100000,
        );
        check(
          one("SELECT count(*) n FROM comments WHERE room=?", id).n < 1000,
          409,
          "Comment limit reached",
        );
        run(
          "INSERT INTO comments VALUES(?,?,?,?,?,?,?,?)",
          uid(),
          id,
          user.id,
          name,
          body.version,
          body.position,
          field(body.text, 500),
          Date.now(),
        );
        return send({});
      }
      if (del?.[1] === "comments") {
        check(
          run(
            "DELETE FROM comments WHERE room=? AND id=? AND (member=? OR ?)",
            id,
            del[2],
            user.id,
            Number(owner),
          ).changes,
          403,
        );
        return send({});
      }
      check(owner, 403, "Owner access required");
      if (key === "POST /api/invite") {
        check(["reviewer", "editor"].includes(body.role));
        check(
          one("SELECT count(*) n FROM members WHERE room=?", id).n <= 50,
          409,
          "Invite limit reached",
        );
        return send(member(id, body.name, body.role));
      }
      if (del?.[1] === "invite") {
        run(
          "DELETE FROM members WHERE room=? AND id=? AND role!='owner'",
          id,
          del[2],
        );
        return send({});
      }
      if (key === "POST /api/publish") {
        check(!room.blocked, 403, "Publishing blocked by host");
        const v = Number(params.get("version"));
        check(
          v === room.head,
          409,
          "Open the latest version before publishing",
        );
        check(
          req.headers["content-type"] === "audio/wav" && validWave(raw),
          422,
          "Invalid WAV",
        );
        transaction(() => {
          run("INSERT OR REPLACE INTO mixes VALUES(?,?)", id, raw);
          run(
            "UPDATE rooms SET published=?,remix=? WHERE id=?",
            v,
            Number(params.get("remix") === "1"),
            id,
          );
        });
        return send({});
      }
      if (key === "DELETE /api/publish") {
        transaction(() => unpublish(id));
        return send({});
      }
      if (key === "DELETE /api/room") {
        run("DELETE FROM rooms WHERE id=?", id);
        return send({});
      }
      check(false, 404);
    } catch (error) {
      req.resume();
      send(
        { error: error.status ? error.message : "Could not complete request" },
        "application/json",
        error.status || 500,
      );
    }
  });
  server.on("close", () => db.close());
  return server;
}

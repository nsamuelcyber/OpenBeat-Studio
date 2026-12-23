import { readFile, mkdir, writeFile } from "node:fs/promises";
import { zipSync, strToU8 } from "fflate";

// Explicit allowlist. Never package a host database or runtime credentials.
const files = [
  "OpenBeat-Studio.html",
  "package.json",
  "LICENSE",
  "docs/SHARING.md",
  "docs/PRIVACY.md",
  "server/pages.mjs",
  "server/server.mjs",
  "server/start.mjs",
  "src/song.js",
  "src/mix.js",
  "src/effects.js",
  "src/automation.js",
  "src/timing.js",
];
const archive = {};
for (const name of files) archive[name] = new Uint8Array(await readFile(name));
archive["licenses.txt"] = new Uint8Array(await readFile("dist/licenses.txt"));
archive["Start OpenBeat Server.cmd"] = strToU8(
  '@echo off\r\ncd /d "%~dp0"\r\nnode server/start.mjs\r\npause\r\n',
);
archive["START HERE.txt"] = strToU8(
  "OpenBeat Studio sharing server\r\n\r\nExtract this entire ZIP first. Install Node.js 24, then run Start OpenBeat Server.cmd on Windows or node server/start.mjs from this folder. Read docs/SHARING.md for setup, privacy and backup instructions. Keep the host key secret.\r\n\r\nSource and updates: https://github.com/nsamuelcyber/OpenBeat-Studio\r\n",
);
await mkdir("test-results", { recursive: true });
const path = "test-results/OpenBeat-Share-Server.zip";
await writeFile(path, zipSync(archive, { level: 4 }));
console.log("Packaged " + path);

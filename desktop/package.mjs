import { build, Platform, Arch } from "electron-builder";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { artwork } from "./artwork.mjs";

assert.equal(process.platform, "win32", "Use Windows to build the installer");
const pkg = JSON.parse(await readFile("package.json", "utf8"));
const root = JSON.parse(await readFile("../package.json", "utf8"));
assert.equal(pkg.version, root.version, "Match the desktop and web versions");
await mkdir("staging", { recursive: true });
await artwork();
const editor = await readFile("../OpenBeat-Studio.html", "utf8");
assert.ok(
  editor.includes('id="scnet.int8.onnx"') &&
    editor.includes('id="inference.wasm"'),
);
const policy =
  "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' data: blob:; style-src 'self' 'unsafe-inline'; img-src data:; font-src data:; connect-src 'self' data: blob: https: http://127.0.0.1:* http://localhost:*; worker-src blob: data:; media-src blob: data:; base-uri 'none'; object-src 'none'";
await writeFile(
  "staging/studio.html",
  editor.replace(
    "<head>",
    '<head><meta name="openbeat-desktop" content="' +
      pkg.version +
      '"><meta http-equiv="Content-Security-Policy" content="' +
      policy +
      '">',
  ),
);
await copyFile("../dist/licenses.txt", "staging/Notices.txt");
// Moderate compression keeps installer builds practical on ordinary PCs.
process.env.ELECTRON_BUILDER_COMPRESSION_LEVEL ??= "3";
await build({
  targets: Platform.WINDOWS.createTarget(["nsis"], Arch.x64),
  publish: "never",
  config: {
    appId: "org.openbeatstudio.desktop",
    productName: pkg.productName,
    electronVersion: pkg.devDependencies.electron,
    directories: { output: "release", buildResources: "staging" },
    files: ["main.cjs", "staging/studio.html"],
    extraResources: [{ from: "staging/Notices.txt", to: "Notices.txt" }],
    asar: true,
    npmRebuild: false,
    win: {
      icon: resolve("staging/studio.ico"),
      target: "nsis",
      executableName: "OpenBeat Studio",
    },
    nsis: {
      oneClick: false,
      perMachine: false,
      include: resolve("installer.nsh"),
      allowToChangeInstallationDirectory: false,
      installerSidebar: resolve("staging/sidebar.bmp"),
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      shortcutName: pkg.productName,
      uninstallDisplayName: pkg.productName,
      artifactName: "OpenBeat-Studio-Setup.exe",
      differentialPackage: false,
      runAfterFinish: true,
    },
  },
});

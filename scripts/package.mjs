import { readFile, writeFile, readdir, rename } from "node:fs/promises";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const read = (file) => readFile(file, "utf8");
// The inline worker receives the binary through postMessage in both builds.
const wasm = (await readdir("dist/assets")).find(
  (n) => n.startsWith("ort-wasm-simd-threaded-") && n.endsWith(".wasm"),
);
if (wasm) await rename("dist/assets/" + wasm, "dist/inference.wasm");
const binaryFiles = ["scnet.int8.onnx", "inference.wasm"];
const model = await readFile("dist/scnet.int8.onnx");
assert.equal(
  createHash("sha256").update(model).digest("hex"),
  "98228931494151762a1c4ab1ec7899a894b1f81fd4a509921a9d2f9bacc50845",
);
const embedded = (
  await Promise.all(
    binaryFiles.map(
      async (name) =>
        '<script type="application/octet-stream" id="' +
        name +
        '">' +
        (await readFile("dist/" + name)).toString("base64") +
        "</script>",
    ),
  )
).join("");
const licenses = (
  await Promise.all(
    [
      "LICENSE",
      "node_modules/lucide/LICENSE",
      "node_modules/fflate/LICENSE",
      "node_modules/midi-file/LICENSE.md",
      "notices/SCNet.txt",
      "notices/audiojs.txt",
      "node_modules/@audio/neural-separate/NOTICE",
      "node_modules/fourier-transform/LICENSE",
      "notices/ONNX-Runtime.txt",
      "notices/ONNX-ThirdParty.txt",
      "node_modules/@fontsource-variable/inter/LICENSE",
    ].map(read),
  )
).join("\n\n");
await writeFile("dist/licenses.txt", licenses);
const assets = await readdir("dist/assets");
function pick(ext) {
  const files = assets.filter((a) => a.endsWith(ext));
  assert.equal(
    files.length,
    1,
    "Check portable bundle for additional " + ext + " files",
  );
  return files[0];
}
const data = async (file, mime) =>
  "data:" + mime + ";base64," + (await readFile(file)).toString("base64");
const html = await read("dist/index.html");
const js = await read("dist/assets/" + pick(".js"));
const font = await data("dist/assets/" + pick(".woff2"), "font/woff2");
const css = (await read("dist/assets/" + pick(".css"))).replace(
  /url\([^)]*\.woff2[^)]*\)/,
  "url(" + font + ")",
);
const icon = await data("public/icon.svg", "image/svg+xml");
const portable = html
  .replace(/<link rel="manifest".*?>/, "")
  .replace("./icon.svg", icon)
  .replace(/<script type="module".*?<\/script>/, "")
  .replace(/<link rel="stylesheet".*?>/, () => "<style>" + css + "</style>")
  .replace(
    "</body>",
    () =>
      embedded +
      '<script type="module">' +
      js.replaceAll("</script", "<\\/script") +
      "</script>\n<pre hidden>\n" +
      licenses.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "\n</pre>\n</body>",
  );
assert(!portable.includes("./assets/"));
await writeFile("OpenBeat-Studio.html", portable);
const cacheName =
  "openbeat-" +
  createHash("sha256")
    .update(portable)
    .update(await read("public/manifest.webmanifest"))
    .digest("hex")
    .slice(0, 16);
const files = [
  "./",
  "./index.html",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./licenses.txt",
  "./manifest.webmanifest",
  ...binaryFiles.map((name) => "./" + name),
  ...assets.map((a) => "./assets/" + a),
];
const worker = await read("scripts/worker.js");
await writeFile(
  "dist/sw.js",
  "const version=" +
    JSON.stringify(cacheName) +
    ", files=" +
    JSON.stringify(files) +
    ";\n" +
    worker,
);
await writeFile("dist/.nojekyll", "");
console.log("Packaged the offline app in dist and OpenBeat-Studio.html");

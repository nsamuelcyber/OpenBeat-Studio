// Optional developer test data only. See docs/AUDIO-TESTS.md for attribution.
import { mkdir, writeFile, access } from "node:fs/promises";
const base =
  "https://raw.githubusercontent.com/usein-abilev/web-audio-fx/116b4e323734d129aab1c3c4c2a72ccf877c32af/static/";
const rooms = [
  ["church", "1st-baptist-nashville/1st_baptist_nashville_balcony"],
  ["york", "central-hall-university-york/ir_centre_stalls"],
  ["reactor", "r1-nuclear-reactor-hall/mono/r1_omni_48k"],
];
const files = [
  ...rooms.map(([id, path]) => [id, "impulse-responses/" + path]),
  ...[
    "Hi-Hat-01",
    "Kick-01",
    "Snare-01",
    "808-01",
    "Spanish Guitars-5",
    "Flute Ambience 2 100BPM",
    "Orchestral Loop 01",
  ].map((id) => [id, "samples/signature-sounds/" + id]),
];
await mkdir(".local/quality", { recursive: true });
for (const [id, path] of files) {
  const filename = ".local/quality/" + id + ".wav";
  if (
    await access(filename).then(
      () => true,
      () => false,
    )
  )
    continue;
  const res = await fetch(base + path + ".wav", {
    signal: AbortSignal.timeout(90000),
  });
  if (!res.ok) throw Error(id + " " + res.status);
  const data = Buffer.from(await res.arrayBuffer());
  if (data.subarray(8, 12).toString() !== "WAVE")
    throw Error("Invalid WAV: " + id);
  await writeFile(filename, data);
  console.log(id, data.length);
}

import { Zip, ZipPassThrough } from "fflate";
import { render } from "./audio";
import { clock } from "./timing";
import { end } from "./song";
export async function stems(p, notice) {
  const chunks = [],
    tracks = p.tracks.filter((t) => t.clips.some((c) => !c.muted));
  if (!tracks.length) throw Error("Add a clip before exporting stems");
  const seconds = clock(p).seconds(end(p));
  if (seconds * tracks.length * 176400 > 1.5e9)
    throw Error(
      "Large project. Use Track options to export one track at a time.",
    );
  const zip = new Zip((error, data) => {
    if (error) throw error;
    chunks.push(data);
  });
  for (const [i, t] of tracks.entries()) {
    notice("Rendering track " + (i + 1) + " of " + tracks.length + "…", 120000);
    const name =
      String(i + 1).padStart(2, "0") +
      " - " +
      t.name.replace(/[^a-zA-Z0-9 _-]/g, "_") +
      ".wav";
    const entry = new ZipPassThrough(name);
    const data = await renderTrack(p, t);
    zip.add(entry);
    entry.push(new Uint8Array(await data.arrayBuffer()), true);
  }
  zip.end();
  return new Blob(chunks, { type: "application/zip" });
}
export function renderTrack(p, t) {
  return render(
    {
      ...p,
      master: 1,
      mastering: undefined,
      tracks: [{ ...t, mute: false, solo: false }],
    },
    end(p),
  );
}

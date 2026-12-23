import { PNG } from "pngjs";
import { writeFile, readFile } from "node:fs/promises";
import assert from "node:assert/strict";

// Build the Windows icon and setup artwork from the studio's existing mark.
export async function artwork() {
  const source = PNG.sync.read(await readFile("../public/icon-512.png"));
  assert.equal(source.width, 512);
  function tile(size) {
    const out = new PNG({ width: size, height: size });
    const scale = 512 / size;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const corner = Math.hypot(
          Math.max(0, Math.abs((x + 0.5) / size - 0.5) - 0.28),
          Math.max(0, Math.abs((y + 0.5) / size - 0.5) - 0.28),
        );
        const dest = 4 * (y * size + x);
        for (let c = 0; c < 3; c++) {
          let v = 0;
          for (let j = 0; j < scale; j++)
            for (let i = 0; i < scale; i++)
              v += source.data[((y * scale + j) * 512 + x * scale + i) * 4 + c];
          out.data[dest + c] = Math.round(v / scale ** 2);
        }
        out.data[dest + 3] = Math.round(
          255 * Math.min(1, Math.max(0, (0.22 - corner) * size + 0.5)),
        );
      }
    return out;
  }
  const sizes = [16, 32, 64, 128, 256];
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  const icons = sizes.map((size, i) => {
    const png = PNG.sync.write(tile(size));
    const pos = 6 + i * 16;
    header[pos] = header[pos + 1] = size % 256;
    header.writeUInt16LE(1, pos + 4);
    header.writeUInt16LE(32, pos + 6);
    header.writeUInt32LE(png.length, pos + 8);
    header.writeUInt32LE(offset, pos + 12);
    offset += png.length;
    return png;
  });
  await writeFile("staging/studio.ico", Buffer.concat([header, ...icons]));
  const w = 164,
    h = 314,
    mark = tile(64),
    bmp = Buffer.alloc(54 + w * h * 3);
  bmp.write("BM");
  bmp.writeUInt32LE(bmp.length, 2);
  bmp.writeUInt32LE(54, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeUInt32LE(w, 18);
  bmp.writeUInt32LE(h, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const glow = Math.exp(-((x - 82) ** 2 + (y - 90) ** 2) / 5600);
      let rgb = [20 + 26 * glow, 22 + 35 * glow, 27 + 18 * glow];
      const i = 4 * ((y - 58) * 64 + (x - 50));
      if (x >= 50 && x < 114 && y >= 58 && y < 122 && mark.data[i + 3] > 127)
        rgb = mark.data.subarray(i, i + 3);
      for (let j = 0; j < 20; j++) {
        const v =
          226 +
          j * 4 +
          Math.sin(x * 0.039 + j * 0.15) * 19 +
          Math.cos(x * 0.02 - j * 0.08) * 15;
        if (Math.abs(y - v) < 0.65)
          rgb = [188 - j * 6, 249 - j * 5, 117 + j * 3];
      }
      const dest = 54 + 3 * ((h - y - 1) * w + x);
      for (let c = 0; c < 3; c++) bmp[dest + c] = Math.round(rgb[2 - c]);
    }
  await writeFile("staging/sidebar.bmp", bmp);
}

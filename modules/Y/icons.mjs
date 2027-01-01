import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";

function chunk(name, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length);
  out.write(name, 4, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
  return out;
}

// Quadratic arcs in public/brand/openspring-icon.svg, in its original viewBox.
function leaf() {
  const points = [[-70, 62]];
  for (const [cx, cy, x, y] of [
    [-93, -72, 72, -72],
    [83, 76, -70, 62],
  ]) {
    const [ax, ay] = points.at(-1);
    for (let i = 1; i <= 64; i++) {
      const t = i / 64,
        s = 1 - t;
      points.push([
        s * s * ax + 2 * s * t * cx + t * t * x,
        s * s * ay + 2 * s * t * cy + t * t * y,
      ]);
    }
  }
  return points;
}

function render(size) {
  const shape = leaf();
  const width = 4 * size;
  const pixels = Buffer.alloc((width + 1) * size);
  const unit = 240 / width;
  // Four samples along each axis. A zero byte starts every unfiltered PNG row.
  for (let row = 0; row < size; row++) {
    const background = new Uint8Array(size);
    const white = new Uint8Array(size);
    for (let k = 0; k < 4; k++) {
      const y = (row * 4 + k + 0.5) * unit - 120;
      const dy = Math.max(0, Math.abs(y) - 60);
      const edge = 60 + Math.sqrt(3600 - dy * dy);
      const hits = [];
      for (let j = 1; j < shape.length; j++) {
        const [x1, y1] = shape[j - 1],
          [x2, y2] = shape[j];
        if (y1 > y !== y2 > y)
          hits.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
      hits.sort((a, b) => a - b);
      for (let col = 0; col < width; col++) {
        const x = (col + 0.5) * unit - 120;
        if (Math.abs(x) <= edge) background[col >> 2]++;
        if (x >= hits[0] && x < hits[1]) white[col >> 2]++;
      }
    }
    for (let col = 0; col < size; col++) {
      const i = row * (width + 1) + 1 + col * 4;
      if (!background[col]) continue;
      const mix = white[col] / background[col];
      pixels[i] = Math.round(255 * mix);
      pixels[i + 1] = Math.round(174 + 81 * mix);
      pixels[i + 2] = Math.round(104 + 151 * mix);
      pixels[i + 3] = Math.round((255 * background[col]) / 16);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size);
  header.writeUInt32BE(size, 4);
  header.set([8, 6], 8);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export async function writeIcons(dir) {
  const icons = [];
  for (const size of [192, 512]) {
    const src = "./openspring-" + size + ".png";
    await writeFile(join(dir, src), render(size));
    icons.push({ src, sizes: size + "x" + size, type: "image/png" });
  }
  return icons;
}

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const name = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([len, name, data, crc]);
}

function distToSeg(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const denom = abx * abx + aby * aby || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / denom));
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

function paint(x, y, size) {
  const nx = ((x + 0.5) / size) * 2 - 1;
  const ny = ((y + 0.5) / size) * 2 - 1;
  const radius = Math.hypot(nx, ny);
  let red = 18;
  let green = 18;
  let blue = 18;
  if (radius < 0.72) {
    red = 32;
    green = 12;
    blue = 20;
  }
  if (radius > 0.5 && radius < 0.66) {
    red = 250;
    green = 30;
    blue = 78;
  }
  const left = distToSeg(nx, ny, -0.28, -0.26, 0, 0.32);
  const right = distToSeg(nx, ny, 0.28, -0.26, 0, 0.32);
  if (left < 0.085 || right < 0.085) {
    red = 255;
    green = 255;
    blue = 255;
  }
  return [red, green, blue, 255];
}

function png(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++) {
    const row = y * (1 + size * 4);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const [red, green, blue, alpha] = paint(x, y, size);
      const index = row + 1 + x * 4;
      raw[index] = red;
      raw[index + 1] = green;
      raw[index + 2] = blue;
      raw[index + 3] = alpha;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(path.join(root, 'icons'), { recursive: true });
writeFileSync(path.join(root, 'favicon.png'), png(32));
writeFileSync(path.join(root, 'apple-touch-icon.png'), png(180));
writeFileSync(path.join(root, 'icons/icon-192.png'), png(192));
writeFileSync(path.join(root, 'icons/icon-512.png'), png(512));

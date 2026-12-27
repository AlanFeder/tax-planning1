import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import path from 'node:path';

const OUT_DIR = path.resolve('build');
mkdirSync(OUT_DIR, { recursive: true });

// Precompute CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function signedDistRoundRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function blendPixel(rgba, idx, r, g, b, a) {
  const sa = a / 255;
  const da = rgba[idx + 3] / 255;
  const oa = sa + da * (1 - sa);
  if (oa <= 0) return;
  rgba[idx] = Math.round((r * sa + rgba[idx] * da * (1 - sa)) / oa);
  rgba[idx + 1] = Math.round((g * sa + rgba[idx + 1] * da * (1 - sa)) / oa);
  rgba[idx + 2] = Math.round((b * sa + rgba[idx + 2] * da * (1 - sa)) / oa);
  rgba[idx + 3] = Math.round(oa * 255);
}

function renderIconPng(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = size;

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const u = (x + 0.5) / s;
      const v = (y + 0.5) / s;
      const idx = (y * s + x) * 4;

      // Outer rounded squircle badge in deep forest green (#1B4D3E -> #143A2F subtle vertical gradient)
      const badgeDist = signedDistRoundRect(u, v, 0.5, 0.5, 0.44, 0.44, 0.16);
      const aa = Math.max(0, Math.min(1, 0.5 - badgeDist * s));
      if (aa > 0) {
        const bgR = Math.round(27 - v * 7);
        const bgG = Math.round(77 - v * 16);
        const bgB = Math.round(62 - v * 13);
        blendPixel(rgba, idx, bgR, bgG, bgB, Math.round(aa * 255));
      }

      // Inner warm alabaster border accent line
      const innerEdge = Math.abs(signedDistRoundRect(u, v, 0.5, 0.5, 0.375, 0.375, 0.11));
      const strokeHalf = Math.max(0.008, 1.0 / s);
      const ringAlpha = Math.max(0, Math.min(1, 1 - (innerEdge - strokeHalf) * s));
      if (ringAlpha > 0 && aa > 0) {
        blendPixel(rgba, idx, 224, 215, 198, Math.round(ringAlpha * 115));
      }

      // Stylized warm-paper ledger page inside
      const pageDist = signedDistRoundRect(u, v, 0.5, 0.51, 0.22, 0.255, 0.035);
      const pageAa = Math.max(0, Math.min(1, 0.5 - pageDist * s));
      if (pageAa > 0) {
        blendPixel(rgba, idx, 248, 247, 244, Math.round(pageAa * 255));
      }

      // Gold/amber top ledger header bar
      const hdrDist = signedDistRoundRect(u, v, 0.5, 0.335, 0.155, 0.032, 0.015);
      const hdrAa = Math.max(0, Math.min(1, 0.5 - hdrDist * s));
      if (hdrAa > 0 && pageAa > 0) {
        blendPixel(rgba, idx, 180, 118, 42, Math.round(hdrAa * 255));
      }

      // Ledger horizontal rows (representing quarterly lines + two buckets)
      const rowCenters = [0.435, 0.515, 0.595, 0.675];
      for (let i = 0; i < rowCenters.length; i++) {
        const ry = rowCenters[i];
        // Left label segment
        const lDist = signedDistRoundRect(u, v, 0.43, ry, 0.085, 0.016, 0.008);
        const lAa = Math.max(0, Math.min(1, 0.5 - lDist * s));
        if (lAa > 0 && pageAa > 0) {
          blendPixel(rgba, idx, 27, 77, 62, Math.round(lAa * (i === 3 ? 235 : 155)));
        }
        // Right amount column dot/bar
        const rDist = signedDistRoundRect(u, v, 0.605, ry, 0.048, 0.016, 0.008);
        const rAa = Math.max(0, Math.min(1, 0.5 - rDist * s));
        if (rAa > 0 && pageAa > 0) {
          const isTotal = i === 3;
          blendPixel(
            rgba,
            idx,
            isTotal ? 27 : 112,
            isTotal ? 77 : 126,
            isTotal ? 62 : 120,
            Math.round(rAa * (isTotal ? 255 : 185))
          );
        }
      }
    }
  }

  // Raw PNG scanlines with filter byte 0
  const stride = s * 4;
  const raw = Buffer.alloc((stride + 1) * s);
  for (let y = 0; y < s; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(s, 0);
  ihdr.writeUInt32BE(s, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function buildIcoFromPngs(entries) {
  // ICONDIR header (6 bytes) + ICONDIRENTRY (16 bytes each)
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = icon
  header.writeUInt16LE(entries.length, 4);

  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + dir.length;

  entries.forEach(({ size, png }, i) => {
    const base = i * 16;
    dir[base] = size >= 256 ? 0 : size;
    dir[base + 1] = size >= 256 ? 0 : size;
    dir[base + 2] = 0;
    dir[base + 3] = 0;
    dir.writeUInt16LE(1, base + 4); // planes
    dir.writeUInt16LE(32, base + 6); // bpp
    dir.writeUInt32LE(png.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    offset += png.length;
  });

  return Buffer.concat([header, dir, ...entries.map((e) => e.png)]);
}

const icon512 = renderIconPng(512);
writeFileSync(path.join(OUT_DIR, 'icon.png'), icon512);

const icoSizes = [16, 32, 48, 256];
const icoEntries = icoSizes.map((size) => ({ size, png: renderIconPng(size) }));
const icoBuffer = buildIcoFromPngs(icoEntries);
writeFileSync(path.join(OUT_DIR, 'icon.ico'), icoBuffer);

console.log(`Generated build/icon.png (${icon512.length} bytes) and build/icon.ico (${icoBuffer.length} bytes)`);

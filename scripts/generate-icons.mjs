import { mkdirSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { deflateSync } from 'zlib';

// Pure-Node PNG encoder with anti-aliased WebLens lens icon
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0; // filter: None
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function blendPixel(dst, idx, r, g, b, a) {
  const sa = clamp(a);
  if (sa <= 0) return;
  const da = dst[idx + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  dst[idx] = Math.round((r * sa + dst[idx] * da * (1 - sa)) / outA);
  dst[idx + 1] = Math.round((g * sa + dst[idx + 1] * da * (1 - sa)) / outA);
  dst[idx + 2] = Math.round((b * sa + dst[idx + 2] * da * (1 - sa)) / outA);
  dst[idx + 3] = Math.round(outA * 255);
}

function signedDistRoundedBox(x, y, halfW, halfH, radius) {
  const dx = Math.abs(x) - (halfW - radius);
  const dy = Math.abs(y) - (halfH - radius);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius;
}

function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const half = size * 0.46;
  const corner = size * 0.24;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = x - cx;
      const ny = y - cy;
      const t = clamp((x + y) / (size * 2));

      // Rounded square background with rich indigo-to-violet gradient
      const boxDist = signedDistRoundedBox(nx, ny, half, half, corner);
      const boxAlpha = clamp(0.5 - boxDist);
      if (boxAlpha > 0) {
        const bgR = lerp(79, 124, t);  // #4f46e5 -> #7c3aed
        const bgG = lerp(70, 58, t);
        const bgB = lerp(229, 237, t);
        blendPixel(buf, idx, bgR, bgG, bgB, boxAlpha);

        // Subtle top-left gloss highlight
        const gloss = clamp(1 - Math.hypot(nx + size * 0.22, ny + size * 0.28) / (size * 0.65));
        blendPixel(buf, idx, 165, 180, 252, gloss * 0.22 * boxAlpha);
      }

      // Outer white/cyan lens ring
      const dist = Math.hypot(nx, ny);
      const outerR = size * 0.285;
      const ringThickness = Math.max(1.2, size * 0.068);
      const ringDist = Math.abs(dist - outerR) - ringThickness / 2;
      const ringAlpha = clamp(0.5 - ringDist);
      if (ringAlpha > 0) {
        const rCol = lerp(255, 224, t);
        const gCol = lerp(255, 242, t);
        const bCol = 255;
        blendPixel(buf, idx, rCol, gCol, bCol, ringAlpha * 0.96);
      }

      // Inner dark glass core
      const innerR = outerR - ringThickness * 0.72;
      const innerAlpha = clamp(0.5 - (dist - innerR));
      if (innerAlpha > 0) {
        blendPixel(buf, idx, 15, 23, 42, innerAlpha * 0.52);
      }

      // Glowing cyan/emerald pupil dot
      const pupilR = size * 0.105;
      const pupilAlpha = clamp(0.5 - (dist - pupilR));
      if (pupilAlpha > 0) {
        const pR = lerp(56, 52, t);
        const pG = lerp(189, 211, t);
        const pB = lerp(248, 153, t);
        blendPixel(buf, idx, pR, pG, pB, pupilAlpha);
      }

      // Specular glint inside lens
      const glintDist = Math.hypot(nx + size * 0.085, ny + size * 0.085);
      const glintR = Math.max(0.8, size * 0.042);
      const glintAlpha = clamp(0.5 - (glintDist - glintR));
      if (glintAlpha > 0) {
        blendPixel(buf, idx, 255, 255, 255, glintAlpha * 0.9);
      }

      // Crosshair tick marks on N, S, E, W of lens
      const tickWidth = Math.max(0.7, size * 0.032);
      const tickInner = outerR + ringThickness * 0.35;
      const tickOuter = outerR + size * 0.115;
      if (
        (Math.abs(nx) <= tickWidth && Math.abs(ny) >= tickInner && Math.abs(ny) <= tickOuter) ||
        (Math.abs(ny) <= tickWidth && Math.abs(nx) >= tickInner && Math.abs(nx) <= tickOuter)
      ) {
        blendPixel(buf, idx, 224, 231, 255, 0.85 * boxAlpha);
      }
    }
  }

  return encodePNG(size, size, buf);
}

const outDirs = [resolve('dist/icons'), resolve('public/icons')];
for (const dir of outDirs) {
  mkdirSync(dir, { recursive: true });
}

for (const size of [16, 32, 48, 128]) {
  const png = renderIcon(size);
  for (const dir of outDirs) {
    writeFileSync(resolve(dir, `icon${size}.png`), png);
  }
}

console.log('Generated WebLens icons (16, 32, 48, 128) in dist/icons and public/icons');

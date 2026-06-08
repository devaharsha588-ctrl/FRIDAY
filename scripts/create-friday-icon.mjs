import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "build");
const outputPath = path.join(outputDir, "icon.ico");
const sizes = [256, 128, 64, 48, 32, 16];

function clamp(value, min = 0, max = 255) {
  return Math.max(min, Math.min(max, value));
}

function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);

  return t * t * (3 - 2 * t);
}

function roundedRectAlpha(x, y, size) {
  const radius = size * 0.2;
  const inset = size * 0.055;
  const left = inset;
  const right = size - inset;
  const top = inset;
  const bottom = size - inset;
  const nearestX = clamp(x, left + radius, right - radius);
  const nearestY = clamp(y, top + radius, bottom - radius);
  const distance = Math.hypot(x - nearestX, y - nearestY);

  return clamp(1 - smoothstep(radius - 1.5, radius + 1.5, distance), 0, 1);
}

function ringIntensity(distance, radius, thickness) {
  return 1 - smoothstep(thickness * 0.45, thickness, Math.abs(distance - radius));
}

function inRect(x, y, left, top, width, height) {
  return x >= left && x <= left + width && y >= top && y <= top + height;
}

function pixelFor(size, x, y) {
  const alpha = roundedRectAlpha(x, y, size);

  if (alpha <= 0) {
    return [0, 0, 0, 0];
  }

  const cx = size / 2;
  const cy = size / 2;
  const dx = x - cx;
  const dy = y - cy;
  const distance = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const normalizedDistance = distance / (size / 2);
  const bg = 7 + 12 * (1 - normalizedDistance);
  const violetCore = 1 - smoothstep(0.08, 0.38, normalizedDistance);
  const outerRing = ringIntensity(distance, size * 0.35, Math.max(1.4, size * 0.018));
  const midRing = ringIntensity(distance, size * 0.25, Math.max(1.1, size * 0.014));
  const scanArc = Math.sin(angle * 5 + normalizedDistance * 7) > 0.28 ? outerRing : 0;
  const core = 1 - smoothstep(size * 0.07, size * 0.19, distance);
  const flare = Math.max(0, Math.cos(angle * 3)) * ringIntensity(distance, size * 0.44, Math.max(1, size * 0.012));
  const fLeft = size * 0.34;
  const fTop = size * 0.29;
  const fStroke = Math.max(2, size * 0.08);
  const fBar = size * 0.27;
  const fMid = size * 0.18;
  const glyph =
    inRect(x, y, fLeft, fTop, fStroke, size * 0.42) ||
    inRect(x, y, fLeft, fTop, fBar, fStroke) ||
    inRect(x, y, fLeft, fTop + size * 0.18, fMid, fStroke * 0.78);

  let r = bg + 44 * violetCore + 120 * core + 70 * outerRing + 20 * flare;
  let g = bg + 18 * violetCore + 44 * core + 30 * scanArc + 150 * midRing + 22 * flare;
  let b = bg + 82 * violetCore + 160 * core + 180 * outerRing + 185 * midRing + 38 * flare;

  if (glyph) {
    r = 238;
    g = 232;
    b = 255;
  }

  const border = 1 - smoothstep(size * 0.42, size * 0.49, distance);
  const finalAlpha = alpha * (0.82 + 0.18 * border);

  return [clamp(r), clamp(g), clamp(b), clamp(finalAlpha * 255)];
}

function createDib(size) {
  const headerSize = 40;
  const xorStride = size * 4;
  const andStride = Math.ceil(size / 32) * 4;
  const pixelBytes = xorStride * size;
  const maskBytes = andStride * size;
  const buffer = Buffer.alloc(headerSize + pixelBytes + maskBytes);

  buffer.writeUInt32LE(headerSize, 0);
  buffer.writeInt32LE(size, 4);
  buffer.writeInt32LE(size * 2, 8);
  buffer.writeUInt16LE(1, 12);
  buffer.writeUInt16LE(32, 14);
  buffer.writeUInt32LE(0, 16);
  buffer.writeUInt32LE(pixelBytes, 20);
  buffer.writeInt32LE(0, 24);
  buffer.writeInt32LE(0, 28);
  buffer.writeUInt32LE(0, 32);
  buffer.writeUInt32LE(0, 36);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = pixelFor(size, x + 0.5, y + 0.5);
      const targetY = size - 1 - y;
      const offset = headerSize + targetY * xorStride + x * 4;

      buffer[offset] = b;
      buffer[offset + 1] = g;
      buffer[offset + 2] = r;
      buffer[offset + 3] = a;
    }
  }

  return buffer;
}

function createIco() {
  const images = sizes.map((size) => ({
    data: createDib(size),
    size,
  }));
  const header = Buffer.alloc(6);
  const directory = Buffer.alloc(images.length * 16);
  let offset = header.length + directory.length;

  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  images.forEach((image, index) => {
    const entry = index * 16;
    directory[entry] = image.size === 256 ? 0 : image.size;
    directory[entry + 1] = image.size === 256 ? 0 : image.size;
    directory[entry + 2] = 0;
    directory[entry + 3] = 0;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(image.data.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += image.data.length;
  });

  return Buffer.concat([header, directory, ...images.map((image) => image.data)]);
}

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(outputPath, createIco());
console.log(`Generated ${path.relative(root, outputPath)}`);

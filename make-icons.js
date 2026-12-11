/* Genera le icone PNG dell'app senza dipendenze: disegno procedurale + encoder PNG (zlib).
   Uso: node make-icons.js   */
const zlib = require('zlib');
const fs   = require('fs');
const path = require('path');

/* ---------- encoder PNG ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = buf => { let c = 0xFFFFFFFF; for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/* ---------- geometriche ---------- */
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - (hw - r), dy = Math.abs(py - cy) - (hh - r);
  const ax = Math.max(dx, 0), ay = Math.max(dy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(dx, dy), 0) - r;
}
function sdSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay;
  const t = clamp01((wx * vx + wy * vy) / (vx * vx + vy * vy || 1));
  return Math.hypot(wx - vx * t, wy - vy * t);
}

/* ---------- disegno ---------- */
const C = {
  a: [124, 92, 255],    // viola accent
  b: [79, 139, 255],    // blu
  mint: [0, 212, 166],
  gold: [255, 196, 77],
  white: [255, 255, 255]
};
function render(S) {
  const buf = Buffer.alloc(S * S * 4);
  const SS = 2, inv = 1 / (SS * SS);       // supersampling 2x2
  const baseline = 0.735 * S;
  const barW = 0.105 * S, gap = 0.055 * S;
  const groupW = barW * 3 + gap * 2, x0 = (S - groupW) / 2;
  const heights = [0.13, 0.215, 0.30];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const px = x + (sx + 0.5) / SS, py = y + (sy + 0.5) / SS;
        // sfondo: gradiente diagonale
        const t = clamp01((px + py) / (2 * S));
        let cr = lerp(C.a[0], C.b[0], t), cg = lerp(C.a[1], C.b[1], t), cb = lerp(C.a[2], C.b[2], t);
        // vignettatura leggera
        const vg = 1 - 0.16 * Math.hypot(px / S - 0.5, py / S - 0.5) * 2;
        cr *= vg; cg *= vg; cb *= vg;
        // barre del portafoglio
        for (let i = 0; i < 3; i++) {
          const cx = x0 + barW / 2 + i * (barW + gap);
          const hh = heights[i] * S / 2, cy = baseline - hh;
          const d = sdRoundRect(px, py, cx, cy, barW / 2, hh, barW * 0.36);
          const cov = clamp01(0.5 - d);
          const col = i === 2 ? C.gold : C.mint;
          cr = lerp(cr, col[0], cov); cg = lerp(cg, col[1], cov); cb = lerp(cb, col[2], cov);
        }
        // freccia verso l'alto
        const ax = 0.5 * S, tipY = 0.235 * S, wing = 0.085 * S, dropY = 0.325 * S, sw = 0.031 * S;
        const d1 = sdSegment(px, py, ax - wing, dropY, ax, tipY);
        const d2 = sdSegment(px, py, ax, tipY, ax + wing, dropY);
        const d3 = sdSegment(px, py, ax, tipY, ax, baseline - 0.325 * S);
        const cov = clamp01(0.5 - Math.min(d1, d2, d3) / sw);
        cr = lerp(cr, 255, cov * 0.94); cg = lerp(cg, 255, cov * 0.94); cb = lerp(cb, 255, cov * 0.94);
        r += cr; g += cg; b += cb; a += 255;
      }
      const o = (y * S + x) * 4;
      buf[o] = Math.round(r * inv); buf[o + 1] = Math.round(g * inv); buf[o + 2] = Math.round(b * inv); buf[o + 3] = Math.round(a * inv);
    }
  }
  return buf;
}

const out = process.argv[2] || __dirname;
const targets = [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180], ['icon-maskable-512.png', 512]];
for (const [name, size] of targets) {
  const file = path.join(out, name);
  fs.writeFileSync(file, png(size, size, render(size)));
  console.log(`${name.padEnd(24)} ${size}x${size}  ${(fs.statSync(file).size / 1024).toFixed(1)} KB`);
}

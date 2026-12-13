// Chạy: npm run icons ➔ vẽ lại icon app (public/icons/*.png) không cần phần mềm đồ hoạ.
// Hình: nền xanh + tia sét vàng (mẹo nhanh như chớp). Sửa màu / toạ độ ở đây rồi chạy lại.
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { root } from './lib.mjs'

const BG = [37, 99, 235]      // #2563eb
const BOLT = [251, 191, 36]   // #fbbf24
// Tia sét trong khung 0..1 (nằm gọn vùng an toàn 80% giữa cho icon maskable).
const bolt = [[0.56, 0.18], [0.30, 0.55], [0.47, 0.55], [0.41, 0.82], [0.70, 0.43], [0.53, 0.43], [0.62, 0.18]]

const inPoly = (x, y, poly) => {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
const inRounded = (x, y, r) => {
  const cx = Math.min(Math.max(x, r), 1 - r), cy = Math.min(Math.max(y, r), 1 - r)
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
}

function render(size, { rounded }) {
  const S = 4 // khử răng cưa 4x4
  const px = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const u = (x + (sx + 0.5) / S) / size, v = (y + (sy + 0.5) / S) / size
      if (rounded && !inRounded(u, v, 0.22)) continue
      const c = inPoly(u, v, bolt) ? BOLT : BG
      r += c[0]; g += c[1]; b += c[2]; a += 255
    }
    const n = S * S, i = (y * size + x) * 4, k = a ? n * 255 / a : 0
    px[i] = (r / n) * k; px[i + 1] = (g / n) * k; px[i + 2] = (b / n) * k; px[i + 3] = a / n
  }
  return png(size, px)
}

function png(size, rgba) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  const crc = (buf) => { let c = 0xffffffff; for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td))
    return Buffer.concat([len, td, c])
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4) }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

const out = join(root, 'public/icons')
mkdirSync(out, { recursive: true })
const files = [
  ['icon-192.png', 192, { rounded: true }],
  ['icon-512.png', 512, { rounded: true }],
  ['icon-maskable-512.png', 512, { rounded: false }],
  ['apple-touch-icon.png', 180, { rounded: false }], // iOS tự bo góc
  ['favicon-32.png', 32, { rounded: true }],
]
for (const [name, size, opt] of files) writeFileSync(join(out, name), render(size, opt))
console.log('✓ Đã vẽ ' + files.map((f) => f[0]).join(', '))

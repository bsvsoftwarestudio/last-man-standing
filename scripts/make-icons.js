// Draws the app icons and writes them as PNGs, using nothing but Node. Run: npm run icons
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
// Distance functions on a 100x100 design; negative is inside.
const box = (x, y, w, h, r) => (px, py) => {
  const dx = Math.abs(px - x - w / 2) - w / 2 + r
  const dy = Math.abs(py - y - h / 2) - h / 2 + r
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r
}
const line = (x0, y0, x1, y1, width) => (px, py) => {
  const [dx, dy] = [x1 - x0, y1 - y0]
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - x0 - t * dx, py - y0 - t * dy) - width / 2
}

const SHAPES = [
  [box(14, 78, 72, 5, 1), '#8fa3c4'],
  [box(14, 82, 72, 8, 1), '#3d4c70'],
  [line(46, 58, 38, 75, 8), '#3d4429'],
  [line(48, 58, 57, 75, 8), '#59633d'],
  [box(27, 40, 12, 19, 3), '#3d4429'],
  [box(37, 38, 22, 24, 5), '#6d784b'],
  [box(40, 41, 18, 16, 3), '#343a26'],
  [box(40, 23, 18, 15, 5), '#d9a57c'],
  [box(35, 12, 25, 17, 8), '#ff5d5d'],
  [box(35, 21, 9, 11, 2), '#ff5d5d'],
  [box(40, 24, 24, 4, 2), '#c94444'],
  [box(53, 29, 3, 3, 1), '#17181c'],
  [box(66, 41, 17, 6, 1), '#dfe7f5'],
  [box(66, 44, 5, 9, 1), '#dfe7f5'],
  [line(48, 44, 67, 47, 7), '#7d8957'],
]

function render(size, { corner, zoom }) {
  const rows = Buffer.alloc(size * (size * 4 + 1))
  const scale = 100 / size
  const edge = box(0, 0, 100, 100, corner)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) * scale
      const y = (j + 0.5) * scale
      const cover = (d) => Math.max(0, Math.min(1, 0.5 - d / scale))
      const [a, b] = [hex('#33508a'), hex('#0e1424')]
      let color = a.map((v, k) => v + (b[k] - v) * (y / 100))
      const [px, py] = [(x - 50) / zoom + 50, (y - 50) / zoom + 50]
      for (const [shape, fill] of SHAPES) {
        const c = cover(shape(px, py) * zoom)
        if (c) color = color.map((v, k) => v + (hex(fill)[k] - v) * c)
      }
      const at = j * (size * 4 + 1) + 1 + i * 4
      rows.set([...color.map(Math.round), Math.round(cover(edge(x, y)) * 255)], at)
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length, 0)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ])
}

const save = (name, png) => writeFileSync(new URL(`../public/icons/${name}`, import.meta.url), png)
save('icon-192.png', render(192, { corner: 20, zoom: 1 }))
save('icon-512.png', render(512, { corner: 20, zoom: 1 }))
save('icon-maskable-512.png', render(512, { corner: 0, zoom: 0.78 }))

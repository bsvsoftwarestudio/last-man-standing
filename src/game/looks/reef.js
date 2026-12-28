// A temple at the bottom of the sea: carved stone, coral, and lifts carried by bubbles.
import { CONFIG } from '../../config.js'
import {
  across, BACK, beam, corners, darken, disc, fill, front, FRONT, glow, gradient, grain, inside, lip, polygon, rect, scatter, shade, stroke, topSurface,
} from '../draw.js'

const { width: W, height: H } = CONFIG.world

const CORALS = ['#e8705f', '#f0a04b', '#d25c93', '#9a6fd0', '#f2cf63']
const STONE = { light: '#d9d3b4', mid: '#a39f85', dark: '#575e58' }

function oval(ctx, color, x, y, rx, ry, turn = 0) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, turn, 0, 7)
  ctx.fill()
}

function bubble(ctx, x, y, r, alpha = 0.6) {
  disc(ctx, x, y, r, `rgba(190,240,255,${alpha * 0.25})`)
  ctx.strokeStyle = `rgba(215,248,255,${alpha})`
  ctx.lineWidth = Math.max(0.7, r * 0.16)
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.stroke()
  disc(ctx, x - r * 0.35, y - r * 0.38, r * 0.24, `rgba(255,255,255,${alpha})`)
}

// Branching coral. up: 1 grows upwards, -1 hangs down.
function coral(ctx, x, y, size, seed, color, up = 1) {
  const grow = (px, py, long, turn, depth) => {
    const [qx, qy] = [px + Math.sin(turn) * long, py - Math.cos(turn) * long * up]
    const wide = Math.max(1, size * 0.1 * (depth / 3))
    stroke(ctx, shade(color, -0.45), wide + 1.4, [[px, py], [qx, qy]])
    stroke(ctx, color, wide, [[px, py], [qx, qy]])
    if (depth <= 1) {
      disc(ctx, qx, qy, wide * 0.9, shade(color, 0.4))
      return
    }
    for (const side of [-1, 1]) grow(qx, qy, long * 0.72, turn + side * (0.35 + scatter(seed + depth * 7 + qx) * 0.35), depth - 1)
  }
  for (const lean of [-0.5, 0, 0.5]) grow(x + lean * size * 0.2, y, size * (0.32 + scatter(seed + lean) * 0.12), lean, 3)
}

// Round clumps, like brain coral or sponges.
function clump(ctx, x, y, r, color) {
  oval(ctx, shade(color, -0.5), x, y, r + 1, r * 0.8 + 1)
  oval(ctx, color, x, y - 0.4, r, r * 0.8)
  for (let i = 0; i < 9; i++) disc(ctx, x + (scatter(i + x) - 0.5) * r * 1.5, y + (scatter(i * 3 + x) - 0.5) * r * 1.1, r * 0.12, i % 2 ? 'rgba(60,15,30,0.4)' : 'rgba(255,240,220,0.5)')
}

function weed(ctx, x, y, long, seed, color, up = 1) {
  for (let k = 0; k < 4; k++) {
    const reach = long * (0.6 + scatter(seed + k) * 0.4)
    const points = Array.from({ length: 8 }, (_, i) => [x + k * 3 + Math.sin(i * 0.8 + seed + k) * (1 + i * 0.7), y - (up * reach * i) / 7])
    stroke(ctx, shade(color, -0.4), 3.2, points)
    stroke(ctx, k % 2 ? color : shade(color, 0.16), 2, points)
  }
}

function cracks(ctx, f, seed, count) {
  for (let i = 0; i < count; i++) {
    let [x, y] = [f.x + scatter(i * 7 + seed) * f.w, f.y]
    const line = [[x, y]]
    for (let k = 0; k < 4; k++) line.push([x += (scatter(i + k * 3 + seed) - 0.5) * 12, y += f.h / 4])
    stroke(ctx, 'rgba(35,45,42,0.55)', 1, line)
    stroke(ctx, 'rgba(255,255,235,0.25)', 0.7, line.map(([a, b]) => [a + 1, b]))
  }
}

// Carved slabs with a meander along the front, and a reef growing underneath.
function slab(ctx, p) {
  const f = front(p)
  const seed = p.x + p.y * 3
  for (let x = f.x + 14 + scatter(seed) * 30; x < f.x + f.w - 12; x += 34 + scatter(x) * 62) {
    const color = CORALS[Math.floor(scatter(x * 3 + p.y) * CORALS.length)]
    const kind = scatter(x * 7 + p.y)
    if (kind > 0.66) coral(ctx, x, f.y + f.h - 2, 21, x, shade(color, -0.12), -1)
    else if (kind > 0.33) weed(ctx, x, f.y + f.h - 2, 16 + scatter(x) * 28, x, '#4c9468', -1)
    else for (const [dx, r] of [[0, 5.5], [9, 4], [-7, 3.4]]) clump(ctx, x + dx, f.y + f.h, r, shade(color, -0.1))
  }
  topSurface(ctx, p, ['#7f8672', '#d8d2b2'])
  rect(ctx, gradient(ctx, f.y, f.y + f.h, [STONE.light, STONE.mid, STONE.dark]), f.x, f.y, f.w, f.h, 1)
  inside(ctx, corners(f), () => {
    // The meander
    for (let x = f.x + 6; x < f.x + f.w - 12; x += 16) {
      const key = [[x, f.y + 12], [x, f.y + 4.4], [x + 11, f.y + 4.4], [x + 11, f.y + 9.6], [x + 5, f.y + 9.6], [x + 5, f.y + 7.4]]
      stroke(ctx, 'rgba(255,255,235,0.5)', 1.5, key.map(([a, b]) => [a + 0.8, b + 0.9]))
      stroke(ctx, 'rgba(48,72,72,0.85)', 1.5, key)
    }
    rect(ctx, 'rgba(40,60,60,0.45)', f.x, f.y + f.h - 2.6, f.w, 1)
    const count = Math.max(1, Math.round(f.w / 100))
    for (let i = 1; i < count; i++) {
      rect(ctx, 'rgba(25,38,38,0.75)', f.x + (i * f.w) / count, f.y, 1.6, f.h)
      rect(ctx, 'rgba(255,255,235,0.35)', f.x + (i * f.w) / count + 1.6, f.y, 0.9, f.h)
    }
    cracks(ctx, f, seed, f.w / 130)
    for (let i = 0; i < f.w / 50; i++) oval(ctx, 'rgba(70,140,110,0.32)', f.x + scatter(i * 5 + seed) * f.w, f.y + f.h, 8 + scatter(i) * 18, 5 + scatter(i * 3) * 6)
    grain(ctx, f.x, f.y, f.w, f.h, 1)
  })
  inside(ctx, [[p.x + 3, p.y - BACK], [p.x + p.w - 3, p.y - BACK], [p.x + p.w, f.y], [p.x, f.y]], () => {
    for (let i = 0; i < p.w / 34; i++) oval(ctx, 'rgba(75,130,105,0.4)', p.x + scatter(i * 9 + seed) * p.w, p.y - BACK + 2, 8 + scatter(i) * 16, 2.4)
    grain(ctx, p.x, p.y - BACK, p.w, BACK + FRONT, 0.7)
  })
  lip(ctx, p, '#fffbe0')
}

function ground(ctx, p) {
  const f = front(p)
  topSurface(ctx, p, ['#a69665', '#e6d49b'])
  rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#d3bd82', '#8f7f58', '#4c4a3e']), f.x, f.y, f.w, f.h)
  inside(ctx, corners({ x: p.x, y: p.y - BACK, w: p.w, h: p.h + BACK }), () => {
    for (let row = 0; row < 4; row++) {
      stroke(ctx, row % 2 ? 'rgba(90,70,35,0.28)' : 'rgba(255,245,200,0.28)', 1.4, Array.from({ length: 121 }, (_, i) => [i * 16, f.y + 8 + row * 9 + Math.sin(i * 0.7 + row * 2) * 2.4]))
    }
    for (let i = 0; i < 44; i++) { // pebbles, shells and coins
      const [x, y] = [scatter(i * 3 + 1) * W, f.y + 7 + scatter(i * 7) * (f.h - 14)]
      if (i % 4 === 0) {
        disc(ctx, x, y, 3.4, '#6d4f16')
        disc(ctx, x, y, 2.6, '#f0c14a')
      } else if (i % 4 === 1) {
        polygon(ctx, '#f1dccb', [[x, y + 4], [x - 5, y - 2], [x - 2, y - 4], [x + 2, y - 4], [x + 5, y - 2]])
        for (const dx of [-3, 0, 3]) stroke(ctx, 'rgba(160,90,80,0.6)', 0.8, [[x, y + 3], [x + dx, y - 3]])
      } else oval(ctx, i % 2 ? '#7d8374' : '#9b9480', x, y, 4 + scatter(i) * 7, 3 + scatter(i * 5) * 2)
    }
  })
  grain(ctx, p.x, p.y - BACK, p.w, p.h + BACK, 1)
  rect(ctx, 'rgba(255,248,210,0.75)', p.x, f.y - 0.7, p.w, 1.3)
}

// An old chest, or a block of stone with a shell carved into it.
function box(ctx, b) {
  const f = front(b)
  if (b.h <= 30) {
    rect(ctx, '#22150c', b.x - 0.5, b.y - 3, b.w + 1, b.h + 3, 3)
    rect(ctx, gradient(ctx, b.y - 3, b.y + 8, ['#b98050', '#7c4f2c']), b.x, b.y - 2.4, b.w, 10, 3)
    rect(ctx, gradient(ctx, b.y + 8, b.y + b.h, ['#8b5a33', '#42270f']), b.x, b.y + 8, b.w, b.h - 8.6, 1.5)
    for (const y of [3, 13, 17]) rect(ctx, 'rgba(30,14,4,0.45)', b.x, b.y + y, b.w, 1)
    rect(ctx, '#ffd968', b.x + 3, b.y + 7, b.w - 6, 1.6)
    for (const x of [b.x + 4, b.x + b.w - 9]) {
      rect(ctx, across(ctx, x, x + 5, ['#e6c25d', '#8d6a24']), x, b.y - 2.4, 5, b.h + 1.6, 1)
      for (const y of [1, 12, 18]) disc(ctx, x + 2.5, b.y + y, 0.8, '#4f390e')
    }
    rect(ctx, '#40300c', b.x + b.w / 2 - 4.6, b.y + 4, 9.2, 9.6, 2)
    rect(ctx, '#f0cb62', b.x + b.w / 2 - 3.8, b.y + 4.7, 7.6, 8.2, 1.6)
    disc(ctx, b.x + b.w / 2, b.y + 8, 1.4, '#3a2a08')
    grain(ctx, b.x, b.y, b.w, b.h, 0.7)
    rect(ctx, 'rgba(255,230,180,0.6)', b.x + 2, b.y - 2.2, b.w - 4, 1)
    return
  }
  topSurface(ctx, b, ['#8d927d', '#e2dcbd'], 2)
  rect(ctx, '#2c3734', f.x - 0.5, f.y, f.w + 1, f.h, 1.5)
  rect(ctx, gradient(ctx, f.y, f.y + f.h, [STONE.light, STONE.mid, STONE.dark]), f.x, f.y, f.w, f.h - 0.6, 1.5)
  rect(ctx, 'rgba(40,55,52,0.55)', f.x + 5, f.y + 4, f.w - 10, f.h - 9, 2)
  rect(ctx, gradient(ctx, f.y + 5, f.y + f.h - 5, ['#8f8f79', '#b3ae92']), f.x + 6, f.y + 5, f.w - 12, f.h - 11, 1.5)
  const [cx, cy] = [f.x + f.w / 2, f.y + f.h - 9]
  const fan = Array.from({ length: 9 }, (_, i) => {
    const turn = -Math.PI * (0.08 + (i / 8) * 0.84)
    return [cx + Math.cos(turn) * 15, cy + Math.sin(turn) * 23]
  })
  polygon(ctx, 'rgba(35,48,46,0.6)', [[cx, cy + 1.6], ...fan.map(([x, y]) => [x + 1, y + 1.6])])
  polygon(ctx, '#e4dec2', [[cx, cy], ...fan])
  for (const tip of fan.slice(1, -1)) stroke(ctx, 'rgba(70,82,74,0.7)', 1, [[cx, cy], tip])
  inside(ctx, corners(f), () => {
    cracks(ctx, f, b.x, 2)
    grain(ctx, f.x, f.y, f.w, f.h, 1)
  })
  clump(ctx, f.x + 5, f.y + f.h - 4, 5, '#d25c93')
  clump(ctx, f.x + 12, f.y + f.h - 2.6, 3.4, '#f0a04b')
  rect(ctx, 'rgba(255,252,225,0.75)', b.x, f.y - 0.7, b.w, 1.2)
}

// A jellyfish that shines.
function lamp(ctx, x, y) {
  const top = y + 13
  glow(ctx, x, top + 6, 105, '130,235,255', 0.32)
  for (let k = -3; k <= 3; k++) {
    stroke(ctx, k % 2 ? 'rgba(255,190,235,0.6)' : 'rgba(190,240,255,0.65)', 1.2, Array.from({ length: 8 }, (_, i) => [x + k * 2.5 + Math.sin(i * 0.9 + k + x) * 1.7, top + 7 + i * (2.6 + (k % 2 ? 0.4 : 1.2))]))
  }
  ctx.fillStyle = gradient(ctx, top - 4, top + 9, ['#f2fdff', '#9fe3f5', '#6a9fe0'])
  ctx.beginPath()
  ctx.moveTo(x - 11, top + 8)
  ctx.bezierCurveTo(x - 12, top - 7, x + 12, top - 7, x + 11, top + 8)
  ctx.quadraticCurveTo(x + 7, top + 5, x + 4, top + 8)
  ctx.quadraticCurveTo(x, top + 5, x - 4, top + 8)
  ctx.quadraticCurveTo(x - 7, top + 5, x - 11, top + 8)
  ctx.fill()
  oval(ctx, 'rgba(255,255,255,0.75)', x - 4, top, 3, 1.6, -0.5)
}

// A column of rising bubbles between two chains of shells.
function shaft(ctx, { x, y, w, travel, loop }) {
  const [top, foot] = [y - 54, y + travel]
  const mid = x + w / 2
  rect(ctx, across(ctx, x, x + w, ['rgba(120,225,245,0.05)', 'rgba(150,235,250,0.22)', 'rgba(185,245,255,0.3)', 'rgba(150,235,250,0.22)', 'rgba(120,225,245,0.05)']), x, top, w, foot - top)
  for (let i = 0; i < (foot - top) / 7; i++) bubble(ctx, x + 14 + scatter(i * 3 + x) * (w - 28), top + 16 + scatter(i * 7 + y) * (foot - top - 22), 1.4 + scatter(i * 5) ** 2 * 4.6, 0.38)
  for (const cx of [x + 5, x + w - 5]) {
    rect(ctx, across(ctx, cx - 4, cx + 4, ['#4f6460', '#c4c4a6', '#5d6f68']), cx - 4, top, 8, foot - top)
    for (let at = top + 16; at < foot; at += 18) {
      rect(ctx, 'rgba(25,40,40,0.6)', cx - 4, at, 8, 1.4)
      if (scatter(at + cx) > 0.72) clump(ctx, cx + (scatter(at) - 0.5) * 4, at + 8, 3.2, CORALS[Math.floor(scatter(at * 3) * 5)])
    }
  }
  if (loop) for (let at = y + 40; at < foot - 20; at += 60) stroke(ctx, 'rgba(225,250,255,0.6)', 3.4, [[mid - 11, at + 6], [mid, at - 5], [mid + 11, at + 6]])
  // A lintel with a shell above it
  rect(ctx, '#24302f', x - 5, top - 2, w + 10, 15, 2)
  rect(ctx, gradient(ctx, top - 1, top + 12, [STONE.light, STONE.mid, STONE.dark]), x - 4, top - 1, w + 8, 13, 1.5)
  rect(ctx, 'rgba(40,60,60,0.5)', x - 2, top + 8, w + 4, 1.2)
  for (let i = -2; i <= 2; i++) stroke(ctx, i % 2 ? '#e8b7a4' : '#f7dccb', 4, [[mid, top + 9], [mid + i * 4, top - 3 + Math.abs(i) * 1.6]])
}

// A great scallop shell, open side up, with a stone to stand on.
function platform(ctx, x, y, w) {
  const mid = x + w / 2
  const foot = y + 29
  const rim = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12
    return [x + 3 + t * (w - 6), y + 11 + Math.sin(t * Math.PI) * 10 + (i % 2) * 2]
  })
  const shell = [[x + 2, y + 9], ...rim, [x + w - 2, y + 9]]
  polygon(ctx, '#4a2430', shell.map(([a, b]) => [mid + (a - mid) * 1.02, b + 1]))
  polygon(ctx, gradient(ctx, y + 8, foot - 4, ['#ffd9c4', '#ee9d8e', '#b65b6c']), shell)
  inside(ctx, shell, () => { for (const [a, b] of rim) stroke(ctx, 'rgba(120,45,65,0.5)', 1.3, [[mid + (a - mid) * 0.5, y + 7], [a, b]]) })
  for (const [dx, dy, r] of [[-17, 27, 2.4], [-5, 29, 3], [8, 27.4, 2], [19, 28, 2.8]]) bubble(ctx, mid + dx, y + dy, r, 0.8)
  rect(ctx, '#24302f', x - 0.5, y + FRONT, w + 1, 7.6, 1.5)
  rect(ctx, gradient(ctx, y + FRONT, y + 11, [STONE.light, STONE.dark]), x, y + FRONT, w, 7, 1.2)
  polygon(ctx, gradient(ctx, 0, y + FRONT, ['#8d927d', '#eae4c6']), [[x + 3, 0], [x + w - 3, 0], [x + w, y + FRONT], [x, y + FRONT]])
  grain(ctx, x, 0, w, y + 11, 0.8)
  rect(ctx, '#fffdea', x, y + FRONT - 0.9, w, 1.5)
}

// Bronze gone green, with a trident on it.
function gate(ctx, w, h) {
  rect(ctx, '#0f1f1f', 0, 0, w, h, 1)
  rect(ctx, across(ctx, 0, w, ['#93cdb4', '#4d9484', '#22544f']), 0.8, 0, w - 1.6, h - 1)
  for (const y of [3, h / 2 - 3, h - 11]) {
    rect(ctx, '#173a37', 0.8, y + 6, w - 1.6, 1.4)
    rect(ctx, across(ctx, 0, w, ['#f0cd78', '#a97b32']), 0.8, y, w - 1.6, 6)
    for (const x of [3, w - 3]) disc(ctx, x, y + 3, 1, '#5d420f')
  }
  for (const [y0, y1] of [[14, h / 2 - 8], [h / 2 + 10, h - 16]]) {
    rect(ctx, 'rgba(8,34,34,0.55)', 2.4, y0, w - 4.8, y1 - y0, 1.4)
    const mid = w / 2
    stroke(ctx, '#e9c46c', 1.4, [[mid, y1 - 5], [mid, y0 + 6]])
    stroke(ctx, '#e9c46c', 1.2, [[mid - 2.6, y0 + 8], [mid - 2.6, y0 + 15], [mid + 2.6, y0 + 15], [mid + 2.6, y0 + 8]])
  }
  grain(ctx, 0, 0, w, h, 0.9)
}

function column(ctx, x, w, top, colors) {
  rect(ctx, 'rgba(3,22,36,0.3)', x - w / 2 + 14, top, w, H - top)
  rect(ctx, across(ctx, x - w / 2, x + w / 2, colors), x - w / 2, top + 30, w, H - top)
  for (let k = 1; k < 7; k++) {
    rect(ctx, 'rgba(3,22,34,0.3)', x - w / 2 + (k * w) / 7 - 2, top + 32, 3.4, H - top)
    rect(ctx, 'rgba(190,235,230,0.08)', x - w / 2 + (k * w) / 7 + 1.6, top + 32, 1.6, H - top)
  }
  for (const [grow, y, h] of [[1.5, 0, 14], [1.26, 14, 9], [1.1, 23, 9]]) {
    rect(ctx, across(ctx, x - (w * grow) / 2, x + (w * grow) / 2, colors), x - (w * grow) / 2, top + y, w * grow, h, 3)
    rect(ctx, 'rgba(3,22,34,0.35)', x - (w * grow) / 2, top + y + h - 2, w * grow, 2)
  }
  for (let y = top + 180; y < H; y += 170) rect(ctx, 'rgba(3,20,32,0.45)', x - w / 2, y + scatter(y + x) * 40, w, 2.4)
  for (let i = 0; i < 7; i++) oval(ctx, 'rgba(50,125,105,0.24)', x + (scatter(i * 3 + x) - 0.5) * w * 0.8, top + 60 + scatter(i * 7 + x) * (H - top - 80), 8 + scatter(i) * 14, 16 + scatter(i * 5) * 40)
}

function fish(ctx, x, y, size, way, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(way, 1)
  oval(ctx, color, 0, 0, size, size * 0.42)
  polygon(ctx, color, [[-size * 0.8, 0], [-size * 1.5, -size * 0.45], [-size * 1.3, 0], [-size * 1.5, size * 0.45]])
  polygon(ctx, color, [[-size * 0.3, -size * 0.35], [size * 0.1, -size * 0.7], [size * 0.4, -size * 0.3]])
  ctx.restore()
}

function backdrop(ctx) {
  fill(ctx, ['#4aa6b8', '#237a98', '#125474', '#0a3552', '#072438'])
  glow(ctx, 860, -120, 900, '205,255,245', 0.55)
  // Hills and a ruined town in the distance
  for (const [base, rise, color, seed] of [[760, 170, '#1a607f', 2], [860, 140, '#134c6a', 9]]) {
    const shape = [[0, H]]
    for (let x = 0; x <= W; x += 40) shape.push([x, base - rise * (0.5 + 0.5 * Math.sin(x / 210 + seed)) * (0.6 + 0.4 * Math.sin(x / 83 + seed * 3))])
    polygon(ctx, color, [...shape, [W, H]])
  }
  // The great temple behind
  const far = ['#1b5f7a', '#2c7a90', '#237089', '#164f6a']
  polygon(ctx, '#246f88', [[560, 392], [960, 262], [1360, 392]])
  polygon(ctx, '#185a75', [[640, 382], [960, 280], [1280, 382]])
  rect(ctx, '#2a7990', 550, 390, 820, 34)
  rect(ctx, '#185a75', 550, 424, 820, 8)
  rect(ctx, '#0f425e', 580, 432, 760, 420)
  for (let x = 610; x <= 1310; x += 100) {
    rect(ctx, across(ctx, x - 22, x + 22, far), x - 22, 432, 44, 420)
    for (const dx of [-10, 0, 10]) rect(ctx, 'rgba(8,45,65,0.4)', x + dx - 1, 446, 2.4, 400)
    rect(ctx, '#2c7a90', x - 30, 430, 60, 12, 2)
  }
  for (let i = 0; i < 4; i++) rect(ctx, i % 2 ? '#1b607a' : '#236c86', 540 - i * 22, 850 + i * 20, 840 + i * 44, 20)
  rect(ctx, gradient(ctx, 250, 900, ['rgba(50,140,165,0.25)', 'rgba(16,75,105,0.55)']), 0, 250, W, 660)
  for (const [x, w, slant, strength] of [[360, 80, -260, 0.16], [620, 130, -150, 0.2], [900, 70, 20, 0.16], [1060, 140, 170, 0.19], [1370, 80, 330, 0.14]]) beam(ctx, x, -20, w, 960, slant, '205,255,245', strength)
  // Shoals
  for (const [cx, cy, count, way, color] of [[500, 240, 26, 1, 'rgba(12,60,84,0.7)'], [1480, 560, 30, -1, 'rgba(10,52,76,0.75)'], [1000, 610, 18, 1, 'rgba(180,225,215,0.22)'], [250, 760, 16, -1, 'rgba(235,190,120,0.25)']]) {
    for (let i = 0; i < count; i++) fish(ctx, cx + (scatter(i * 3 + cx) - 0.5) * 300, cy + (scatter(i * 7 + cx) - 0.5) * 110, 6 + scatter(i) * 6, way, color)
  }
  // Near columns, some of them broken
  const near = ['#0c2c3c', '#2f6570', '#3d7a80', '#1f505e', '#0a2636']
  for (const [x, top] of [[130, 40], [470, 420], [800, 90], [1190, 560], [1540, 60], [1830, 330]]) column(ctx, x, 76, top, near)
  // Seabed, with coral and kelp kept dim
  const bed = [[0, H]]
  for (let x = 0; x <= W; x += 30) bed.push([x, 965 - Math.sin(x / 120) * 16 - scatter(x) * 8])
  polygon(ctx, gradient(ctx, 940, H, ['#1f5563', '#0b2c3a']), [...bed, [W, H]])
  for (let i = 0; i < 17; i++) {
    const x = 50 + i * 112 + scatter(i) * 50
    if (i % 3 === 0) for (let k = 0; k < 3; k++) weed(ctx, x + k * 16, 1010, 130 + scatter(i + k) * 190, i * 5 + k, '#1d5a50')
    else coral(ctx, x, 1005, 66 + scatter(i * 3) * 34, i * 9, shade(CORALS[i % 5], -0.58))
  }
  for (let i = 0; i < 70; i++) bubble(ctx, scatter(i * 3 + 7) * W, scatter(i * 11) * H, 1.5 + scatter(i * 5) ** 3 * 8, 0.22)
  darken(ctx, '3,20,36', 0.24, 0.6)
}

export const reef = {
  backdrop,
  floor: slab,
  ground,
  box,
  lamp,
  shaft,
  platform,
  gate,
  stairs: { tread: ['#8d927d', '#e2dcbd'], side: ['#c0bb9d', '#4d5650'], edge: '#fffbe0', rail: '#c4c4a6', bare: true },
  escalator: { side: ['#8d9a8c', '#334a48'], glass: '150,235,245', rail: '#24403f' },
  steel: ['#7d8a7b', '#dcd8ba', '#34463f'],
  lift: '#a39f85',
  door: '#4d9484',
  around: { earth: '#4c4a3e', dark: '#20302f', wall: '#33565a', edge: '#e6d49b' },
}

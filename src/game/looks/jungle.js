// High among the trees: branches to walk on, branches to climb, and platforms hauled up by ropes.
import { CONFIG } from '../../config.js'
import {
  across, BACK, beam, corners, darken, disc, fill, front, FRONT, glow, gradient, grain, inside, polygon, rect, scatter, shade, slopeLine,
  softShadow, stroke, topSurface, tufts,
} from '../draw.js'

const { width: W, height: H } = CONFIG.world

const LEAVES = ['#4f8a3c', '#3b7034', '#6da24a', '#2f5c2f', '#86b552']
const BARK = { light: '#a67c50', mid: '#74502f', dark: '#3c2817' }
const ROPE = '#d2b27a'

// A leaf with a rib, from its stem outwards. turn: 0 points right.
function leaf(ctx, x, y, long, turn, color, wide = 0.3) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(turn)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(long * 0.4, -long * wide, long, 0)
  ctx.quadraticCurveTo(long * 0.4, long * wide, 0, 0)
  ctx.fill()
  ctx.fillStyle = 'rgba(0,0,0,0.16)'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(long * 0.4, long * wide, long, 0)
  ctx.fill()
  if (long > 9) stroke(ctx, 'rgba(230,255,190,0.3)', Math.max(0.6, long * 0.03), [[1, 0], [long * 0.85, 0]])
  ctx.restore()
}

function bunch(ctx, x, y, count, size, seed, tones = LEAVES) {
  for (let i = 0; i < count; i++) {
    const turn = scatter(seed + i * 3) * 6.28
    leaf(ctx, x + Math.cos(turn) * size * 0.2, y + Math.sin(turn) * size * 0.2, size * (0.6 + scatter(seed + i) * 0.6), turn, tones[Math.floor(scatter(seed + i * 7) * tones.length)])
  }
}

// Arching fronds with leaflets on both sides.
function fern(ctx, x, y, size, seed, tones = LEAVES) {
  const fronds = 7
  for (let i = 0; i < fronds; i++) {
    const lean = (i / (fronds - 1) - 0.5) * 2.3 + (scatter(seed + i) - 0.5) * 0.3
    const long = size * (0.75 + scatter(seed + i * 3) * 0.4)
    const tone = tones[Math.floor(scatter(seed + i * 5) * tones.length)]
    const at = (t) => [x + Math.sin(lean) * long * t, y - Math.cos(lean) * long * t + long * 0.55 * t * t * Math.abs(lean) * 0.6]
    stroke(ctx, shade(tone, -0.25), Math.max(0.8, size * 0.025), Array.from({ length: 9 }, (_, k) => at(k / 8)))
    for (let t = 0.15; t < 1; t += 0.1) {
      const [px, py] = at(t)
      const [qx, qy] = at(t + 0.05)
      const way = Math.atan2(qy - py, qx - px)
      for (const side of [-1, 1]) leaf(ctx, px, py, size * 0.27 * (1.1 - t), way + side * 1.05, tone, 0.22)
    }
  }
}

function vine(ctx, x, y, long, seed, tone = '#3b6330', leaves = true) {
  const points = Array.from({ length: 15 }, (_, i) => [x + Math.sin(i * 0.55 + seed) * (1.5 + long * 0.012), y + (long * i) / 14])
  stroke(ctx, 'rgba(0,0,0,0.25)', 2.6, points.map(([a, b]) => [a + 1.4, b + 1]))
  stroke(ctx, tone, 1.7, points)
  if (!leaves) return
  for (let i = 1; i < 15; i++) leaf(ctx, ...points[i], 6 + scatter(seed + i) * 6, (i % 2 ? 0.5 : 2.6) + scatter(seed + i * 3) * 0.5, LEAVES[(i + Math.floor(seed)) % LEAVES.length])
}

// Long wavy grooves along a branch, with knots. Call inside a clip.
function bark(ctx, x, y, w, h, seed) {
  for (let row = 0; row < h / 3; row++) {
    const at = y + 1.5 + row * 3
    for (let px = x - scatter(seed + row) * 40; px < x + w; px += 34 + scatter(seed + row + px) * 40) {
      const long = 16 + scatter(px + row) * 34
      const wave = (scatter(px * 3 + row) - 0.5) * 3
      stroke(ctx, scatter(px + row * 7) > 0.35 ? 'rgba(28,14,6,0.42)' : 'rgba(255,220,165,0.2)', 0.7 + scatter(px) * 0.7, [[px, at], [px + long / 2, at + wave], [px + long, at + wave * 0.3]])
    }
  }
  for (let px = x + 50 + scatter(seed) * 60; px < x + w - 30; px += 120 + scatter(px) * 110) {
    const cy = y + h * (0.4 + scatter(px * 3) * 0.2)
    for (const [r, color] of [[6.5, 'rgba(30,15,6,0.5)'], [4.8, '#8b6440'], [3, '#523419'], [1.4, '#20120a']]) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(px, cy, r * 1.5, r * 0.85, 0, 0, 7)
      ctx.fill()
    }
  }
}

// Where a branch was sawn off.
function rings(ctx, x, y, rx, ry) {
  for (const [part, color] of [[1.14, '#2c1b0e'], [1, '#c79a63'], [0.8, '#b18450'], [0.74, '#d0a56f'], [0.5, '#ab7d4a'], [0.44, '#cda06a'], [0.18, '#8d6238']]) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, rx * part, ry * part, 0, 0, 7)
    ctx.fill()
  }
}

function lashing(ctx, x, y0, y1, turns = 4) {
  rect(ctx, 'rgba(0,0,0,0.4)', x - turns * 1.3 + 1, y0 + 1, turns * 2.6, y1 - y0 + 1, 1)
  for (let i = 0; i < turns; i++) {
    const at = x + (i - turns / 2 + 0.5) * 2.5
    stroke(ctx, '#7b5d31', 2.6, [[at - 0.5, y0], [at + 0.5, y1]])
    stroke(ctx, ROPE, 1.6, [[at - 0.7, y0], [at + 0.3, y1]])
  }
}

function moss(ctx, { x, w }, y, seed) {
  for (let at = x + scatter(seed) * 30; at < x + w - 12; at += 26 + scatter(at) * 60) {
    const long = Math.min(x + w - at, 14 + scatter(at * 3) * 34)
    const shape = [[at, y - 2]]
    for (let k = 0; k <= long; k += 4) shape.push([at + k, y + 1.5 + scatter(at + k) * 5 * Math.sin((k / long) * Math.PI)])
    shape.push([at + long, y - 2])
    polygon(ctx, scatter(at) > 0.5 ? '#5d8b3e' : '#4b7836', shape)
    stroke(ctx, 'rgba(190,225,120,0.45)', 0.9, [[at + 1, y - 1.2], [at + long - 1, y - 1.2]])
  }
}

// A living branch, thick and round, flattened on top by many feet.
function branch(ctx, p) {
  const f = front(p)
  const seed = p.x * 0.7 + p.y
  const under = []
  for (let x = f.x + f.w - 6; x > f.x + 6; x -= 16) under.push([x, f.y + f.h + 2.5 + Math.sin(x / 47 + seed) * 2 + scatter(x) * 1.6])
  const shape = [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.h - 2], ...under, [f.x, f.y + f.h - 2]]
  // What hangs and grows from it is behind it.
  for (let x = f.x + 18 + scatter(seed) * 30; x < f.x + f.w - 14; x += 30 + scatter(x) * 66) {
    const kind = scatter(x * 5 + seed)
    if (kind > 0.62) vine(ctx, x, f.y + f.h - 2, 18 + scatter(x * 3) * 46, x)
    else if (kind > 0.3) bunch(ctx, x, f.y + f.h + 3, 5, 14, x)
    else for (let k = 0; k < 6; k++) stroke(ctx, 'rgba(126,152,96,0.75)', 0.9, [[x + k * 2, f.y + f.h - 1], [x + k * 2 + 1, f.y + f.h + 5 + scatter(x + k) * 12]])
  }
  topSurface(ctx, p, ['#6e5a35', '#b99a63'])
  polygon(ctx, gradient(ctx, f.y, f.y + f.h + 3, [BARK.light, BARK.mid, BARK.dark]), shape)
  inside(ctx, shape, () => {
    bark(ctx, f.x, f.y + 1, f.w, f.h + 3, seed)
    rect(ctx, gradient(ctx, f.y, f.y + 6, ['rgba(255,225,165,0.35)', 'rgba(255,225,165,0)']), f.x, f.y, f.w, 6)
    grain(ctx, f.x, f.y, f.w, f.h + 5, 0.8)
  })
  inside(ctx, [[p.x + 3, p.y - BACK], [p.x + p.w - 3, p.y - BACK], [p.x + p.w, p.y + FRONT], [p.x, p.y + FRONT]], () => {
    for (let x = p.x - 10; x < p.x + p.w; x += 30 + scatter(x) * 30) stroke(ctx, 'rgba(50,28,10,0.38)', 0.9, [[x, p.y - 4 + scatter(x) * 5], [x + 28, p.y - 4 + scatter(x + 3) * 5]])
    grain(ctx, p.x, p.y - BACK, p.w, BACK + FRONT, 0.6)
  })
  for (const [end, x] of [[p.x > 0, f.x + 1.5], [p.x + p.w < W, f.x + f.w - 1.5]]) if (end) rings(ctx, x, f.y + f.h / 2 - 0.5, 4, f.h / 2)
  rect(ctx, 'rgba(255,232,180,0.55)', f.x, f.y - 0.7, f.w, 1.3)
  moss(ctx, p, f.y, seed)
  tufts(ctx, p, ['#6da24a', '#86b552', '#4f8a3c'], 0.12, 7)
}

// Planks side by side on two poles, tied down with rope.
function planks(ctx, p) {
  const f = front(p)
  topSurface(ctx, p, ['#80603a', '#cda36c'])
  for (let x = f.x + 22; x < f.x + f.w - 10; x += 70 + scatter(x) * 40) if (scatter(x * 7) > 0.4) vine(ctx, x, f.y + f.h - 3, 16 + scatter(x) * 32, x)
  rect(ctx, gradient(ctx, f.y + 7, f.y + f.h, ['#8f653b', '#5f4021', '#2f1d0e']), f.x + 4, f.y + 7, f.w - 8, f.h - 7, 4)
  inside(ctx, corners({ x: f.x + 4, y: f.y + 8, w: f.w - 8, h: f.h - 8 }), () => bark(ctx, f.x, f.y + 8, f.w, f.h - 8, p.x))
  for (let x = p.x, i = 0; x < p.x + p.w - 1; i++) {
    const w = Math.min(p.x + p.w - x, 13 + scatter(i * 3 + p.x) * 5)
    const tone = shade('#b58651', (scatter(i + p.y) - 0.5) * 0.3)
    const lean = ((p.x + p.w / 2 - x) / p.w) * 5
    polygon(ctx, gradient(ctx, p.y - BACK, p.y + FRONT, [shade(tone, -0.3), tone]), [[x + lean, p.y - BACK], [x + w - 1 + lean, p.y - BACK], [x + w - 1, p.y + FRONT], [x, p.y + FRONT]])
    rect(ctx, gradient(ctx, f.y, f.y + 8, [shade(tone, 0.12), shade(tone, -0.4)]), x, f.y, w - 1, 6 + scatter(i * 5 + p.x) * 3, 1)
    disc(ctx, x + w / 2, f.y + 3.2, 0.9, 'rgba(30,14,4,0.7)')
    x += w
  }
  grain(ctx, p.x, p.y - BACK, p.w, p.h + BACK, 0.7)
  for (let x = f.x + 14; x < f.x + f.w - 8; x += (f.w - 28) / Math.max(1, Math.round(f.w / 110)) - 0.01) lashing(ctx, x, f.y - 1, f.y + f.h - 1)
  rect(ctx, 'rgba(255,235,190,0.5)', p.x, f.y - 0.7, p.w, 1.2)
}

// A fallen branch to run up, with footholds cut into it.
function stair(ctx, s) {
  const { way, at, height, foot } = slopeLine(s)
  const seed = s.x + s.y
  const long = Math.sqrt(s.w * s.w + s.h * s.h)
  const thick = (t) => 25 - t * 7 + Math.sin(t * 9 + seed) * 1.6
  const steps = 26
  const line = (dy) => Array.from({ length: steps + 1 }, (_, i) => [at(i / steps), height(i / steps) + (typeof dy === 'function' ? dy(i / steps) : dy)])
  const below = line(thick).map(([x, y]) => [x, Math.min(foot, y)]).reverse()
  polygon(ctx, 'rgba(0,0,0,0.26)', [...line(8), ...below].map(([x, y]) => [x + 11, Math.min(foot, y + 11)]))
  // Twigs on the far side
  for (let i = 0; i < 6; i++) {
    const t = 0.12 + i * 0.15 + scatter(seed + i) * 0.06
    const [x, y] = [at(t), height(t) - 3]
    const tip = [x - way * (4 + scatter(seed + i * 3) * 12), y - 16 - scatter(seed + i * 5) * 13]
    stroke(ctx, shade(BARK.dark, 0.1), 2.6, [[x, y], tip])
    stroke(ctx, BARK.mid, 1.4, [[x, y], tip])
    bunch(ctx, ...tip, 5, 12, seed + i * 11, ['#3b7034', '#4f8a3c', '#2f5c2f', '#5b9242'])
  }
  const body = [...line(-5), ...below]
  polygon(ctx, BARK.mid, body)
  inside(ctx, body, () => {
    ctx.save()
    ctx.translate(at(0), foot)
    ctx.rotate(Math.atan2(-s.h, way * s.w))
    // Along the branch, x runs from its foot to its top. Which side is up depends on the way it leans.
    ctx.scale(1, way)
    const g = ctx.createLinearGradient(0, -5, 0, 22)
    ;[[0, '#8d6f44'], [0.2, '#c2a067'], [0.3, BARK.light], [0.62, BARK.mid], [1, BARK.dark]].forEach(([k, color]) => g.addColorStop(k, color))
    ctx.fillStyle = g
    ctx.fillRect(-20, -8, long + 40, 44)
    bark(ctx, -10, 3, long + 20, 20, seed)
    // Footholds
    for (let x = 12; x < long; x += 17) {
      polygon(ctx, 'rgba(35,18,6,0.5)', [[x - 1, -3.5], [x + 8, -3.5], [x + 6, 4], [x - 1, 5]])
      polygon(ctx, '#ddb47a', [[x + 1, -3], [x + 8, -3.4], [x + 6.4, 2.6], [x + 1, 3.4]])
      stroke(ctx, 'rgba(255,240,205,0.6)', 0.8, [[x + 1, -3], [x + 8, -3.4]])
    }
    grain(ctx, -20, -8, long + 40, 44, 0.8)
    ctx.restore()
  })
  stroke(ctx, 'rgba(255,228,170,0.4)', 1.1, line(-5))
  // Moss on its back, and a vine wound round it
  for (let i = 0; i < 5; i++) {
    const t = 0.08 + scatter(seed + i * 9) * 0.84
    for (let k = 0; k < 9; k++) stroke(ctx, k % 2 ? '#5d8b3e' : '#7dab4d', 1.6, [[at(t) + k * 2.2, height(t + (k * 2.2 * way) / s.w) + 2], [at(t) + k * 2.2, height(t + (k * 2.2 * way) / s.w) + 6 + scatter(k + i) * 6]])
  }
  for (const t of [0.3, 0.74]) {
    const [x, y] = [at(t), height(t)]
    stroke(ctx, '#2d4d25', 2.8, [[x - 5, y - 5 + (s.h / s.w) * 5 * way], [x + 3, y + 8], [x + way * -7, y + thick(t) + 1]])
    stroke(ctx, '#669a46', 1.6, [[x - 5.6, y - 5 + (s.h / s.w) * 5 * way], [x + 2.4, y + 8], [x + way * -7 - 0.6, y + thick(t) + 1]])
    leaf(ctx, x + 2, y + 9, 11, 0.7, '#6da24a')
    leaf(ctx, x - 1, y + 13, 9, 2.4, '#4f8a3c')
  }
}

// Two ropes over a pulley.
function shaft(ctx, { x, y, w, travel, loop }) {
  const [top, foot] = [y - 54, y + travel]
  rect(ctx, across(ctx, x, x + w, ['rgba(8,20,12,0)', 'rgba(8,20,12,0.34)', 'rgba(8,20,12,0)']), x, top, w, foot - top)
  const twist = (cx) => {
    stroke(ctx, 'rgba(0,0,0,0.35)', 4, [[cx + 2, top + 6], [cx + 2, foot]])
    stroke(ctx, '#6d5128', 4, [[cx, top + 6], [cx, foot]])
    stroke(ctx, ROPE, 2.6, [[cx, top + 6], [cx, foot]])
    for (let at = top + 8; at < foot; at += 6) stroke(ctx, 'rgba(90,62,26,0.85)', 0.9, [[cx - 1.5, at + 3], [cx + 1.5, at]])
  }
  for (const cx of [x + 9, x + w - 9]) twist(cx)
  if (loop) {
    // Leaves tied to the ropes point the way: it only goes up.
    for (let at = y + 40; at < foot - 20; at += 60) {
      for (const [cx, side] of [[x + 9, 1], [x + w - 9, -1]]) {
        leaf(ctx, cx, at + 4, 15, -Math.PI / 2 + side * 0.62, '#9cc95c', 0.24)
        leaf(ctx, cx, at + 4, 15, -Math.PI / 2 - side * 0.62, '#6da24a', 0.24)
        rect(ctx, '#7b5d31', cx - 3, at + 2, 6, 4, 1)
      }
    }
  }
  // The beam it hangs from
  rect(ctx, '#23150a', x - 9, top - 3, w + 18, 14, 6)
  rect(ctx, gradient(ctx, top - 2, top + 10, [BARK.light, BARK.mid, BARK.dark]), x - 8, top - 2, w + 16, 12, 5)
  inside(ctx, corners({ x: x - 8, y: top - 2, w: w + 16, h: 12 }), () => bark(ctx, x - 8, top - 2, w + 16, 12, x))
  for (const cx of [x + 9, x + w - 9]) {
    disc(ctx, cx, top + 10, 8.4, '#23150a')
    disc(ctx, cx, top + 10, 7, '#a97b49')
    disc(ctx, cx, top + 10, 4.6, '#6b4825')
    disc(ctx, cx, top + 10, 1.8, '#d9c39a')
    lashing(ctx, cx, top - 3, top + 5, 3)
  }
}

function platform(ctx, x, y, w) {
  // Two poles below, planks on top, and the knots of the ropes that carry it
  for (const cx of [x + 9, x + w - 9]) {
    stroke(ctx, '#5a4220', 3.6, [[cx, y + 14], [x + w / 2, y + 28]])
    stroke(ctx, ROPE, 2, [[cx, y + 14], [x + w / 2, y + 28]])
  }
  disc(ctx, x + w / 2, y + 27, 4.2, '#4b3517')
  disc(ctx, x + w / 2, y + 26.6, 3, ROPE)
  rect(ctx, '#21140a', x - 1, y + 6, w + 2, 11, 5)
  rect(ctx, gradient(ctx, y + 7, y + 16, [BARK.light, BARK.mid, BARK.dark]), x, y + 7, w, 9, 4)
  for (let i = 0, count = Math.round(w / 12); i < count; i++) {
    const [l, wide] = [x + (i * w) / count, w / count - 1]
    const tone = shade('#c2925a', (scatter(i * 3 + w) - 0.5) * 0.26)
    const lean = (0.5 - (i + 0.5) / count) * 5
    polygon(ctx, gradient(ctx, 0, y + FRONT, [shade(tone, -0.28), tone]), [[l + lean, 0], [l + wide + lean, 0], [l + wide, y + FRONT], [l, y + FRONT]])
    rect(ctx, gradient(ctx, y + FRONT, y + 12, [shade(tone, 0.15), shade(tone, -0.38)]), l, y + FRONT, wide, 7, 1)
  }
  grain(ctx, x, 0, w, y + 16, 0.7)
  rect(ctx, 'rgba(255,240,200,0.75)', x, y + FRONT - 0.8, w, 1.4)
  for (const cx of [x + 9, x + w - 9]) lashing(ctx, cx, y - 5, y + 16, 4)
}

// Bamboo, tied together.
function gate(ctx, w, h) {
  rect(ctx, '#141a0c', 0, 0, w, h, 1)
  for (const [x, wide] of [[0.8, 5], [6.2, 5]]) {
    rect(ctx, across(ctx, x, x + wide, ['#d9d184', '#9fa04a', '#5a6328']), x, 0, wide, h - 1, 1.5)
    for (let y = 14 + x * 2; y < h - 4; y += 26) {
      rect(ctx, '#4c5522', x, y, wide, 1.6)
      rect(ctx, 'rgba(255,255,210,0.55)', x + 0.4, y + 1.6, wide - 0.8, 0.9)
    }
  }
  for (const y of [7, h / 2 - 4, h - 16]) {
    for (let k = 0; k < 4; k++) stroke(ctx, k % 2 ? '#8d6a36' : ROPE, 2, [[0.6, y + k * 2.2], [w - 0.6, y + k * 2.2 + 0.8]])
  }
}

// A round stump, or for low ones a log lying on its side.
function box(ctx, b) {
  const f = front(b)
  const seed = b.x * 3
  if (b.h <= 30) {
    rect(ctx, '#22140a', f.x - 0.5, b.y - 3, f.w + 1, b.h + 3, 9)
    rect(ctx, gradient(ctx, b.y - 3, b.y + b.h, ['#c19a63', BARK.light, BARK.mid, BARK.dark]), f.x, b.y - 2.4, f.w, b.h + 2, 8)
    inside(ctx, corners({ x: f.x + 3, y: b.y + 1, w: f.w - 6, h: b.h - 2 }), () => bark(ctx, f.x, b.y + 1, f.w, b.h - 3, seed))
    rings(ctx, f.x + f.w - 5, b.y + b.h / 2 - 1, 5.4, b.h / 2)
    rect(ctx, 'rgba(255,232,180,0.5)', f.x + 6, b.y - 2, f.w - 16, 1.3)
    moss(ctx, { x: b.x + 4, w: b.w - 16 }, b.y, seed)
    return
  }
  const roots = [[f.x + 2, f.y], [f.x + f.w - 2, f.y], [f.x + f.w - 3, f.y + f.h - 12], [f.x + f.w, f.y + f.h], [f.x, f.y + f.h], [f.x + 3, f.y + f.h - 12]]
  polygon(ctx, across(ctx, f.x, f.x + f.w, [BARK.dark, BARK.mid, BARK.light, BARK.mid, BARK.dark]), roots)
  inside(ctx, roots, () => {
    for (let x = f.x + 3; x < f.x + f.w; x += 4) stroke(ctx, scatter(x) > 0.4 ? 'rgba(25,12,4,0.45)' : 'rgba(255,220,165,0.2)', 1, [[x, f.y], [x + (scatter(x * 3) - 0.5) * 5, f.y + f.h / 2], [x + (x - b.x - b.w / 2) * 0.12, f.y + f.h]])
    grain(ctx, f.x, f.y, f.w, f.h, 0.8)
  })
  rings(ctx, b.x + b.w / 2, b.y - 1, b.w / 2 - 1.5, 6.5)
  moss(ctx, b, f.y + 1, seed)
  for (const [x, y, r] of [[f.x + 7, f.y + 17, 5], [f.x + 12, f.y + 23, 3.6]]) { // bracket fungus
    ctx.fillStyle = '#e4c79a'
    ctx.beginPath()
    ctx.ellipse(x, y, r * 1.3, r * 0.6, 0, 0, 7)
    ctx.fill()
    stroke(ctx, '#a35f34', 1.2, [[x - r * 1.2, y - 0.6], [x, y - r * 0.6], [x + r * 1.2, y - 0.6]])
  }
  tufts(ctx, { x: b.x, y: b.y + b.h - FRONT, w: b.w }, ['#6da24a', '#4f8a3c'], 0.4, 8)
}

function ground(ctx, p) {
  topSurface(ctx, p, ['#38592c', '#6d9444'])
  const f = front(p)
  rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#5a4028', '#33231a', '#1a1310']), f.x, f.y, f.w, f.h)
  for (let i = 0; i < f.w / 26; i++) { // roots and stones
    const [x, y] = [f.x + scatter(i * 3) * f.w, f.y + 7 + scatter(i * 7) * (f.h - 14)]
    if (i % 3) {
      stroke(ctx, 'rgba(20,10,5,0.6)', 4, [[x, y + 1], [x + 24, y + 6 * Math.sin(i)], [x + 52, y + 5]])
      stroke(ctx, '#7c5936', 2.4, [[x, y], [x + 24, y + 6 * Math.sin(i) - 1], [x + 52, y + 4]])
    } else {
      ctx.fillStyle = '#6d6552'
      ctx.beginPath()
      ctx.ellipse(x, y + 3, 5 + scatter(i) * 5, 3.4, 0, 0, 7)
      ctx.fill()
    }
  }
  grain(ctx, f.x, f.y, f.w, f.h, 1)
  moss(ctx, p, f.y, 7)
  tufts(ctx, p, ['#5a8f3e', '#7fb04c', '#3f7033', '#9cc95c'], 0.7, 10)
  for (let i = 0; i < 12; i++) { // toadstools, small enough not to look like cover
    const x = p.x + 60 + scatter(i * 13) * (p.w - 120)
    rect(ctx, '#e9dcc0', x - 1, p.y - 4, 2.2, 7, 1)
    ctx.fillStyle = i % 2 ? '#c8553d' : '#d9a441'
    ctx.beginPath()
    ctx.arc(x, p.y - 3.4, 4, Math.PI, 0)
    ctx.fill()
    disc(ctx, x - 1.4, p.y - 5.4, 0.8, '#fff1d6')
  }
}

// A gourd with a flame in it, on a string.
function lamp(ctx, x, y) {
  glow(ctx, x, y + 24, 105, '255,205,110', 0.32)
  stroke(ctx, '#2a1c0d', 1.3, [[x, y - 2], [x, y + 14]])
  disc(ctx, x, y + 21, 7.6, '#2a1608')
  disc(ctx, x, y + 21, 6.6, '#d98a35')
  disc(ctx, x, y + 14.4, 3.2, '#a8652a')
  for (const [dx, dy, r] of [[-3, 20, 1.5], [0, 22.4, 1.8], [3, 20, 1.5], [0, 18, 1.2]]) disc(ctx, x + dx, y + dy, r, '#fff0b4')
}

// Behind it all: mist, mighty trunks and light through the leaves.
function trunk(ctx, x, w, colors, seed, detail) {
  const side = (dir) => Array.from({ length: 28 }, (_, i) => {
    const y = (i * H) / 27
    return [x + dir * (w / 2 + Math.sin(y / 130 + seed) * w * 0.05 + (y / H) ** 6 * w * 0.8), y]
  })
  const shape = [...side(-1), ...side(1).reverse()]
  polygon(ctx, across(ctx, x - w * 0.6, x + w * 0.6, colors), shape)
  if (!detail) return
  inside(ctx, shape, () => {
    for (let k = -w; k < w; k += 7) {
      const points = Array.from({ length: 12 }, (_, i) => [x + k + Math.sin(i * 0.9 + k + seed) * 5, (i * H) / 11])
      stroke(ctx, scatter(k + seed) > 0.4 ? 'rgba(6,12,6,0.34)' : 'rgba(200,220,150,0.08)', 1.5 + scatter(k) * 2.5, points)
    }
    for (let i = 0; i < 26; i++) { // moss and lichen
      const [mx, my] = [x + (scatter(i * 3 + seed) - 0.5) * w, scatter(i * 7 + seed) * H]
      ctx.fillStyle = i % 2 ? 'rgba(98,140,66,0.24)' : 'rgba(150,175,110,0.13)'
      ctx.beginPath()
      ctx.ellipse(mx, my, 10 + scatter(i) * 18, 16 + scatter(i * 5) * 34, 0, 0, 7)
      ctx.fill()
    }
  })
}

function backdrop(ctx) {
  fill(ctx, ['#7f9f63', '#50805a', '#2c5a4a', '#173529', '#0e211b'])
  glow(ctx, 1080, -40, 900, '255,240,170', 0.6)
  // Trees fading into the mist, layer by layer
  for (const [count, wide, tone, haze] of [[17, 26, ['#5f8c66', '#6d9a70', '#507a5b'], 0.22], [11, 50, ['#3a6650', '#477559', '#2d5443'], 0.17]]) {
    for (let i = 0; i < count; i++) trunk(ctx, ((i + 0.2 + scatter(i * 3 + wide) * 0.6) * W) / count, wide * (0.6 + scatter(i + wide) * 0.8), tone, i + wide)
    for (let i = 0; i < 90; i++) {
      const [x, y] = [scatter(i * 3 + wide) * W, scatter(i * 7 + wide) ** 1.7 * 520 - 30]
      ctx.fillStyle = i % 3 ? `rgba(38,78,50,${haze})` : `rgba(150,185,105,${haze * 0.7})`
      ctx.beginPath()
      ctx.ellipse(x, y, 60 + scatter(i) * 90, 24 + scatter(i * 5) * 34, 0, 0, 7)
      ctx.fill()
    }
    rect(ctx, gradient(ctx, 260, H, ['rgba(170,205,160,0)', `rgba(150,195,165,${haze})`, 'rgba(110,160,140,0.03)']), 0, 260, W, H - 260)
  }
  // A waterfall far away
  for (let i = 0; i < 70; i++) {
    const [x, y, long] = [702 + scatter(i * 3) * 76, 190 + scatter(i * 7) * 90, 560 + scatter(i * 11) * 180]
    rect(ctx, gradient(ctx, y, y + long, ['rgba(225,245,240,0)', 'rgba(225,245,240,0.11)', 'rgba(225,245,240,0.09)', 'rgba(225,245,240,0)']), x, y, 2 + scatter(i) * 9, long)
  }
  glow(ctx, 740, 900, 170, '215,240,235', 0.26)
  // The great trees that the branches belong to
  for (const [x, w, seed] of [[420, 120, 3], [1030, 150, 11], [1560, 128, 23]]) {
    rect(ctx, across(ctx, x - w, x + w * 1.3, ['rgba(5,15,10,0)', 'rgba(5,15,10,0.35)', 'rgba(5,15,10,0)']), x - w, 0, w * 2.3, H)
    trunk(ctx, x, w, ['#142319', '#3e4a2f', '#4b5534', '#2a3724', '#0f1b14'], seed, true)
  }
  for (const [x, w, slant] of [[980, 90, -260], [1180, 60, 170], [1330, 110, 330], [760, 50, -340]]) beam(ctx, x, -20, w, 980, slant, '255,240,175', 0.17)
  // Lianas between the trees, and hanging from above
  for (const [x0, y0, x1, y1, sag] of [[440, 90, 1010, 160, 130], [1050, 60, 1550, 120, 110], [0, 210, 400, 120, 90], [1580, 170, 1920, 90, 100], [460, 560, 1000, 520, 90], [1070, 560, 1530, 610, 100]]) {
    const points = Array.from({ length: 21 }, (_, i) => {
      const t = i / 20
      return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag]
    })
    stroke(ctx, '#14261a', 5, points)
    stroke(ctx, '#355234', 2.4, points.map(([x, y]) => [x, y - 1]))
    for (let i = 1; i < 20; i++) bunch(ctx, points[i][0], points[i][1] + 3, 2, 11, i + x0, ['#2b4e2b', '#38602f', '#214026'])
  }
  for (let i = 0; i < 26; i++) vine(ctx, scatter(i * 3 + 1) * W, -5, 60 + scatter(i * 7) * 210, i * 5, '#29482b', i % 3 === 0)
  // Leaves crowding in at the top and the foot
  const dim = ['#1f3f25', '#28502c', '#18331f', '#315c31']
  for (let i = 0; i < 150; i++) {
    const x = scatter(i * 3 + 5) * W
    leaf(ctx, x, scatter(i * 11) * 34 - 14, 34 + scatter(i) * 46, 0.5 + scatter(i * 7) * 2.1, dim[i % 4], 0.26)
  }
  for (let i = 0; i < 30; i++) fern(ctx, (i + scatter(i)) * 66, H - 40, 62 + scatter(i * 5) * 66, i * 7, dim)
  for (let i = 0; i < 90; i++) { // specks in the light
    const [x, y] = [scatter(i * 13) * W, scatter(i * 17) * H]
    glow(ctx, x, y, 7, '235,255,170', 0.2)
    disc(ctx, x, y, 1 + scatter(i) * 0.8, 'rgba(245,255,200,0.5)')
  }
  darken(ctx, '6,18,12', 0.26, 0.6)
}

export const jungle = {
  backdrop,
  floor: (ctx, p) => (p.w < 330 ? planks : branch)(ctx, p),
  ground,
  box(ctx, b) {
    softShadow(ctx, b.x + 3, b.y + b.h - 2, b.w - 2, 3, 5, 0.3)
    box(ctx, b)
  },
  lamp,
  stair,
  shaft,
  platform,
  gate,
  // Only for the frames of doors, and for what arenas of a player's own might have in them
  stairs: { tread: ['#8b6a40', '#cda36c'], side: ['#8f653b', '#3c2817'], edge: '#ecd09a', rail: '#b58a50', rope: true },
  escalator: { side: ['#6b5a3a', '#30281a'], glass: '200,235,160', rail: '#2a2013' },
  steel: ['#7c8238', '#c9c878', '#3f4a1e'],
  lift: '#b58651',
  door: '#9fa04a',
  around: { earth: '#3a291b', dark: '#1a120d', wall: '#2c3a22', edge: '#7fb04c' },
  wall(ctx, w, h) {
    rect(ctx, across(ctx, 0, w, ['#131f14', '#2f3a22', '#4b4a2c', '#33351f']), 0, 0, w, h)
    for (let x = 0; x < w; x += 6) {
      const points = Array.from({ length: 24 }, (_, i) => [x + Math.sin(i * 0.8 + x) * 5, (i * h) / 23])
      stroke(ctx, scatter(x) > 0.4 ? 'rgba(8,10,4,0.42)' : 'rgba(215,215,150,0.12)', 1.4 + scatter(x * 3) * 2.6, points)
    }
    grain(ctx, 0, 0, w, h, 0.9)
    for (let i = 0; i < h / 22; i++) bunch(ctx, w - 2 - scatter(i * 3) * 7, i * 22 + scatter(i) * 12, 3, 13, i * 5)
  },
}

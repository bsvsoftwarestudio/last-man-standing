// The eighties as they never quite were: a striped sun over a glowing grid, neon tubes, chrome,
// cassettes and boomboxes. The scenery is darker than the floors, so that players stand out.
import { CONFIG } from '../../config.js'
import { across, BACK, bolt, corners, darken, disc, fill, front, FRONT, glow, gradient, grain, inside, lip, polygon, rect, scatter, shade, stroke, topSurface } from '../draw.js'

const { width: W, height: H } = CONFIG.world

const PINK = '255,79,174'
const CYAN = '64,226,255'
const VIOLET = '164,120,255'
const AMBER = '255,190,84'
const RAINBOW = ['#ff4f6d', '#ff8a3c', '#ffd24a', '#3fe0b0', '#3fa9ff', '#a478ff']
const TUBES = [PINK, CYAN, VIOLET]
const HORIZON = 742

// Every storey has a colour of its own.
const tubeAt = (y) => TUBES[Math.round(y / 180) % TUBES.length]

// A lit neon tube: a halo, the coloured glass and its white core.
function tube(ctx, points, rgb, width = 3) {
  stroke(ctx, `rgba(${rgb},0.13)`, width * 5, points)
  stroke(ctx, `rgba(${rgb},0.28)`, width * 2.6, points)
  stroke(ctx, `rgb(${rgb})`, width, points)
  stroke(ctx, 'rgba(255,255,255,0.88)', width * 0.36, points)
}

// The shapes that were on every wallpaper and pencil case: triangles, squiggles, dots and crosses.
function shapes(ctx, area, seed, gap, alpha) {
  const count = Math.floor((area.w - 16) / gap)
  for (let i = 0; i < count; i++) {
    const x = area.x + 14 + i * gap + scatter(seed + i * 3) * gap * 0.35
    const y = area.y + area.h * (0.4 + scatter(seed + i * 7) * 0.25)
    const color = `rgba(${[PINK, CYAN, AMBER, VIOLET][Math.floor(scatter(seed + i * 11) * 4)]},${alpha})`
    const kind = Math.floor(scatter(seed + i * 5) * 4)
    if (kind === 0) stroke(ctx, color, 1.4, [[x - 3.4, y + 2.8], [x, y - 3], [x + 3.4, y + 2.8], [x - 3.4, y + 2.8]])
    else if (kind === 1) stroke(ctx, color, 1.6, [[x - 7, y + 1.6], [x - 4, y - 1.8], [x - 1, y + 1.6], [x + 2, y - 1.8], [x + 5, y + 1.6]])
    else if (kind === 2) for (let k = 0; k < 6; k++) disc(ctx, x - 4 + (k % 3) * 4, y - 1.8 + Math.floor(k / 3) * 3.8, 0.9, color)
    else for (const [dx, dy] of [[3, 0], [0, 3]]) stroke(ctx, color, 1.5, [[x - dx, y - dy], [x + dx, y + dy]])
  }
}

// A dark slab with a tube along its front.
function slab(ctx, p) {
  const f = front(p)
  const rgb = tubeAt(p.y)
  topSurface(ctx, p, ['#4d3a86', '#8f78cc'])
  inside(ctx, [[p.x + 3, p.y - BACK], [p.x + p.w - 3, p.y - BACK], [p.x + p.w, f.y], [p.x, f.y]], () => {
    for (let x = p.x + 20; x < p.x + p.w; x += 20) stroke(ctx, 'rgba(24,10,58,0.5)', 1, [[x + ((p.x + p.w / 2 - x) / p.w) * 6, p.y - BACK], [x, f.y]])
    rect(ctx, 'rgba(24,10,58,0.4)', p.x, p.y - 2.4, p.w, 0.9)
    rect(ctx, 'rgba(255,255,255,0.2)', p.x, p.y - 1.4, p.w, 0.8)
  })
  // Its light on whatever is behind and below
  rect(ctx, gradient(ctx, f.y + f.h, f.y + f.h + 26, [`rgba(${rgb},0.2)`, `rgba(${rgb},0)`]), f.x, f.y + f.h, f.w, 26)
  rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#3b2a72', '#22154a', '#140b30']), f.x, f.y, f.w, f.h, 2)
  shapes(ctx, { x: f.x, y: f.y + 1, w: f.w, h: f.h - 5 }, p.x + p.y, 27, 0.6)
  for (const x of [f.x, f.x + f.w - 5]) rect(ctx, across(ctx, x, x + 5, ['#e9eefc', '#8f97b8', '#4a4f70']), x, f.y, 5, f.h, 1.4) // chrome ends
  grain(ctx, f.x, f.y, f.w, f.h, 0.35)
  lip(ctx, p, '#fff0fb')
  tube(ctx, [[f.x + 8, f.y + f.h - 2.4], [f.x + f.w - 8, f.y + f.h - 2.4]], rgb, 2.4)
}

// Under the ground floor: a wall of loudspeakers with level meters between them.
function ground(ctx, p) {
  const f = front(p)
  topSurface(ctx, p, ['#3e2d74', '#8068bf'])
  inside(ctx, [[p.x, p.y - BACK], [p.x + p.w, p.y - BACK], [p.x + p.w, f.y], [p.x, f.y]], () => { // a dance floor
    for (let x = p.x, i = 0; x < p.x + p.w; x += 48, i++) {
      const rgb = [PINK, VIOLET, CYAN, AMBER][Math.floor(scatter(i * 5 + 2) * 4)]
      if (scatter(i * 3) > 0.35) rect(ctx, gradient(ctx, p.y - BACK, f.y, [`rgba(${rgb},0.25)`, `rgba(${rgb},0.7)`]), x + 1.6, p.y - BACK, 45, BACK + FRONT)
      rect(ctx, 'rgba(18,8,44,0.75)', x - 0.8, p.y - BACK, 1.8, BACK + FRONT)
    }
  })
  rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#2c1d5a', '#170d36', '#0b061d']), f.x, f.y, f.w, f.h)
  for (let x = f.x, i = 0; x < f.x + f.w; x += 96, i++) {
    rect(ctx, 'rgba(0,0,0,0.6)', x - 1, f.y, 2, f.h)
    const mid = f.y + 25
    if (i % 2) {
      for (let k = 0; k < 12; k++) {
        const high = 2 + Math.floor((0.5 + 0.5 * Math.sin(k * 0.9 + i * 1.7)) * 4 + scatter(k + i * 13) * 1.6)
        for (let n = 0; n < 6; n++) {
          rect(ctx, n < high ? (n > 4 ? '#ff4f6d' : n > 2 ? '#ffd24a' : '#3fe0b0') : 'rgba(255,255,255,0.07)', x + 13 + k * 6, f.y + 35 - n * 4.4, 4.6, 3, 0.6)
        }
      }
    } else {
      for (const cx of [x + 27, x + 69]) {
        disc(ctx, cx, mid, 16.4, '#05030e')
        disc(ctx, cx, mid, 15.2, '#8d92b4')
        disc(ctx, cx, mid, 13.6, '#17122c')
        for (const [r, tone] of [[11.6, '#2a2347'], [8.4, '#1c1735'], [5.4, '#3b3264']]) disc(ctx, cx, mid, r, tone)
        disc(ctx, cx - 1.6, mid - 1.8, 2, 'rgba(255,255,255,0.35)')
      }
      for (const [dx, dy] of [[7, 6], [89, 6], [48, 40]]) bolt(ctx, x + dx, f.y + dy, 1.1, '#a4a9c9')
    }
  }
  grain(ctx, f.x, f.y, f.w, f.h, 0.4)
  lip(ctx, p, '#fff0fb')
  tube(ctx, [[f.x, f.y + 4], [f.x + f.w, f.y + 4]], PINK, 2.2)
}

const REEL = '#f4ecff'

// A cassette standing on its long edge.
function cassette(ctx, b) {
  const f = front(b)
  const hue = RAINBOW[Math.floor(scatter(b.x * 3 + b.y) * RAINBOW.length)]
  topSurface(ctx, b, ['#4a4570', '#a8a2d0'], 2)
  rect(ctx, '#07050f', f.x - 0.6, f.y - 0.4, f.w + 1.2, f.h + 0.4, 2)
  rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#4a4570', '#2a2645', '#17142a']), f.x, f.y, f.w, f.h - 0.4, 1.8)
  // Its label, with lines to write on
  rect(ctx, '#f7f0df', f.x + 3.4, f.y + 1.8, f.w - 6.8, f.h - 7, 1.2)
  for (const [i, color] of [hue, shade(hue, 0.35)].entries()) rect(ctx, color, f.x + 3.4, f.y + 1.8 + i * 1.7, f.w - 6.8, 1.7)
  stroke(ctx, 'rgba(60,50,90,0.45)', 0.5, [[f.x + 7, f.y + 6.8], [f.x + f.w - 7, f.y + 6.8]])
  const mid = f.x + f.w / 2
  rect(ctx, '#100d1e', mid - 10, f.y + 5.6, 20, 5.6, 2.6)
  for (const [cx, wound] of [[mid - 6, 2.7], [mid + 6, 1.8]]) {
    disc(ctx, cx, f.y + 8.4, wound, '#6b3d22')
    disc(ctx, cx, f.y + 8.4, 1.3, REEL)
  }
  polygon(ctx, '#0f0c1c', [[mid - 11, f.y + f.h - 0.6], [mid - 9, f.y + f.h - 4], [mid + 9, f.y + f.h - 4], [mid + 11, f.y + f.h - 0.6]])
  for (const x of [f.x + 2, f.x + f.w - 2]) bolt(ctx, x, f.y + f.h - 2.4, 0.7, '#b9b5d6')
  rect(ctx, 'rgba(255,240,255,0.8)', b.x, f.y - 0.8, b.w, 1.3)
}

// A boombox: two loudspeakers, a tape deck, a tuner and an equalizer.
function boombox(ctx, b) {
  const f = front(b)
  topSurface(ctx, b, ['#5a6078', '#d5dbec'], 2)
  rect(ctx, '#07050f', f.x - 0.6, f.y - 0.4, f.w + 1.2, f.h + 0.4, 3)
  rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#f2f5ff', '#a9b0c8', '#5d6380']), f.x, f.y, f.w, f.h - 0.6, 2.6)
  rect(ctx, '#17142a', f.x + 2, f.y + 2, f.w - 4, 9.4, 1.4)
  rect(ctx, '#ffe9b0', f.x + 4, f.y + 3.4, f.w * 0.46, 3, 0.6) // tuner
  for (let x = f.x + 5; x < f.x + f.w * 0.46; x += 2.6) rect(ctx, '#7a5a2a', x, f.y + 4.8, 0.5, 1.6)
  rect(ctx, '#ff3b4e', f.x + 4 + f.w * 0.3, f.y + 3, 0.9, 3.8)
  for (let k = 0; k < 6; k++) rect(ctx, RAINBOW[k], f.x + 4 + k * 3.6, f.y + 8, 2.6, 1.8, 0.5) // buttons
  for (let k = 0; k < 5; k++) {
    const high = 2 + scatter(k * 3 + b.x) * 5
    rect(ctx, 'rgba(255,255,255,0.12)', f.x + f.w - 19 + k * 3.2, f.y + 3.2, 2.2, 7)
    rect(ctx, '#3fe0b0', f.x + f.w - 19 + k * 3.2, f.y + 10.2 - high, 2.2, high)
  }
  const y = f.y + 11.4 + (f.h - 12.4) / 2
  const r = Math.min(11, (f.h - 14) / 2, f.w / 4 - 1)
  for (const cx of [f.x + r + 2.4, f.x + f.w - r - 2.4]) {
    disc(ctx, cx, y, r + 0.6, '#07050f')
    disc(ctx, cx, y, r - 0.4, '#c5cbe0')
    disc(ctx, cx, y, r - 1.8, '#1a1630')
    ctx.lineWidth = 0.6
    ctx.strokeStyle = 'rgba(200,190,255,0.28)'
    for (const ring of [0.72, 0.52]) {
      ctx.beginPath()
      ctx.arc(cx, y, r * ring, 0, 7)
      ctx.stroke()
    }
    disc(ctx, cx, y, r * 0.32, '#ff4fae')
    disc(ctx, cx - 0.8, y - 0.9, r * 0.12, 'rgba(255,255,255,0.8)')
  }
  const mid = f.x + f.w / 2
  const wide = f.w - r * 4 - 7
  if (wide > 3) for (let k = 0; k < 4; k++) rect(ctx, k % 2 ? '#40e2ff' : '#ff4fae', mid - wide / 2, y - 7 + k * 4, wide, 2.2, 0.6)
  rect(ctx, 'rgba(255,255,255,0.9)', b.x, f.y - 0.8, b.w, 1.3)
}

function lamp(ctx, x, y) {
  const rgb = TUBES[(Math.round(y / 180) + 1) % TUBES.length]
  glow(ctx, x, y + 14, 105, rgb, 0.24)
  polygon(ctx, gradient(ctx, y, y + 95, [`rgba(${rgb},0.16)`, `rgba(${rgb},0)`]), [[x - 22, y + 6], [x + 22, y + 6], [x + 52, y + 95], [x - 52, y + 95]])
  rect(ctx, '#0a0618', x - 26, y - 1, 52, 5, 1.6)
  tube(ctx, [[x - 21, y + 6], [x + 21, y + 6]], rgb, 2.8)
}

// A chrome frame around a dark shaft, with chasing bulbs.
function shaft(ctx, { x, y, w, travel, loop }) {
  const [top, foot] = [y - 54, y + travel]
  const mid = x + w / 2
  const rgb = tubeAt(y + 90)
  rect(ctx, across(ctx, x, x + w, ['rgba(8,3,26,0.86)', 'rgba(24,10,60,0.62)', 'rgba(8,3,26,0.86)']), x, top, w, foot - top)
  inside(ctx, corners({ x: x + 7, y: top, w: w - 14, h: foot - top }), () => {
    for (let at = top + 6; at < foot; at += 20) rect(ctx, `rgba(${rgb},0.12)`, x, at, w, 1.4)
    for (const dx of [0.3, 0.5, 0.7]) rect(ctx, `rgba(${rgb},0.1)`, x + w * dx, top, 1.2, foot - top)
  })
  // Rails with bulbs, every third one lit
  for (const rail of [x, x + w - 7]) {
    rect(ctx, '#05030e', rail - 0.6, top, 8.2, foot - top)
    rect(ctx, across(ctx, rail, rail + 7, ['#5b608a', '#eef1ff', '#7a80a8', '#34385a']), rail, top, 7, foot - top)
    for (let at = top + 22, i = 0; at < foot - 4; at += 12, i++) {
      const lit = i % 3 === 0
      if (lit) disc(ctx, rail + 3.5, at, 4.6, `rgba(${rgb},0.35)`)
      disc(ctx, rail + 3.5, at, 2, lit ? '#ffffff' : `rgba(${rgb},0.75)`)
    }
  }
  // Arrowheads of light. A lift that only goes up has solid ones, all pointing the same way.
  for (let at = y + 34; at < foot - 14; at += loop ? 44 : 60) {
    stroke(ctx, `rgba(${rgb},0.2)`, 8, [[mid - 10, at + 6], [mid, at - 4], [mid + 10, at + 6]])
    stroke(ctx, `rgba(${rgb},0.75)`, 2.4, [[mid - 10, at + 6], [mid, at - 4], [mid + 10, at + 6]])
    if (loop) continue
    stroke(ctx, `rgba(${rgb},0.2)`, 8, [[mid - 10, at + 12], [mid, at + 22], [mid + 10, at + 12]])
    stroke(ctx, `rgba(${rgb},0.75)`, 2.4, [[mid - 10, at + 12], [mid, at + 22], [mid + 10, at + 12]])
  }
  // The head of the shaft: a chrome bar with a rainbow across it
  rect(ctx, '#05030e', x - 4, top - 2, w + 8, 17, 4)
  rect(ctx, gradient(ctx, top - 1, top + 13, ['#ffffff', '#9aa1c6', '#3d4168', '#8f96bb']), x - 3, top - 1, w + 6, 15, 3.4)
  RAINBOW.forEach((color, i) => rect(ctx, color, x + 8 + (i * (w - 16)) / 6, top + 4, (w - 16) / 6 + 0.4, 5))
}

function platform(ctx, x, y, w) {
  const mid = x + w / 2
  for (const [wide, alpha] of [[0.9, 0.2], [0.55, 0.3]]) polygon(ctx, gradient(ctx, y + 14, y + 31, [`rgba(${PINK},${alpha})`, `rgba(${PINK},0)`]), [[mid - (w * wide) / 2, y + 14], [mid + (w * wide) / 2, y + 14], [mid + w * wide * 0.36, y + 31], [mid - w * wide * 0.36, y + 31]])
  polygon(ctx, gradient(ctx, 0, y + FRONT, ['#6b5aa8', '#d9ccff']), [[x + 3, 0], [x + w - 3, 0], [x + w, y + FRONT], [x, y + FRONT]])
  for (let i = x + 10; i < x + w - 4; i += 10) stroke(ctx, 'rgba(30,14,70,0.45)', 1, [[i + ((mid - i) / w) * 6, 1], [i, y + 3]])
  rect(ctx, '#05030e', x - 0.6, y + FRONT, w + 1.2, 14, 3)
  rect(ctx, gradient(ctx, y + 4, y + 17, ['#f4f6ff', '#8d94ba', '#343860', '#7d84ab']), x, y + FRONT, w, 13, 2.6)
  tube(ctx, [[x + 9, y + 11], [x + w - 9, y + 11]], PINK, 2.6)
  rect(ctx, '#ffffff', x, y + FRONT - 0.9, w, 1.5)
}

// Smoked glass with the rainbow stripes of an old television logo.
function gate(ctx, w, h) {
  rect(ctx, '#05030e', 0, 0, w, h, 1.4)
  rect(ctx, across(ctx, 0, w, ['#eef1ff', '#8d94ba', '#454a72']), 0.8, 0, w - 1.6, h - 1)
  rect(ctx, gradient(ctx, 0, h, ['#3a2a78', '#1c1145', '#2c1b5c']), 2.4, 6, w - 4.8, h - 14, 1)
  inside(ctx, corners({ x: 2.4, y: 6, w: w - 4.8, h: h - 14 }), () => {
    RAINBOW.forEach((color, i) => polygon(ctx, color, [[0, h * 0.34 + i * 6 + 5], [w, h * 0.34 + i * 6 - 3], [w, h * 0.34 + i * 6 + 3], [0, h * 0.34 + i * 6 + 11]]))
    for (let y = 14; y < h; y += 46) polygon(ctx, 'rgba(255,255,255,0.13)', [[0, y + 14], [w, y], [w, y + 9], [0, y + 23]])
  })
  rect(ctx, '#ffffff', w / 2 - 1, h * 0.66, 2, 16, 1)
}

function sun(ctx, x, y, r) {
  glow(ctx, x, y, r * 2.3, '255,92,150', 0.42)
  glow(ctx, x, y + r * 0.4, r * 1.5, '255,170,90', 0.3)
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.clip()
  rect(ctx, gradient(ctx, y - r, y + r, ['#fff08a', '#ffc05c', '#ff7a66', '#f6418f', '#b32c9e']), x - r, y - r, r * 2, r * 2)
  // The dark stripes across it get thicker towards the horizon.
  for (let at = y - r * 0.12, i = 0; at < y + r; i++) {
    const cut = 4 + i * 2.7
    rect(ctx, '#4a1468', x - r, at, r * 2, cut)
    at += cut + Math.max(8, 31 - i * 2.4)
  }
  ctx.restore()
}

// A range of wire-frame mountains, as an old computer would draw them.
function mountains(ctx, x0, x1, tall, rgb, seed) {
  const step = 46
  const count = Math.ceil((x1 - x0) / step)
  const rows = 4
  const at = (i, k) => {
    const along = i / count
    const shape = Math.sin(Math.min(1, Math.max(0, along)) * Math.PI) ** 0.7
    const high = tall * shape * (0.35 + scatter(seed + i * 3) * 0.75)
    return [x0 + i * step + (scatter(seed + i * 5 + k) - 0.5) * (k && k < rows ? 18 : 0), HORIZON - high * (1 - (k / rows) ** 0.8) * (k && k < rows ? 0.8 + scatter(seed + i * 7 + k * 3) * 0.35 : 1)]
  }
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < rows; k++) {
      const [a, b, c, d] = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]
      for (const [n, face] of [[a, b, d], [b, c, d]].entries()) {
        const light = scatter(seed + i * 11 + k * 5 + n)
        polygon(ctx, shade('#241052', -0.45 + light * 0.4), face)
        ctx.lineJoin = 'round'
        ctx.lineWidth = 1.1
        ctx.strokeStyle = `rgba(${rgb},${0.24 + light * 0.2})`
        ctx.stroke()
      }
    }
  }
  const ridge = Array.from({ length: count + 1 }, (_, i) => at(i, 0))
  stroke(ctx, `rgba(${rgb},0.16)`, 7, ridge)
  stroke(ctx, `rgba(${rgb},0.6)`, 1.8, ridge)
}

function skyline(ctx, from, to, tallest, tone, seed, lit) {
  for (let x = from, i = 0; x < to; i++) {
    const w = 34 + scatter(seed + i * 3) * 44
    const near = 1 - Math.abs((x + w / 2 - (from + to) / 2) / ((to - from) / 2)) * 0.55
    const h = tallest * near * (0.4 + scatter(seed + i * 7) * 0.6)
    const y = HORIZON - h
    rect(ctx, gradient(ctx, y, HORIZON, [tone, shade(tone, -0.4)]), x, y, w - 3, h)
    rect(ctx, 'rgba(255,120,190,0.35)', x, y, w - 3, 1.4)
    const kind = Math.floor(scatter(seed + i * 11) * 4)
    if (kind === 0) stroke(ctx, tone, 2, [[x + w / 2, y], [x + w / 2, y - 26]])
    if (kind === 0) disc(ctx, x + w / 2, y - 27, 2, 'rgba(255,90,120,0.8)')
    if (kind === 1) polygon(ctx, tone, [[x, y + 1], [x + (w - 3) / 2, y - 18], [x + w - 3, y + 1]])
    if (kind === 2) rect(ctx, tone, x + 8, y - 11, w - 19, 12)
    for (let wy = y + 9; wy < HORIZON - 8; wy += 10) {
      for (let wx = x + 5; wx < x + w - 9; wx += 7.6) {
        const s = scatter(wx * 1.7 + wy * 3.1 + seed)
        if (s > 0.55) rect(ctx, `rgba(${s > 0.9 ? CYAN : s > 0.76 ? PINK : AMBER},${lit * (0.45 + s * 0.5)})`, wx, wy, 3.6, 4.6)
      }
    }
    x += w
  }
}

// Seen against the sunset, with a thin edge of its light.
function palm(ctx, x, foot, tall, bend, size) {
  const tip = [x + bend, foot - tall]
  const trunk = Array.from({ length: 22 }, (_, i) => {
    const t = i / 21
    return [x + bend * t * t, foot - tall * t]
  })
  trunk.forEach(([px, py], i) => {
    if (!i) return
    const [ax, ay] = trunk[i - 1]
    stroke(ctx, '#190a3a', size * (0.115 - i * 0.0026), [[ax, ay], [px, py]])
    stroke(ctx, `rgba(${PINK},0.75)`, 1.6, [[ax - size * 0.045 * Math.sign(bend || 1), ay], [px - size * 0.045 * Math.sign(bend || 1), py + 2]])
  })
  for (let i = 0; i < 11; i++) {
    const angle = -Math.PI * (0.02 + (i / 10) * 0.96) + (scatter(x + i) - 0.5) * 0.16
    const long = size * (0.82 + scatter(x + i * 3) * 0.3)
    const droop = size * (0.16 + Math.abs(Math.cos(angle)) * 0.42)
    const rib = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12
      return [tip[0] + Math.cos(angle) * long * t, tip[1] + Math.sin(angle) * long * 0.78 * t + droop * t * t]
    })
    stroke(ctx, '#190a3a', 3.4, rib)
    rib.forEach(([rx, ry], k) => {
      if (k < 1) return
      const leaf = size * 0.19 * Math.sin((k / 12) * Math.PI * 0.86 + 0.32)
      for (const way of [-1, 1]) stroke(ctx, '#190a3a', 3, [[rx, ry], [rx + Math.cos(angle) * leaf * 0.5 + way * 2.4, ry + leaf * (way > 0 ? 1 : 0.72)]])
    })
    stroke(ctx, `rgba(${i % 2 ? PINK : VIOLET},0.8)`, 1.6, rib.map(([rx, ry]) => [rx, ry - 1.6]))
  }
  for (const [dx, dy] of [[-5, 5], [4, 6], [0, 9]]) disc(ctx, tip[0] + dx, tip[1] + dy, size * 0.045, '#1b0a38')
}

function backdrop(ctx) {
  fill(ctx, ['#0b0626', '#1a0b45', '#3d1266', '#7a1f78', '#b83a78', '#2a0d4c', '#0d0524'])
  // Stars, more of them higher up, and a few that sparkle
  for (let i = 0; i < 430; i++) {
    const y = scatter(i * 7 + 1) ** 1.7 * 560
    disc(ctx, scatter(i * 3) * W, y, 0.5 + scatter(i * 11) ** 3 * 1.3, `rgba(255,235,255,${(1 - y / 620) * (0.25 + scatter(i * 5) * 0.6)})`)
  }
  for (let i = 0; i < 9; i++) {
    const [x, y] = [scatter(i * 17 + 5) * W, 30 + scatter(i * 23 + 2) * 300]
    glow(ctx, x, y, 16, '255,220,255', 0.5)
    for (const [dx, dy] of [[9, 0], [0, 9]]) stroke(ctx, 'rgba(255,245,255,0.6)', 0.9, [[x - dx, y - dy], [x + dx, y + dy]])
  }
  sun(ctx, W / 2, 500, 292)
  // Long thin clouds across it
  for (let i = 0; i < 16; i++) {
    const [x, y, w] = [scatter(i * 5 + 9) * W, 400 + scatter(i * 3 + 4) * 270, 120 + scatter(i * 7) * 300]
    rect(ctx, across(ctx, x - w / 2, x + w / 2, ['rgba(74,20,104,0)', `rgba(74,20,104,${0.35 + scatter(i) * 0.3})`, 'rgba(74,20,104,0)']), x - w / 2, y, w, 3 + scatter(i * 9) * 6, 3)
  }
  mountains(ctx, -80, 760, 250, CYAN, 3)
  mountains(ctx, 1160, 2010, 250, CYAN, 40)
  skyline(ctx, 330, 1590, 175, '#3a1764', 7, 0.35)
  skyline(ctx, 440, 1480, 118, '#1d0b42', 90, 0.65)

  // The grid, running off to the horizon
  rect(ctx, gradient(ctx, HORIZON, H, ['#4a1470', '#210a48', '#0d0524']), 0, HORIZON, W, H - HORIZON)
  glow(ctx, W / 2, HORIZON, 560, '255,110,170', 0.42)
  inside(ctx, corners({ x: 0, y: HORIZON, w: W, h: H - HORIZON }), () => {
    // The sun, mirrored
    for (let i = 0; i < 15; i++) rect(ctx, across(ctx, W / 2 - 250 + i * 9, W / 2 + 250 - i * 9, ['rgba(255,140,120,0)', `rgba(255,150,120,${0.34 - i * 0.02})`, 'rgba(255,140,120,0)']), W / 2 - 250 + i * 9, HORIZON + 5 + i * (5 + i * 0.7), 500 - i * 18, 3 + i * 0.35)
    for (const [width, alpha] of [[6, 0.13], [1.6, 0.62]]) {
      for (let i = -30; i <= 30; i++) stroke(ctx, `rgba(${PINK},${alpha})`, width, [[W / 2 + i * 24, HORIZON], [W / 2 + i * 210, H + 40]])
      for (let k = 0; k < 14; k++) {
        const y = HORIZON + ((k / 13) ** 2.1) * (H - HORIZON + 20)
        stroke(ctx, `rgba(${PINK},${alpha * (0.45 + (k / 13) * 0.55)})`, width, [[0, y], [W, y]])
      }
    }
  })
  tube(ctx, [[0, HORIZON], [W, HORIZON]], PINK, 2)
  for (const [x, tall, bend, size] of [[70, 470, 60, 150], [205, 350, -36, 118], [330, 260, 30, 88], [1850, 480, -64, 152], [1716, 340, 40, 116], [1596, 250, -26, 86]]) palm(ctx, x, 1040, tall, bend, size)

  // Frames of neon hanging in the sky
  const frame = (x, y, r, rgb, turn) => tube(ctx, [0, 1, 2, 0].map((k) => [x + Math.sin(turn + (k * Math.PI * 2) / 3) * r, y - Math.cos(turn + (k * Math.PI * 2) / 3) * r]), rgb, 2.6)
  ctx.globalAlpha = 0.5
  frame(420, 232, 74, CYAN, 0)
  frame(440, 246, 74, PINK, 0)
  frame(1500, 226, 74, PINK, Math.PI)
  frame(1480, 212, 74, CYAN, Math.PI)
  ctx.globalAlpha = 1

  darken(ctx, '12,4,34', 0.26, 0.56)
  // The lines of an old screen
  for (let y = 0; y < H; y += 4) rect(ctx, 'rgba(6,0,20,0.13)', 0, y, W, 1.4)
}

export const retro = {
  backdrop,
  floor: slab,
  ground,
  box: (ctx, b) => (b.h <= 30 ? cassette : boombox)(ctx, b),
  lamp,
  shaft,
  platform,
  gate,
  stairs: { tread: ['#4d3a86', '#a08bdc'], side: ['#5a479a', '#1c1145'], edge: '#fff0fb', rail: '#ff4fae' }, // for levels people make
  escalator: { side: ['#6a55b0', '#1c1145'], glass: '255,120,205', rail: '#2ec9e8' },
  steel: ['#7a80a8', '#eef1ff', '#34385a'],
  lift: '#8d94ba',
  door: '#5a479a',
  around: { earth: '#170d36', dark: '#0b061d', wall: '#22154a', edge: '#ff4fae' },
}

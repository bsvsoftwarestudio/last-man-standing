// A station in orbit: pale hull panels, light strips and lifts that ride on a beam.
import { CONFIG } from '../../config.js'
import { across, BACK, bolt, corners, darken, disc, fill, front, FRONT, glow, gradient, grain, inside, lip, polygon, rect, scatter, shade, stroke, topSurface } from '../draw.js'

const { width: W, height: H } = CONFIG.world

const CYAN = '95,225,255'

function strip(ctx, x, y, w, h, rgb = CYAN) {
  rect(ctx, `rgba(${rgb},0.22)`, x - 2, y - 2.5, w + 4, h + 5, 3)
  rect(ctx, '#0a1019', x - 0.8, y - 0.8, w + 1.6, h + 1.6, 1.5)
  rect(ctx, `rgb(${rgb})`, x, y, w, h, 1)
  rect(ctx, 'rgba(255,255,255,0.75)', x + 0.6, y + h * 0.3, w - 1.2, h * 0.35, 0.5)
}

// Hull plates, bolted side by side, with a light strip here and there.
function hull(ctx, p) {
  const f = front(p)
  topSurface(ctx, p, ['#66718a', '#b9c4d8'])
  inside(ctx, [[p.x + 3, p.y - BACK], [p.x + p.w - 3, p.y - BACK], [p.x + p.w, f.y], [p.x, f.y]], () => {
    for (let x = p.x + 30; x < p.x + p.w; x += 30) stroke(ctx, 'rgba(20,28,46,0.45)', 1, [[x + ((p.x + p.w / 2 - x) / p.w) * 5, p.y - BACK], [x, f.y]])
    rect(ctx, 'rgba(255,255,255,0.16)', p.x, p.y - 1.5, p.w, 1.4)
  })
  rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#a5b0c6', '#66718b', '#333c52']), f.x, f.y, f.w, f.h, 2)
  const count = Math.max(1, Math.round(f.w / 74))
  const w = f.w / count
  for (let i = 0; i < count; i++) {
    const x = f.x + i * w
    const kind = Math.floor(scatter(i * 7 + p.x + p.y) * 4)
    rect(ctx, 'rgba(8,12,22,0.7)', x + w - 1, f.y, 1.6, f.h)
    rect(ctx, 'rgba(255,255,255,0.28)', x + 0.8, f.y + 1, 1, f.h - 2)
    if (kind === 0) strip(ctx, x + 12, f.y + 6.4, w - 24, 3)
    else if (kind === 1) {
      rect(ctx, '#1a2132', x + 10, f.y + 4.6, w - 20, 7.4, 1.5)
      for (let k = x + 13; k < x + w - 12; k += 4) rect(ctx, 'rgba(170,190,220,0.4)', k, f.y + 5.6, 1.4, 5.4)
    } else {
      rect(ctx, 'rgba(12,18,32,0.3)', x + 7, f.y + 4, w - 14, 8, 1.5)
      rect(ctx, 'rgba(255,255,255,0.16)', x + 7, f.y + 11.4, w - 14, 0.9)
      if (kind === 2) for (let k = 0; k < 3; k++) polygon(ctx, 'rgba(255,170,60,0.75)', [[x + 12 + k * 6, f.y + 10], [x + 15 + k * 6, f.y + 6], [x + 18 + k * 6, f.y + 6], [x + 15 + k * 6, f.y + 10]])
    }
    for (const dx of [4, w - 5]) bolt(ctx, x + dx, f.y + f.h - 3.6, 0.9, '#c9d3e6')
  }
  grain(ctx, f.x, f.y, f.w, f.h, 0.4)
  lip(ctx, p, '#eaf6ff')
}

function ground(ctx, p) {
  const f = front(p)
  topSurface(ctx, p, ['#4c5872', '#93a0b8'])
  rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#5f6b86', '#2f384e', '#181e2d']), f.x, f.y, f.w, f.h)
  for (let x = f.x, i = 0; x < f.x + f.w; x += 96, i++) {
    rect(ctx, '#0b101b', x - 1, f.y, 2.4, f.h)
    rect(ctx, 'rgba(255,255,255,0.12)', x + 1.4, f.y, 1, f.h)
    if (i % 2) {
      rect(ctx, '#0d121d', x + 12, f.y + 13, 72, 20, 3)
      for (const [k, tone] of [[0, '#7d8ba6'], [1, '#b5763c'], [2, '#5d6c88']]) {
        rect(ctx, gradient(ctx, f.y + 14 + k * 6, f.y + 19 + k * 6, [shade(tone, 0.3), shade(tone, -0.45)]), x + 13, f.y + 15 + k * 6, 70, 4.4, 2)
      }
      for (const dx of [28, 62]) rect(ctx, '#39445c', x + dx, f.y + 13, 5, 20, 1)
    } else {
      strip(ctx, x + 18, f.y + 16, 60, 3.4)
      rect(ctx, 'rgba(0,0,0,0.3)', x + 12, f.y + 26, 72, 9, 2)
    }
    for (const dx of [6, 90]) bolt(ctx, x + dx, f.y + 7, 1.3, '#aab6cc')
  }
  grain(ctx, f.x, f.y, f.w, f.h, 0.5)
  lip(ctx, p, '#dff2ff')
}

// A cargo case: ribbed, with corner guards and a lit lock.
function box(ctx, b) {
  const f = front(b)
  const low = b.h <= 30
  const tone = low ? '#c9793a' : '#5c86b8'
  topSurface(ctx, b, [shade(tone, -0.1), shade(tone, 0.4)], 2)
  rect(ctx, '#0b0f18', f.x - 0.6, f.y, f.w + 1.2, f.h, 2)
  rect(ctx, gradient(ctx, f.y, f.y + f.h, [shade(tone, 0.22), tone, shade(tone, -0.5)]), f.x, f.y, f.w, f.h - 0.6, 2)
  for (let x = f.x + 10; x < f.x + f.w - 8; x += 7) {
    rect(ctx, 'rgba(0,0,0,0.24)', x, f.y + 4, 3, f.h - 8, 1)
    rect(ctx, 'rgba(255,255,255,0.22)', x + 3, f.y + 4, 0.9, f.h - 8)
  }
  for (const x of [f.x, f.x + f.w - 7]) {
    for (const y of [f.y, f.y + f.h - 6.6]) {
      rect(ctx, '#d5ddea', x, y, 7, 6, 1.4)
      rect(ctx, 'rgba(0,0,0,0.28)', x, y + 4.4, 7, 1.6, 1)
      disc(ctx, x + 3.5, y + 2.8, 0.9, '#48536a')
    }
  }
  const mid = f.x + f.w / 2
  const h = low ? 7 : 12
  rect(ctx, '#0d131f', mid - 9, f.y + f.h / 2 - h / 2, 18, h, 2)
  strip(ctx, mid - 6, f.y + f.h / 2 - 1.2, 12, 2.4, low ? '255,200,90' : '120,255,190')
  grain(ctx, f.x, f.y, f.w, f.h, 0.5)
  rect(ctx, 'rgba(255,255,255,0.6)', b.x, f.y - 0.7, b.w, 1.2)
}

function lamp(ctx, x, y) {
  glow(ctx, x, y + 12, 120, '150,215,255', 0.26)
  polygon(ctx, gradient(ctx, y, y + 110, ['rgba(170,225,255,0.15)', 'rgba(170,225,255,0)']), [[x - 20, y + 5], [x + 20, y + 5], [x + 58, y + 110], [x - 58, y + 110]])
  rect(ctx, '#0b0f18', x - 24, y - 1, 48, 7, 2.5)
  rect(ctx, '#8794ad', x - 23, y - 1, 46, 3, 1)
  rect(ctx, '#f0fbff', x - 19, y + 2.4, 38, 2.6, 1.2)
}

// No cables: a beam of light between two emitters.
function shaft(ctx, { x, y, w, travel, loop }) {
  const [top, foot] = [y - 54, y + travel]
  const mid = x + w / 2
  rect(ctx, across(ctx, x, x + w, ['rgba(4,8,18,0.7)', 'rgba(8,20,38,0.45)', 'rgba(4,8,18,0.7)']), x, top, w, foot - top)
  rect(ctx, across(ctx, x + 6, x + w - 6, [`rgba(${CYAN},0)`, `rgba(${CYAN},0.15)`, `rgba(${CYAN},0.3)`, `rgba(${CYAN},0.15)`, `rgba(${CYAN},0)`]), x + 6, top, w - 12, foot - top)
  for (let at = top + 22; at < foot - 6; at += 22) {
    ctx.strokeStyle = `rgba(${CYAN},0.2)`
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(mid, at, w * 0.36, 3.4, 0, 0, 7)
    ctx.stroke()
  }
  for (const [rail, inner] of [[x, x + 5], [x + w - 6, x + w - 7]]) {
    rect(ctx, across(ctx, rail, rail + 6, ['#333d53', '#aab7cd', '#4d5971']), rail, top, 6, foot - top)
    rect(ctx, `rgba(${CYAN},0.75)`, inner, top + 14, 1.6, foot - top - 18)
    for (let at = top + 28; at < foot; at += 45) rect(ctx, '#1b2334', rail, at, 6, 4)
  }
  if (loop) {
    // Arrows show that it only goes up.
    for (let at = y + 40; at < foot - 20; at += 60) {
      stroke(ctx, `rgba(${CYAN},0.22)`, 9, [[mid - 12, at + 7], [mid, at - 5], [mid + 12, at + 7]])
      stroke(ctx, 'rgba(215,248,255,0.62)', 3, [[mid - 12, at + 7], [mid, at - 5], [mid + 12, at + 7]])
    }
  }
  rect(ctx, '#0a0e17', x - 4, top - 3, w + 8, 17, 4)
  rect(ctx, gradient(ctx, top - 2, top + 12, ['#d5deec', '#6f7c96', '#39445b']), x - 3, top - 2, w + 6, 14, 3.4)
  strip(ctx, x + 12, top + 8, w - 24, 3)
}

function platform(ctx, x, y, w) {
  const mid = x + w / 2
  // What it floats on
  for (const [wide, alpha] of [[0.8, 0.2], [0.5, 0.35], [0.26, 0.6]]) polygon(ctx, gradient(ctx, y + 15, y + 31, [`rgba(${CYAN},${alpha})`, `rgba(${CYAN},0)`]), [[mid - (w * wide) / 2, y + 15], [mid + (w * wide) / 2, y + 15], [mid + w * wide * 0.3, y + 31], [mid - w * wide * 0.3, y + 31]])
  polygon(ctx, '#0a0e17', [[x - 0.6, y + FRONT], [x + w + 0.6, y + FRONT], [x + w - 7, y + 18], [x + 7, y + 18]])
  polygon(ctx, gradient(ctx, y + 4, y + 17, ['#e3eaf5', '#8a97b0', '#3d485f']), [[x, y + FRONT], [x + w, y + FRONT], [x + w - 7.6, y + 17], [x + 7.6, y + 17]])
  polygon(ctx, gradient(ctx, 0, y + FRONT, ['#6d7993', '#cbd5e6']), [[x + 3, 0], [x + w - 3, 0], [x + w, y + FRONT], [x, y + FRONT]])
  for (let i = x + 10; i < x + w - 6; i += 10) stroke(ctx, 'rgba(20,28,46,0.4)', 1, [[i + ((mid - i) / w) * 5, 1], [i, y + 3]])
  strip(ctx, x + 14, y + 8.4, w - 28, 3)
  for (const cx of [x + 8, x + w - 8]) disc(ctx, cx, y + 9.6, 1.8, '#ffc65a')
  rect(ctx, '#ffffff', x, y + FRONT - 0.9, w, 1.4)
}

// A hatch with a warning band across its middle.
function gate(ctx, w, h) {
  rect(ctx, '#0a0e17', 0, 0, w, h, 1)
  rect(ctx, across(ctx, 0, w, ['#e2e9f4', '#9aa7bf', '#4a566e']), 0.8, 0, w - 1.6, h - 1)
  for (let y = 10; y < h - 12; y += 30) {
    rect(ctx, 'rgba(10,16,30,0.42)', 2.4, y, w - 4.8, 22, 1.4)
    rect(ctx, 'rgba(255,255,255,0.35)', 2.4, y + 21.4, w - 4.8, 1)
  }
  inside(ctx, corners({ x: 0.8, y: h / 2 - 12, w: w - 1.6, h: 24 }), () => {
    rect(ctx, '#f0a033', 0, h / 2 - 12, w, 24)
    for (let y = h / 2 - 22; y < h / 2 + 14; y += 9) polygon(ctx, '#1b1d26', [[0, y + 9], [w, y], [w, y + 4.5], [0, y + 13.5]])
  })
}

function planet(ctx, x, y, r) {
  glow(ctx, x, y, r * 1.22, '110,175,255', 0.55)
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.clip()
  rect(ctx, gradient(ctx, y - r, y + r, ['#4a7fae', '#2f6796', '#1d4a78', '#143357']), x - r, y - r, r * 2, r * 2)
  for (let i = 0; i < 26; i++) { // land
    const [cx, cy] = [x + (scatter(i * 3 + 1) - 0.5) * r * 1.9, y + (scatter(i * 7 + 2) - 0.5) * r * 1.8]
    const size = r * (0.06 + scatter(i) * 0.15)
    const shape = Array.from({ length: 13 }, (_, k) => {
      const reach = size * (0.4 + scatter(i * 13 + k) * 1.1)
      return [cx + Math.cos((k / 13) * 6.283) * reach * 1.5, cy + Math.sin((k / 13) * 6.283) * reach]
    })
    // Through the middles of the sides, so that coasts are round
    ctx.fillStyle = i % 3 ? 'rgba(92,132,92,0.8)' : 'rgba(150,136,92,0.75)'
    ctx.beginPath()
    shape.forEach(([ax, ay], k) => {
      const [bx, by] = shape[(k + 1) % shape.length]
      if (!k) ctx.moveTo((shape.at(-1)[0] + ax) / 2, (shape.at(-1)[1] + ay) / 2)
      ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2)
    })
    ctx.fill()
  }
  for (let i = 0; i < 60; i++) { // clouds
    ctx.fillStyle = `rgba(235,245,255,${0.08 + scatter(i) * 0.17})`
    ctx.beginPath()
    ctx.ellipse(x + (scatter(i * 5) - 0.5) * r * 2, y + (scatter(i * 11) - 0.5) * r * 2, r * (0.1 + scatter(i * 3) * 0.26), r * (0.012 + scatter(i * 9) * 0.03), -0.25, 0, 7)
    ctx.fill()
  }
  // Night on the far side
  const night = ctx.createRadialGradient(x - r * 0.5, y - r * 0.55, r * 0.35, x - r * 0.25, y - r * 0.25, r * 1.45)
  night.addColorStop(0, 'rgba(4,8,20,0)')
  night.addColorStop(0.6, 'rgba(4,8,20,0.55)')
  night.addColorStop(1, 'rgba(4,8,20,0.95)')
  rect(ctx, night, x - r, y - r, r * 2, r * 2)
  ctx.restore()
}

function sky(ctx) {
  fill(ctx, ['#0a0d22', '#121538', '#171236', '#0a0c20'])
  for (const [x, y, r, rgb, strength] of [[420, 260, 480, '120,60,170', 0.42], [760, 420, 420, '50,90,190', 0.34], [240, 620, 380, '190,70,130', 0.24], [1250, 160, 460, '60,130,190', 0.26], [980, 760, 420, '110,60,170', 0.26]]) glow(ctx, x, y, r, rgb, strength)
  for (let i = 0; i < 70; i++) glow(ctx, 150 + i * 17 + scatter(i) * 90, 640 - i * 7 + (scatter(i * 3) - 0.5) * 190, 40 + scatter(i * 7) * 80, i % 2 ? '190,170,255' : '255,190,215', 0.05)
  for (let i = 0; i < 620; i++) disc(ctx, scatter(i * 3) * W, scatter(i * 7 + 1) * H, 0.4 + scatter(i * 11) ** 4 * 1.6, `rgba(${i % 5 ? '225,235,255' : '255,220,180'},${0.3 + scatter(i * 5) * 0.6})`)
  for (let i = 0; i < 12; i++) {
    const [x, y] = [scatter(i * 17 + 3) * W, scatter(i * 23 + 5) * H * 0.8]
    glow(ctx, x, y, 14, '200,225,255', 0.6)
    for (const [dx, dy] of [[7, 0], [0, 7]]) stroke(ctx, 'rgba(235,245,255,0.5)', 0.8, [[x - dx, y - dy], [x + dx, y + dy]])
  }
  planet(ctx, 1400, 560, 330)
  // A small moon and a far-off ship
  disc(ctx, 560, 235, 44, '#8f8da0')
  for (let i = 0; i < 9; i++) disc(ctx, 560 + (scatter(i) - 0.5) * 60, 235 + (scatter(i * 3) - 0.5) * 60, 3 + scatter(i * 5) * 6, 'rgba(60,58,80,0.35)')
  disc(ctx, 572, 247, 44, 'rgba(10,10,30,0.55)')
}

// Great windows onto space, held by the ribs of the station.
function backdrop(ctx) {
  sky(ctx)
  const ribs = [0, 318, 640, 960, 1280, 1602, 1920]
  for (let i = 0; i + 1 < ribs.length; i++) { // reflections in the glass
    const [l, r] = [ribs[i], ribs[i + 1]]
    polygon(ctx, 'rgba(170,205,255,0.035)', [[l + 60, 0], [l + 150, 0], [r - 140, H], [r - 230, H]])
    polygon(ctx, 'rgba(170,205,255,0.03)', [[l + 175, 0], [l + 200, 0], [r - 90, H], [r - 115, H]])
  }
  const beamAt = (y, h) => {
    rect(ctx, 'rgba(0,0,0,0.45)', 0, y + h, W, 7)
    rect(ctx, gradient(ctx, y, y + h, ['#343e57', '#232b40', '#141a29']), 0, y, W, h)
    rect(ctx, 'rgba(180,205,245,0.18)', 0, y, W, 1.5)
    for (let x = 12; x < W; x += 34) bolt(ctx, x, y + h - 6, 1.2, '#4b5672')
  }
  for (const [y, h] of [[-4, 40], [352, 26], [712, 26], [980, 60]]) beamAt(y, h)
  for (const x of ribs) {
    const w = 46
    rect(ctx, 'rgba(0,0,0,0.4)', x - w / 2 - 6, 0, w + 14, H)
    rect(ctx, across(ctx, x - w / 2, x + w / 2, ['#151b2b', '#38435e', '#2a3349', '#121725']), x - w / 2, 0, w, H)
    for (let y = 30; y < H; y += 90) {
      rect(ctx, 'rgba(6,9,18,0.55)', x - 13, y, 26, 62, 5)
      rect(ctx, 'rgba(170,195,240,0.12)', x - 13, y + 61, 26, 1.2)
      if (scatter(x + y) > 0.55) rect(ctx, 'rgba(95,200,240,0.34)', x - 2, y + 12, 4, 38, 2)
      else for (let k = 0; k < 4; k++) rect(ctx, 'rgba(130,150,190,0.16)', x - 8, y + 12 + k * 11, 16, 4, 1)
    }
  }
  // Consoles seen through a haze along the floor
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 210
    rect(ctx, '#111726', x, 955, 120, 80, 5)
    rect(ctx, 'rgba(80,170,215,0.24)', x + 9, 964, 62, 26, 3)
    stroke(ctx, 'rgba(150,235,255,0.35)', 1.2, Array.from({ length: 9 }, (_, k) => [x + 13 + k * 6.6, 977 + Math.sin(k * 1.4 + i) * 7]))
    for (let k = 0; k < 8; k++) disc(ctx, x + 82 + (k % 4) * 9, 970 + Math.floor(k / 4) * 11, 2, ['rgba(255,150,80,0.4)', 'rgba(110,230,170,0.35)', 'rgba(120,180,255,0.35)'][Math.floor(scatter(k + i * 5) * 3)])
  }
  darken(ctx, '6,8,20', 0.2, 0.5)
}

export const space = {
  backdrop,
  floor: hull,
  ground,
  box,
  lamp,
  shaft,
  platform,
  gate,
  stairs: { tread: ['#66718a', '#c3cee1'], side: ['#8f9bb3', '#363f56'], edge: '#eaf6ff', rail: '#a9b6cd' },
  escalator: { side: ['#75829c', '#262e42'], glass: '130,215,255', rail: '#1a2030' },
  steel: ['#66728c', '#c6d0e2', '#2a3349'],
  lift: '#8a97b0',
  door: '#9aa7bf',
  around: { earth: '#1a2030', dark: '#0b0f19', wall: '#2b344a', edge: '#8fdcff' },
}

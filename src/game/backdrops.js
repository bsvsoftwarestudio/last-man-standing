// The scenery behind each arena. It stays darker and duller than anything that matters in play,
// so that players, bullets and items stand out against it.
import { CONFIG } from '../config.js'
import { across, bolt, disc, glow, gradient, grain, inside, line, polygon, rect, scatter, shade, stroke } from './draw.js'

const { width: W, height: H } = CONFIG.world

const fill = (ctx, colors) => rect(ctx, gradient(ctx, 0, H, colors), 0, 0, W, H)

function darken(ctx, rgb, middle, edge) {
  const g = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 1150)
  g.addColorStop(0, `rgba(${rgb},${middle})`)
  g.addColorStop(1, `rgba(${rgb},${edge})`)
  rect(ctx, g, 0, 0, W, H)
}

// Light falling at a slant, as through a window.
function beam(ctx, x, y, w, long, slant, rgb, strength) {
  const g = ctx.createLinearGradient(x, y, x + slant, y + long)
  g.addColorStop(0, `rgba(${rgb},${strength})`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  polygon(ctx, g, [[x, y], [x + w, y], [x + w + slant * 1.25, y + long], [x + slant * 0.8, y + long]])
}

// A round pipe with couplings; upright, or along the wall.
function pipe(ctx, x, y, long, thick, colors, upright) {
  ctx.save()
  ctx.translate(x, y)
  if (!upright) {
    ctx.rotate(-Math.PI / 2)
    ctx.scale(-1, 1)
  }
  rect(ctx, 'rgba(0,0,0,0.3)', thick * 0.5, 0, thick, long)
  rect(ctx, across(ctx, 0, thick, colors), 0, 0, thick, long)
  for (let at = 40; at < long; at += 190) {
    rect(ctx, 'rgba(0,0,0,0.35)', -3, at + 3, thick + 6, 15, 2)
    rect(ctx, across(ctx, -3, thick + 3, colors), -3, at, thick + 6, 14, 2)
    rect(ctx, 'rgba(255,255,255,0.10)', -3, at, thick + 6, 1.5)
  }
  ctx.restore()
}

function foundry(ctx) {
  fill(ctx, ['#26344e', '#1c2740', '#1a1c2c', '#2b1d20'])
  // Brickwork
  for (let row = 0, y = 0; y < H; row++, y += 15) {
    for (let x = row % 2 ? -18 : 0; x < W; x += 36) {
      const tone = scatter(x * 1.3 + y * 7.1)
      rect(ctx, tone > 0.5 ? `rgba(150,175,225,${(tone - 0.5) * 0.11})` : `rgba(0,0,0,${(0.5 - tone) * 0.24})`, x + 1, y + 1, 34, 13)
    }
  }
  grain(ctx, 0, 0, W, H, 0.45)
  for (let i = 0; i < 26; i++) { // soot and damp running down
    const x = scatter(i * 3) * W
    const y = scatter(i * 7) * 700
    const w = 20 + scatter(i) * 60
    rect(ctx, gradient(ctx, y, y + 330, ['rgba(0,0,0,0.22)', 'rgba(0,0,0,0)']), x, y, w, 330)
  }
  // Tall factory windows
  for (let x = 118; x < W; x += 340) {
    for (const y of [40, 400]) {
      glow(ctx, x + 60, y + 130, 250, '110,170,245', 0.2)
      const arch = [[x, y + 270], [x, y + 40], [x + 14, y + 14], [x + 42, y], [x + 78, y], [x + 106, y + 14], [x + 120, y + 40], [x + 120, y + 270]]
      polygon(ctx, '#10182a', arch.map(([px, py]) => [x + 60 + (px - x - 60) * 1.13, y + 135 + (py - y - 135) * 1.06]))
      inside(ctx, arch, () => {
        rect(ctx, gradient(ctx, y, y + 270, ['#6d96c6', '#43689c', '#2a4470']), x, y, 120, 270)
        for (let row = 0; row < 8; row++) {
          for (let k = 0; k < 4; k++) {
            const t = scatter(x + row * 17 + k * 5 + y)
            rect(ctx, t > 0.86 ? 'rgba(12,20,36,0.75)' : `rgba(200,225,255,${t * 0.2})`, x + k * 30, y + row * 34, 30, 34)
          }
        }
        polygon(ctx, 'rgba(255,255,255,0.09)', [[x + 10, y], [x + 50, y], [x - 30, y + 270], [x - 70, y + 270]])
        polygon(ctx, 'rgba(255,255,255,0.07)', [[x + 90, y], [x + 110, y], [x + 30, y + 270], [x + 10, y + 270]])
        for (let k = 1; k < 4; k++) rect(ctx, '#131c30', x + k * 30 - 1.5, y, 3, 270)
        for (let row = 1; row < 8; row++) rect(ctx, '#131c30', x, y + row * 34 - 1.5, 120, 3)
      })
      rect(ctx, gradient(ctx, y + 270, y + 284, ['#4a5b7e', '#222c44']), x - 12, y + 272, 144, 12, 2)
      beam(ctx, x, y + 20, 120, 520, 210, '150,195,255', 0.09)
    }
  }
  // Riveted columns
  for (let x = 22; x < W; x += 340) {
    rect(ctx, 'rgba(0,0,0,0.35)', x + 10, 0, 44, H)
    rect(ctx, across(ctx, x, x + 44, ['#141b2d', '#3b4b6e', '#2a3754', '#10172a']), x, 0, 44, H)
    rect(ctx, 'rgba(0,0,0,0.35)', x + 11, 0, 3, H)
    rect(ctx, 'rgba(0,0,0,0.35)', x + 30, 0, 3, H)
    for (let y = 14; y < H; y += 32) for (const dx of [6, 38]) bolt(ctx, x + dx, y, 2, '#465779')
    for (let y = 172; y < H; y += 180) {
      rect(ctx, '#11182a', x - 7, y - 1, 58, 20, 2)
      rect(ctx, gradient(ctx, y, y + 18, ['#4c5e85', '#25304c']), x - 6, y, 56, 17, 2)
    }
  }
  // Pipes, a duct and gauges
  pipe(ctx, 286, 0, H, 15, ['#23283a', '#5a6480', '#1b2030'], true)
  pipe(ctx, 308, 0, H, 9, ['#3a2620', '#8a5a46', '#2a1a16'], true)
  pipe(ctx, 1306, 0, H, 18, ['#23283a', '#5a6480', '#1b2030'], true)
  pipe(ctx, 1646, 0, H, 11, ['#3a2620', '#8a5a46', '#2a1a16'], true)
  pipe(ctx, 0, 352, W, 13, ['#222a3e', '#56627f', '#1a2032'], false)
  pipe(ctx, 0, 742, W, 17, ['#33241f', '#74503f', '#241815'], false)
  for (const [x, y] of [[640, 742], [1140, 352], [1500, 742], [420, 352]]) {
    disc(ctx, x + 2, y + 5, 17, 'rgba(0,0,0,0.4)')
    disc(ctx, x, y, 16, '#7b8499')
    disc(ctx, x, y, 13, '#c6cbd2')
    for (let k = 0; k < 9; k++) {
      const a = 2.4 + k * 0.58
      stroke(ctx, '#33394a', 1, [[x + Math.cos(a) * 9, y + Math.sin(a) * 9], [x + Math.cos(a) * 12, y + Math.sin(a) * 12]])
    }
    stroke(ctx, '#a5242a', 1.6, [[x, y], [x + 8 * Math.cos(x), y + 8 * Math.sin(x)]])
  }
  // The furnaces below light up the hall from beneath.
  for (const x of [180, 860, 1240, 1760]) {
    glow(ctx, x, H - 40, 380, '255,110,40', 0.24)
    rect(ctx, '#17131a', x - 74, H - 190, 148, 160, 10)
    rect(ctx, gradient(ctx, H - 190, H - 40, ['#3b3440', '#1f1a24']), x - 70, H - 186, 140, 156, 8)
    for (const dx of [-60, 60]) for (let y = H - 176; y < H - 50; y += 22) bolt(ctx, x + dx, y, 2, '#57505e')
    rect(ctx, '#0e0a0c', x - 44, H - 142, 88, 62, 30)
    rect(ctx, gradient(ctx, H - 138, H - 84, ['#8a2c12', '#ff9a3c', '#ffdc86']), x - 40, H - 138, 80, 54, 26)
    for (let k = -30; k <= 30; k += 12) rect(ctx, '#1a1115', x + k - 2, H - 140, 4, 58)
  }
  // Chains with hooks
  for (const [x, long] of [[760, 250], [1600, 210], [505, 120]]) {
    for (let y = 0; y < long; y += 10) {
      ctx.strokeStyle = '#0f1523'
      ctx.lineWidth = 2.6
      ctx.beginPath()
      ctx.ellipse(x, y + 5, (y / 10) % 2 ? 1.6 : 3.4, 6, 0, 0, 7)
      ctx.stroke()
    }
    rect(ctx, '#8f6a22', x - 9, long, 18, 16, 3)
    ctx.strokeStyle = '#6f7a90'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(x, long + 28, 10, -1.6, 2.6)
    ctx.stroke()
  }
  darken(ctx, '8,11,22', 0.26, 0.62)
}

// Warm stone and softly lit shops, in muted colours: bright enough to be a mall, plain enough to play in.
const SHOPS = [ // sign and awning, and the light inside
  ['#5f7f7e', '#c9b691'], ['#9d6f66', '#cab393'], ['#74836a', '#c6b894'], ['#7b6d83', '#c5b097'], ['#a5885a', '#cab794'],
]
function mall(ctx, geom) {
  fill(ctx, ['#a39583', '#938472', '#837564'])
  // Large wall tiles
  for (let y = 0, row = 0; y < H; y += 60, row++) {
    for (let x = row % 2 ? -60 : 0; x < W; x += 120) rect(ctx, `rgba(${scatter(x + y * 3) > 0.5 ? '255,244,225' : '60,40,25'},${scatter(x * 3 + y) * 0.05})`, x + 1, y + 1, 118, 58)
    rect(ctx, 'rgba(70,50,35,0.10)', 0, y, W, 1)
  }
  // Round columns with a brass ring
  for (let x = 40; x < W; x += 320) {
    rect(ctx, 'rgba(50,32,20,0.16)', x + 12, 0, 44, H)
    rect(ctx, across(ctx, x, x + 44, ['#887966', '#c0b29d', '#b1a28d', '#7d6e5c']), x, 0, 44, H)
    for (let y = 150; y < H; y += 180) rect(ctx, across(ctx, x, x + 44, ['#7a6238', '#c9ab6c', '#75592f']), x - 1, y, 46, 4)
  }
  const floors = geom.solids.filter((s) => s.type === 'platform' && s.w >= 150)
  floors.forEach((floor, n) => {
    const count = Math.max(1, Math.round(floor.w / 185))
    const width = floor.w / count
    for (let i = 0; i < count; i++) {
      const [x, y, w, h] = [floor.x + i * width + 14, floor.y - 128, width - 28, 122]
      const kind = Math.floor(scatter(n * 7 + i * 3) * 4)
      const [color, light] = SHOPS[(n * 2 + i * 3) % SHOPS.length]
      rect(ctx, 'rgba(50,32,20,0.25)', x - 2, y + 1, w + 10, h + 5, 2)
      rect(ctx, '#d0c3ae', x - 5, y - 5, w + 10, h + 11, 2) // the stone surround
      rect(ctx, color, x, y, w, 21)
      rect(ctx, 'rgba(255,255,255,0.12)', x, y, w, 1.5)
      // Raised letters, too small to read
      const letters = 5 + Math.floor(scatter(n + i * 5) * 4)
      for (let k = 0; k < letters; k++) rect(ctx, '#efe4cd', x + w / 2 + (k - letters / 2) * 8, y + 7, 3 + scatter(k * 3 + n + i) * 3, 7, 1)
      rect(ctx, gradient(ctx, y + 21, y + h, [light, '#a8926f']), x, y + 21, w, h - 21)
      inside(ctx, [[x, y + 21], [x + w, y + 21], [x + w, y + h], [x, y + h]], () => {
        const tones = ['#8a7a62', '#7d8479', '#957468', '#847a8a']
        const tone = (k) => tones[Math.floor(scatter(k + n) * tones.length)]
        if (kind === 0) { // clothes on dummies
          for (let k = x + 24; k < x + w - 14; k += 36) {
            disc(ctx, k, y + 50, 5, '#8f7f68')
            polygon(ctx, tone(k), [[k - 9, y + 58], [k + 9, y + 58], [k + 6, y + 80], [k + 10, y + 105], [k - 10, y + 105], [k - 6, y + 80]])
            rect(ctx, '#8f7f68', k - 1.5, y + 105, 3, 14)
          }
        } else if (kind === 1) { // shelves
          for (let row = 0; row < 3; row++) {
            for (let k = x + 12; k < x + w - 14; k += 13) {
              const tall = 7 + scatter(k + row) * 9
              rect(ctx, tone(k + row * 5), k, y + 60 + row * 24 - tall, 9, tall, 1)
            }
            rect(ctx, '#8a7355', x + 6, y + 60 + row * 24, w - 12, 3)
          }
        } else if (kind === 2) { // a café
          for (let k = x + 28; k < x + w - 18; k += 50) {
            stroke(ctx, '#7d6a50', 1.4, [[k, y + 30], [k, y + 45]])
            polygon(ctx, color, [[k - 9, y + 53], [k - 4, y + 45], [k + 4, y + 45], [k + 9, y + 53]])
            rect(ctx, '#7d6a50', k - 14, y + 90, 28, 3, 1)
            rect(ctx, '#7d6a50', k - 1.5, y + 92, 3, 30)
          }
        } else { // sofas and pictures
          for (let k = x + 34; k < x + w - 26; k += 76) {
            rect(ctx, '#8a7355', k - 15, y + 48, 30, 20, 1)
            rect(ctx, tone(k), k - 13, y + 50, 26, 16)
            rect(ctx, tone(k + 3), k - 25, y + 90, 50, 16, 5)
            rect(ctx, tone(k + 3), k - 29, y + 98, 58, 14, 4)
          }
        }
        for (const [at, wide] of [[0.2, 0.2], [0.68, 0.1]]) polygon(ctx, 'rgba(255,255,255,0.10)', [[x + w * at, y], [x + w * (at + wide), y], [x + w * at - 20, y + h], [x + w * (at - wide) - 20, y + h]])
      })
      if (kind === 2) { // an awning
        for (let k = 0, stripe = w / 12; k < 12; k++) {
          const tint = k % 2 ? '#d9ccb6' : color
          polygon(ctx, gradient(ctx, y + 21, y + 38, [tint, shade(tint, -0.14)]), [[x + k * stripe, y + 21], [x + (k + 1) * stripe, y + 21], [x + (k + 1) * stripe, y + 35], [x + (k + 0.5) * stripe, y + 39], [x + k * stripe, y + 35]])
        }
      }
      rect(ctx, '#b39a69', x + w * 0.62, y + 40, 1.6, h - 40)
      rect(ctx, '#b39a69', x, y + h - 3, w, 3)
    }
  })
  // Everything steps back behind a warm shade.
  darken(ctx, '46,34,30', 0.36, 0.52)
}

function park(ctx) {
  fill(ctx, ['#14143c', '#33245f', '#6c3b6b', '#a3566a', '#5d3350'])
  for (let i = 0; i < 240; i++) disc(ctx, scatter(i) * W, scatter(i + 400) * 560, 0.4 + scatter(i + 90) * 1.2, `rgba(255,255,255,${0.2 + scatter(i * 9) * 0.6})`)
  glow(ctx, 330, 170, 240, '255,240,215', 0.26)
  disc(ctx, 330, 170, 46, '#efe3cf')
  for (const [dx, dy, r] of [[-14, -10, 9], [12, 8, 12], [16, -16, 6], [-10, 18, 6]]) disc(ctx, 330 + dx, 170 + dy, r, 'rgba(150,130,140,0.28)')
  // Clouds lit from below
  for (let i = 0; i < 9; i++) {
    const [x, y] = [scatter(i * 5) * W, 210 + scatter(i * 11) * 330]
    for (let k = 0; k < 7; k++) {
      ctx.fillStyle = k % 2 ? 'rgba(255,170,160,0.05)' : 'rgba(60,35,80,0.10)'
      ctx.beginPath()
      ctx.ellipse(x + (k - 3) * 38, y + scatter(i + k) * 16, 70, 12 + scatter(k) * 9, 0, 0, 7)
      ctx.fill()
    }
  }
  // Hills and trees far away
  for (const [base, tall, color] of [[800, 70, '#3a2550'], [870, 50, '#2c1c40']]) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, H)
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, base - Math.sin(x / 210 + base) * tall - scatter(Math.floor(x / 8) + base) * 12)
    ctx.lineTo(W, H)
    ctx.fill()
  }
  // Big wheel
  const [cx, cy, r] = [1330, 520, 335]
  const steel = 'rgba(196,180,240,0.34)'
  for (const side of [-1, 1]) {
    stroke(ctx, 'rgba(120,100,170,0.5)', 13, [[cx, cy], [cx + side * 195, H]])
    stroke(ctx, 'rgba(210,195,250,0.28)', 4, [[cx - 3, cy], [cx + side * 195 - 3, H]])
  }
  for (const [ring, width] of [[r, 5], [r - 26, 3], [r * 0.45, 2]]) {
    ctx.strokeStyle = steel
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(cx, cy, ring, 0, 7)
    ctx.stroke()
  }
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32
    const at = (d, turn = 0) => [cx + Math.cos(a + turn) * d, cy + Math.sin(a + turn) * d]
    stroke(ctx, steel, 1.2, [at(r - 26), at(r, i % 2 ? 0.05 : -0.05)])
    if (i % 4 === 0) stroke(ctx, steel, 1.6, [[cx, cy], at(r)])
    const rgb = ['255,120,130', '255,215,120', '120,225,200', '165,160,255'][i % 4]
    glow(ctx, ...at(r), 13, rgb, 0.5)
    disc(ctx, ...at(r), 2.2, `rgba(${rgb},0.95)`)
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    const [x, y] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
    const color = ['#a94f62', '#b08a48', '#4a8f86', '#6660ab'][i % 4]
    stroke(ctx, '#2a1c3d', 1.6, [[x - 15, y + 20], [x, y], [x + 15, y + 20]])
    polygon(ctx, color, [[x - 20, y + 11], [x - 12, y + 3], [x + 12, y + 3], [x + 20, y + 11]])
    rect(ctx, '#ffdf9a55', x - 14, y + 11, 28, 11)
    rect(ctx, gradient(ctx, y + 21, y + 36, [color, '#2c1b3a']), x - 17, y + 21, 34, 14, 5)
  }
  disc(ctx, cx, cy, 24, '#5b4685')
  disc(ctx, cx, cy, 15, '#b79a58')
  // The big dipper
  const track = (x) => 640 - Math.sin(x / 105) * 130 - Math.sin(x / 260) * 90
  for (let x = 0; x <= 1090; x += 44) {
    const y = track(x)
    stroke(ctx, 'rgba(225,170,170,0.2)', 3, [[x, y], [x, H]])
    for (let k = y + 40; k < H - 60; k += 90) stroke(ctx, 'rgba(225,170,170,0.12)', 1.5, [[x, k], [x + 44, k + 80]])
  }
  for (const [dy, width, color] of [[7, 3, 'rgba(120,60,90,0.8)'], [0, 4, 'rgba(255,165,140,0.55)'], [-2, 1.2, 'rgba(255,235,210,0.5)']]) {
    stroke(ctx, color, width, Array.from({ length: 137 }, (_, i) => [i * 8, track(i * 8) + dy]))
  }
  for (let k = 0; k < 5; k++) {
    const x = 560 + k * 26
    ctx.save()
    ctx.translate(x, track(x) - 3)
    ctx.rotate(Math.atan((track(x + 8) - track(x - 8)) / 16))
    rect(ctx, k ? '#8c3f54' : '#b0673c', -12, -13, 24, 12, 4)
    disc(ctx, -5, -16, 3.2, '#2a1a33')
    disc(ctx, 5, -16, 3.2, '#2a1a33')
    ctx.restore()
  }
  // Striped tents
  for (const [x, w, h, color] of [[40, 350, 210, '#8c3a50'], [500, 290, 170, '#3d628f'], [860, 310, 200, '#8f6a34'], [1560, 340, 220, '#5f4590']]) {
    const [mid, top, eave] = [x + w / 2, H - 50 - h, H - 50 - h * 0.45]
    glow(ctx, mid, H - 110, w * 0.7, '255,190,120', 0.18)
    for (let k = 0; k < 10; k++) {
      const at = (n, inset) => x + inset + (n * (w - inset * 2)) / 10
      const tone = k % 2 ? '#a5938f' : color
      polygon(ctx, gradient(ctx, top, eave, [tone, '#3a2646']), [[mid, top], [at(k, 0), eave], [at(k + 1, 0), eave]])
      polygon(ctx, gradient(ctx, eave, H - 40, [tone, '#33203f']), [[at(k, 6), eave], [at(k, 14), H - 40], [at(k + 1, 14), H - 40], [at(k + 1, 6), eave]])
      ctx.fillStyle = tone
      ctx.beginPath()
      ctx.arc((at(k, 0) + at(k + 1, 0)) / 2, eave, w / 20, 0, Math.PI)
      ctx.fill()
    }
    polygon(ctx, 'rgba(22,10,28,0.75)', [[mid - 24, H - 40], [mid - 6, eave + 12], [mid + 6, eave + 12], [mid + 24, H - 40]])
    stroke(ctx, '#2a1c3d', 2.4, [[mid, top], [mid, top - 26]])
    polygon(ctx, '#d3a24e', [[mid, top - 26], [mid + 24, top - 19], [mid, top - 12]])
  }
  // Strings of lights
  for (const y of [70, 400, 755]) {
    for (let x = 0; x < W; x += 240) {
      ctx.strokeStyle = 'rgba(16,9,32,0.75)'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + 120, y + 60, x + 240, y)
      ctx.stroke()
      for (let k = 1; k < 10; k++) {
        const t = k / 10
        const [bx, by] = [x + t * 240, y + 120 * t * (1 - t) + 6]
        const rgb = ['255,210,120', '255,140,130', '140,225,205'][k % 3]
        rect(ctx, '#1a1028', bx - 1.4, by - 5, 2.8, 3)
        glow(ctx, bx, by, 17, rgb, 0.36)
        disc(ctx, bx, by, 2.6, `rgba(${rgb},0.9)`)
      }
    }
  }
  darken(ctx, '16,9,34', 0.3, 0.56)
}

// Rock with facets: used far away here, and close up for the cave's floors.
function rockWall(ctx, top, depth, colors, seed, step) {
  const edge = (x) => {
    const i = Math.floor(x / step)
    const t = x / step - i
    const at = (n) => depth * (0.45 + scatter(n + seed) * 0.55) + Math.sin((n + seed) * 1.7) * depth * 0.2
    return at(i) * (1 - t) + at(i + 1) * t
  }
  const y = (x) => (top ? edge(x) : H - edge(x))
  const outline = [[0, top ? 0 : H]]
  for (let x = 0; x <= W; x += step / 2) outline.push([x, y(x)])
  outline.push([W, top ? 0 : H])
  polygon(ctx, top ? gradient(ctx, 0, depth * 1.2, colors) : gradient(ctx, H - depth * 1.2, H, [...colors].reverse()), outline)
  inside(ctx, outline, () => {
    for (let i = 0; i < W / step * 3; i++) {
      const x = scatter(i * 3 + seed) * W
      const cy = top ? scatter(i * 7 + seed) * depth : H - scatter(i * 7 + seed) * depth
      const s = step * (0.5 + scatter(i + seed))
      polygon(ctx, scatter(i * 11) > 0.5 ? 'rgba(190,225,230,0.035)' : 'rgba(0,0,0,0.11)', [[x, cy], [x + s * 0.8, cy - s * 0.3], [x + s, cy + s * 0.5], [x + s * 0.3, cy + s * 0.8]])
    }
  })
  stroke(ctx, 'rgba(170,215,220,0.09)', 2, outline.slice(1, -1))
}

function crystals(ctx, x, y, rgb, size, seed) {
  glow(ctx, x, y - size * 0.4, size * 3.4, rgb, 0.24)
  for (let k = 0; k < 6; k++) {
    const lean = (k - 2.5) * 0.24
    const tall = size * (0.55 + scatter(seed + k) * 0.75)
    const wide = size * 0.13
    ctx.save()
    ctx.translate(x + (k - 2.5) * size * 0.16, y)
    ctx.rotate(lean)
    polygon(ctx, `rgba(${rgb},0.42)`, [[-wide, 0], [-wide, -tall * 0.8], [0, -tall], [0, 0]])
    polygon(ctx, `rgba(${rgb},0.22)`, [[0, 0], [0, -tall], [wide, -tall * 0.8], [wide, 0]])
    stroke(ctx, 'rgba(255,255,255,0.28)', 0.8, [[-wide, -tall * 0.8], [0, -tall], [0, -tall * 0.15]])
    ctx.restore()
  }
}

function cave(ctx) {
  fill(ctx, ['#0f1c23', '#1f3a42', '#24424a', '#101a22'])
  // Far openings where light gets in
  for (const [x, y, r] of [[480, 420, 430], [1420, 560, 480]]) glow(ctx, x, y, r, '120,205,205', 0.24)
  rockWall(ctx, true, 330, ['#1a2d34', '#2b454d'], 5, 90)
  rockWall(ctx, false, 330, ['#1a2d34', '#2b454d'], 60, 90)
  for (const [x, w, slant] of [[430, 60, 160], [560, 26, 190], [1380, 80, -210]]) beam(ctx, x, 0, w, 900, slant, '170,235,230', 0.13)
  // Stone columns, narrow in the middle
  for (const [x, w] of [[250, 120], [1030, 160], [1720, 130]]) {
    const side = (dir) => Array.from({ length: 19 }, (_, i) => {
      const t = i / 9 - 1
      return [x + dir * w * (0.2 + 0.36 * t * t + scatter(i + x + dir) * 0.06), (i * H) / 18]
    })
    const shape = [...side(-1), ...side(1).reverse()]
    polygon(ctx, across(ctx, x - w / 2, x + w / 2, ['#16262d', '#35525a', '#1b2d35', '#101c23']), shape)
    inside(ctx, shape, () => { for (let y = 0; y < H; y += 17) rect(ctx, `rgba(0,0,0,${0.05 + scatter(y + x) * 0.14})`, x - w, y, w * 2, 3 + scatter(y) * 5) })
  }
  rockWall(ctx, true, 210, ['#101d24', '#1c3038'], 21, 62)
  rockWall(ctx, false, 220, ['#0e191f', '#1b2f36'], 44, 62)
  // Long stalactites
  for (let i = 0; i < 34; i++) {
    const [x, w, long] = [scatter(i * 3) * W, 9 + scatter(i) * 17, 100 + scatter(i * 7) * 170]
    polygon(ctx, across(ctx, x - w, x + w, ['#22383f', '#2c4850', '#0f1c22']), [[x - w, 0], [x + w, 0], [x + w * 0.35, long * 0.6], [x + 1, long + 30], [x - w * 0.4, long * 0.6]])
  }
  for (let i = 0; i < 19; i++) crystals(ctx, scatter(i * 3 + 2) * W, 190 + scatter(i * 5 + 1) * 800, ['95,225,215', '165,125,255', '110,170,255'][i % 3], 26 + scatter(i * 4) * 26, i * 9)
  for (let i = 0; i < 70; i++) { // glow-worms
    const [x, y] = [scatter(i * 13) * W, scatter(i * 17) * H]
    disc(ctx, x, y, 0.8 + scatter(i) * 1.1, 'rgba(160,255,225,0.5)')
  }
  darken(ctx, '5,11,16', 0.16, 0.6)
}

function construction(ctx) {
  fill(ctx, ['#233a5c', '#53617f', '#a67c70', '#c08a62', '#6a4c4c'])
  glow(ctx, 1500, 730, 620, '255,196,120', 0.5)
  disc(ctx, 1500, 730, 48, 'rgba(255,232,190,0.85)')
  for (let i = 0; i < 12; i++) {
    const [x, y] = [scatter(i * 5 + 3) * W, 90 + scatter(i * 11) * 430]
    for (let k = 0; k < 8; k++) {
      ctx.fillStyle = k % 3 ? 'rgba(255,205,170,0.055)' : 'rgba(40,45,75,0.09)'
      ctx.beginPath()
      ctx.ellipse(x + (k - 4) * 34, y + scatter(i + k) * 18, 66, 9 + scatter(k * 3) * 9, 0, 0, 7)
      ctx.fill()
    }
  }
  // The city beyond, layer on layer
  for (let layer = 0; layer < 3; layer++) {
    const tone = ['#7c6f7f', '#565873', '#353a53'][layer]
    for (let i = 0, x = -30; x < W; i++) {
      const w = 60 + scatter(i * 13 + layer * 50) * 95
      const h = 250 + scatter(i * 29 + layer * 91) * 430 - layer * 100
      const y = H - h
      rect(ctx, across(ctx, x, x + w, [tone, tone, '#2d2f45']), x, y, w, h)
      const roof = scatter(i * 7 + layer)
      if (roof > 0.66) polygon(ctx, tone, [[x + w * 0.3, y], [x + w * 0.5, y - 34], [x + w * 0.7, y]])
      else if (roof > 0.33) rect(ctx, tone, x + w * 0.2, y - 14, w * 0.35, 14)
      else stroke(ctx, tone, 2, [[x + w / 2, y], [x + w / 2, y - 42]])
      for (let wy = y + 14; wy < H - 50; wy += 17) {
        for (let wx = x + 8; wx < x + w - 10; wx += 13) {
          const lit = scatter(wx * 3.7 + wy * 1.3 + layer)
          rect(ctx, lit > 0.72 ? 'rgba(255,214,140,0.42)' : 'rgba(15,20,40,0.16)', wx, wy, 6.5, 9)
        }
      }
      x += w + 5
    }
    rect(ctx, gradient(ctx, 500, H, ['rgba(240,170,120,0)', `rgba(235,160,115,${0.2 - layer * 0.05})`]), 0, 500, W, H - 500)
  }
  // Tower crane
  const yellow = '#a37a30'
  const dark = '#66491f'
  for (let y = 84; y < H; y += 36) {
    stroke(ctx, dark, 2.6, [[1236, y], [1270, y + 36]])
    stroke(ctx, dark, 2.6, [[1270, y], [1236, y + 36]])
    stroke(ctx, yellow, 2, [[1236, y], [1270, y]])
  }
  for (const x of [1236, 1270]) stroke(ctx, yellow, 5, [[x, 40], [x, H]])
  for (let x = 770; x < 1550; x += 28) stroke(ctx, dark, 2.4, [[x, x % 56 ? 52 : 80], [x + 28, x % 56 ? 80 : 52]])
  for (const y of [52, 80]) stroke(ctx, yellow, 4.5, [[760, y], [1560, y]])
  stroke(ctx, '#3a2d28', 1.8, [[800, 52], [1253, 4], [1530, 52]])
  rect(ctx, '#4d4a52', 1498, 80, 54, 50, 3)
  rect(ctx, yellow, 1226, 82, 54, 42, 4)
  rect(ctx, '#7f9ab0', 1231, 88, 26, 20, 2)
  stroke(ctx, '#2c2324', 1.8, [[900, 80], [900, 300]])
  polygon(ctx, '#a86d3f', [[862, 322], [938, 322], [938, 334], [862, 334]])
  stroke(ctx, '#2c2324', 1.4, [[866, 322], [900, 300], [934, 322]])
  // The frame being built, with scaffolding between
  for (let x = 60; x < W; x += 300) {
    rect(ctx, 'rgba(0,0,0,0.2)', x + 8, 0, 24, H)
    rect(ctx, across(ctx, x, x + 24, ['#5e3529', '#7d4a37', '#472a24', '#33201e']), x, 0, 24, H)
    for (let y = 26; y < H; y += 180) {
      rect(ctx, '#3a2320', x - 5, y, 34, 26, 1)
      for (const [dx, dy] of [[1, 6], [23, 6], [1, 20], [23, 20]]) bolt(ctx, x + dx, y + dy, 2, '#8a5a48')
    }
  }
  ctx.globalAlpha = 0.5
  for (let x = 84; x < W; x += 600) {
    for (let k = 0; k < 4; k++) stroke(ctx, '#8b8f98', 3.4, [[x + 18 + k * 76, 0], [x + 18 + k * 76, H]])
    for (let y = 90; y < H; y += 90) {
      stroke(ctx, '#8b8f98', 2.6, [[x, y], [x + 264, y]])
      if (y % 180) stroke(ctx, '#70747e', 2, [[x + 18, y + 90], [x + 94, y]])
      else rect(ctx, '#77583a', x, y - 5, 264, 6)
    }
    // Netting
    for (let y = 0; y < 330; y += 7) line(ctx, x + 170, y, x + 246, y + 8)
  }
  ctx.globalAlpha = 1
  darken(ctx, '20,16,30', 0.34, 0.58)
}

export const BACKDROPS = { foundry, mall, park, cave, construction }

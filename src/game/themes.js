// What each theme looks like: colours, the scenery behind the arena, and what boxes turn into.
// Scenery stays dark and dull enough that players, bullets and items stand out against it.
import { CONFIG } from '../config.js'
import { FRONT, gradient, line, polygon } from './draw.js'

const { width: W, height: H } = CONFIG.world

function sky(ctx, colors) {
  const g = ctx.createLinearGradient(0, 0, 0, H)
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

function disc(ctx, x, y, r, fill) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.fill()
}

function glow(ctx, x, y, r, rgb, strength) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r)
  g.addColorStop(0, `rgba(${rgb},${strength})`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

function darken(ctx, rgb, middle, edge) {
  const g = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1150)
  g.addColorStop(0, `rgba(${rgb},${middle})`)
  g.addColorStop(1, `rgba(${rgb},${edge})`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

// The same number every time for the same place, so an arena always looks the same.
const scatter = (n) => ((n * 7919 + 104729) % 1009) / 1009

const wideFloors = (geom) => geom.solids.filter((s) => s.type === 'platform' && s.w >= 150)

function foundry(ctx) {
  ctx.fillStyle = gradient(ctx, 0, H, ['#24365c', '#121a30'])
  ctx.fillRect(0, 0, W, H)
  // Wall panels
  for (let row = 0, y = 0; y < H; row++, y += 90) {
    for (let x = row % 2 ? -80 : 0; x < W; x += 160) {
      const shade = ((x * 7 + y * 13) % 97) / 97
      ctx.fillStyle = `rgba(150,180,235,${0.015 + shade * 0.035})`
      ctx.fillRect(x + 2, y + 2, 156, 86)
    }
  }
  // Tall windows with light falling from them
  for (let x = 130; x < W; x += 340) {
    for (let y = 60; y < H - 150; y += 180) {
      const glow = ctx.createRadialGradient(x + 40, y + 45, 5, x + 40, y + 45, 130)
      glow.addColorStop(0, 'rgba(120,190,255,0.16)')
      glow.addColorStop(1, 'rgba(120,190,255,0)')
      ctx.fillStyle = glow
      ctx.fillRect(x - 100, y - 90, 280, 270)
      ctx.fillStyle = gradient(ctx, y, y + 90, ['#4c7bb0', '#2c4a78'])
      ctx.fillRect(x, y, 80, 90)
      ctx.fillStyle = '#18233f'
      ctx.fillRect(x + 38, y, 4, 90)
      ctx.fillRect(x, y + 43, 80, 4)
      ctx.strokeStyle = '#18233f'
      ctx.lineWidth = 4
      ctx.strokeRect(x, y, 80, 90)
    }
  }
  // Columns
  for (let x = 40; x < W; x += 340) {
    const g = ctx.createLinearGradient(x, 0, x + 26, 0)
    g.addColorStop(0, '#1a2440')
    g.addColorStop(0.4, '#33466f')
    g.addColorStop(1, '#141c33')
    ctx.fillStyle = g
    ctx.fillRect(x, 0, 26, H)
  }
  const vignette = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1150)
  vignette.addColorStop(0, 'rgba(8,12,24,0.25)')
  vignette.addColorStop(1, 'rgba(8,12,24,0.68)')
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, W, H)
}

function rivets(ctx, { x, y, w, h }) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  for (let i = x + 12; i < x + w - 6; i += 32) disc(ctx, i, y + FRONT + (h > 30 ? 12 : 8), 1.8, ctx.fillStyle)
}

function crate(ctx, { x, y, w, h }) {
  ctx.strokeStyle = 'rgba(60,34,12,0.6)'
  ctx.lineWidth = 3
  ctx.strokeRect(x + 4, y + 9, w - 8, h - 14)
  line(ctx, x + 5, y + 10, x + w - 5, y + h - 6)
}

const SHOPS = [['BOOKS', '#d98b4a'], ['SHOES', '#c95f8d'], ['TOYS', '#4fae8b'], ['CAFE', '#c9a24a'], ['MUSIC', '#7a72d6'], ['GAMES', '#4d9bd0'], ['SPORT', '#cf6552']]

// A row of lit shop windows behind every wide floor.
function mall(ctx, geom) {
  sky(ctx, ['#3d3450', '#2c2740', '#1d1a2d'])
  // The glass roof
  ctx.strokeStyle = 'rgba(190,205,255,0.16)'
  ctx.lineWidth = 3
  for (let x = -200; x < W + 200; x += 120) {
    line(ctx, x, 0, x + (W / 2 - x) * 0.22, 130)
    line(ctx, x, 0, x + 60 + (W / 2 - x) * 0.22, 130)
  }
  line(ctx, 0, 130, W, 130)
  for (const floor of wideFloors(geom)) {
    const count = Math.floor(floor.w / 150)
    const width = floor.w / count
    for (let i = 0; i < count; i++) {
      const x = floor.x + i * width + 8
      const y = floor.y - 124
      const w = width - 16
      const [name, color] = SHOPS[Math.floor(scatter(x + floor.y * 3) * SHOPS.length)]
      ctx.fillStyle = '#201b30'
      ctx.fillRect(x, y, w, 124)
      ctx.fillStyle = gradient(ctx, y + 30, floor.y, ['rgba(255,214,150,0.34)', 'rgba(255,190,120,0.10)'])
      ctx.fillRect(x + 6, y + 30, w - 12, 94)
      // Goods on the shelves
      ctx.globalAlpha = 0.22
      for (let k = 0; k < 9; k++) {
        ctx.fillStyle = k % 2 ? color : '#e8d9c0'
        const size = 8 + scatter(x + k * 31) * 12
        ctx.fillRect(x + 14 + (k % 5) * ((w - 34) / 5), y + (k < 5 ? 62 : 94) - size, 10, size)
      }
      ctx.globalAlpha = 0.5
      ctx.fillStyle = color
      ctx.fillRect(x, y, w, 24)
      ctx.globalAlpha = 0.75
      ctx.fillStyle = '#fff4dc'
      ctx.font = '800 15px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(name, x + w / 2, y + 17)
      ctx.globalAlpha = 1
      // A striped awning
      for (let k = 0; k * 14 < w; k++) {
        ctx.fillStyle = k % 2 ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.18)'
        ctx.fillRect(x + k * 14, y + 24, Math.min(14, w - k * 14), 9)
      }
    }
  }
  darken(ctx, '16,12,28', 0.12, 0.5)
}

function park(ctx) {
  sky(ctx, ['#1c1b47', '#4a2f6b', '#8a4a6d', '#5b3350'])
  for (let i = 0; i < 90; i++) disc(ctx, scatter(i) * W, scatter(i + 400) * 420, 0.8 + scatter(i + 90), 'rgba(255,255,255,0.55)')
  // Ferris wheel
  const [cx, cy, r] = [1330, 520, 330]
  ctx.strokeStyle = 'rgba(205,190,255,0.30)'
  ctx.lineWidth = 7
  line(ctx, cx, cy, cx - 190, H)
  line(ctx, cx, cy, cx + 190, H)
  ctx.lineWidth = 5
  for (const ring of [r, r - 34]) {
    ctx.beginPath()
    ctx.arc(cx, cy, ring, 0, 7)
    ctx.stroke()
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    const [x, y] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
    ctx.lineWidth = 2
    line(ctx, cx, cy, x, y)
    const color = ['255,120,120', '255,205,95', '110,215,190', '150,150,255'][i % 4]
    glow(ctx, x, y, 34, color, 0.35)
    ctx.fillStyle = `rgba(${color},0.5)`
    ctx.beginPath()
    ctx.roundRect(x - 15, y + 4, 30, 24, 8)
    ctx.fill()
  }
  // The big dipper in the distance
  ctx.strokeStyle = 'rgba(255,190,150,0.28)'
  ctx.lineWidth = 6
  ctx.beginPath()
  for (let x = 0; x <= 1100; x += 10) ctx.lineTo(x, 640 - Math.sin(x / 105) * 130 - Math.sin(x / 260) * 90)
  ctx.stroke()
  ctx.lineWidth = 2
  for (let x = 0; x <= 1100; x += 44) line(ctx, x, 640 - Math.sin(x / 105) * 130 - Math.sin(x / 260) * 90, x, H)
  // Striped tents
  for (const [x, w, h, color] of [[60, 330, 190, '#b8485c'], [520, 260, 150, '#4b79b8'], [860, 300, 180, '#b8863f'], [1580, 320, 200, '#7a56b0']]) {
    ctx.globalAlpha = 0.5
    for (let k = 0; k < 8; k++) {
      const [a, b] = [x + (k * w) / 8, x + ((k + 1) * w) / 8]
      polygon(ctx, k % 2 ? '#e6d8cf' : color, [[x + w / 2, H - 50 - h], [a, H - 50 - h * 0.45], [a + 8, H - 40], [b - 4, H - 40], [b, H - 50 - h * 0.45]])
    }
    ctx.globalAlpha = 1
  }
  // Strings of lights
  for (const y of [90, 400, 760]) {
    for (let x = 0; x < W; x += 240) {
      ctx.strokeStyle = 'rgba(20,12,40,0.6)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + 120, y + 60, x + 240, y)
      ctx.stroke()
      for (let k = 1; k < 8; k++) {
        const t = k / 8
        const [bx, by] = [x + t * 240, y + 4 * 30 * t * (1 - t) + 4]
        glow(ctx, bx, by, 16, '255,215,130', 0.4)
        disc(ctx, bx, by, 3, 'rgba(255,232,170,0.85)')
      }
    }
  }
  darken(ctx, '18,10,36', 0.22, 0.52)
}

function cave(ctx, geom) {
  sky(ctx, ['#16242b', '#1d3038', '#141c26'])
  // Layers of rock
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = ['rgba(60,88,96,0.35)', 'rgba(38,58,68,0.55)', 'rgba(24,38,48,0.7)'][layer]
    for (const top of [true, false]) {
      ctx.beginPath()
      ctx.moveTo(0, top ? 0 : H)
      for (let x = 0; x <= W; x += 60) {
        const depth = 60 + layer * 30 + scatter(x + layer * 77 + (top ? 0 : 500)) * (210 - layer * 50)
        ctx.lineTo(x, top ? depth : H - depth)
      }
      ctx.lineTo(W, top ? 0 : H)
      ctx.fill()
    }
  }
  // Pools of light, and crystals growing on the walls
  for (let i = 0; i < 26; i++) {
    const [x, y] = [scatter(i * 3) * W, 130 + scatter(i * 5 + 1) * 830]
    const color = ['95,225,215', '165,125,255', '110,170,255'][i % 3]
    glow(ctx, x, y, 150, color, 0.20)
    for (let k = 0; k < 4; k++) {
      const lean = (k - 1.5) * 9
      const tall = 22 + scatter(i * 11 + k) * 34
      polygon(ctx, `rgba(${color},${0.22 + k * 0.07})`, [[x + lean - 6, y], [x + lean * 2 - 5, y - tall], [x + lean * 2, y - tall - 9], [x + lean * 2 + 5, y - tall], [x + lean + 6, y]])
    }
  }
  // Stalactites under the rock floors
  for (const floor of wideFloors(geom)) {
    if (floor.h >= 50) continue
    for (let x = floor.x + 18; x < floor.x + floor.w - 20; x += 34) {
      const long = 8 + scatter(x + floor.y) * 24
      polygon(ctx, '#37474d', [[x - 9, floor.y + floor.h - 2], [x + 9, floor.y + floor.h - 2], [x + 1, floor.y + floor.h + long]])
    }
  }
  darken(ctx, '6,12,18', 0.1, 0.55)
}

function construction(ctx) {
  sky(ctx, ['#2f4a6d', '#6f7088', '#b0806b', '#7a5a57'])
  glow(ctx, 1500, 700, 520, '255,200,130', 0.35)
  // The city beyond
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0, x = -20; x < W; i++) {
      const w = 70 + scatter(i * 13 + layer * 50) * 90
      const h = 230 + scatter(i * 29 + layer * 91) * 420 - layer * 110
      ctx.fillStyle = layer ? '#39425a' : '#59607a'
      ctx.fillRect(x, H - h, w, h)
      ctx.fillStyle = 'rgba(255,220,150,0.20)'
      for (let wy = H - h + 16; wy < H - 60; wy += 26) for (let wx = x + 10; wx < x + w - 12; wx += 20) if (scatter(wx * 3 + wy) > 0.6) ctx.fillRect(wx, wy, 8, 12)
      x += w + 6
    }
  }
  // Tower crane
  ctx.strokeStyle = 'rgba(235,180,70,0.42)'
  ctx.lineWidth = 4
  line(ctx, 1235, 40, 1235, H)
  line(ctx, 1271, 40, 1271, H)
  line(ctx, 760, 52, 1560, 52)
  line(ctx, 800, 80, 1500, 80)
  ctx.lineWidth = 2
  for (let y = 80; y < H; y += 36) line(ctx, 1235, y, 1271, y + 36)
  for (let x = 800; x < 1500; x += 28) line(ctx, x, x % 56 ? 52 : 80, x + 28, x % 56 ? 80 : 52)
  line(ctx, 1253, 4, 800, 52)
  line(ctx, 1253, 4, 1530, 52)
  // The steel frame being built
  for (let x = 60; x < W; x += 300) {
    ctx.fillStyle = 'rgba(66,42,40,0.55)'
    ctx.fillRect(x, 0, 16, H)
    ctx.fillStyle = 'rgba(190,110,80,0.35)'
    ctx.fillRect(x, 0, 3, H)
  }
  darken(ctx, '20,16,28', 0.22, 0.5)
}

const FOUNDRY = {
  backdrop: foundry,
  trim: rivets,
  decorate: crate,
  floor: { top: ['#8fa3c4', '#6d82a6'], front: ['#4d5f82', '#2f3b58'], side: '#26304a' },
  ground: { top: ['#7d8ca8', '#5f6f8e'], front: ['#3c4865', '#1b2236'], side: '#1b2236' },
  box: { top: ['#e2b06a', '#c8924c'], front: ['#a8733a', '#7a4f25'], side: '#5f3c1b' },
  beam: '#2e3a56',
  step: ['#93a6c8', '#50628a'],
  handrail: '#ffb648',
  banister: 'rgba(170,190,225,0.55)',
  rail: '#5d6f94',
  // Around the arena, where a following camera can see it: earth, its lines, the walls and their edge.
  around: { earth: 0x1b2236, line: 0x141a2b, wall: 0x26304a, edge: 0x8fa3c4 },
}

export const LOOKS = {
  foundry: FOUNDRY,
  mall: {
    ...FOUNDRY,
    backdrop: mall,
    // A glass balustrade's gold edge
    trim(ctx, { x, y, w }) {
      ctx.fillStyle = '#d9b36a'
      ctx.fillRect(x, y + FRONT + 3, w, 2.5)
    },
    decorate(ctx, { x, y, w, h }) {
      if (h > 30) { // a wrapped present
        ctx.fillStyle = '#ffe3a3'
        ctx.fillRect(x + w / 2 - 4, y + FRONT, 8, h - FRONT)
        ctx.fillRect(x, y + h / 2, w, 6)
        return
      }
      // A planter
      for (let i = x + 6; i < x + w - 2; i += 8) disc(ctx, i, y - 3 - scatter(i) * 5, 6, i % 3 ? '#4c9a5b' : '#6fbb6a')
    },
    floor: { top: ['#efe6da', '#cbbfb4'], front: ['#8f8296', '#564b63'], side: '#453b52' },
    ground: { top: ['#e6dccf', '#bfb2a8'], front: ['#6d6177', '#332b40'], side: '#332b40' },
    box: { top: ['#e58a8f', '#c8626b'], front: ['#b04b58', '#7d2f3d'], side: '#5f2330' },
    beam: '#4a4058',
    step: ['#e4d8c8', '#8c7f92'],
    handrail: '#7fe0ff',
    rail: '#d9b36a',
    around: { earth: 0x332b40, line: 0x281f34, wall: 0x453b52, edge: 0xd9b36a },
  },
  park: {
    ...FOUNDRY,
    backdrop: park,
    // Bunting along the front of every floor
    trim(ctx, { x, y, w, h }) {
      if (h >= 50) return
      for (let i = 0; i * 18 < w - 14; i++) polygon(ctx, ['#ff6b6b', '#ffd45e', '#5fd0b5', '#7f8cff'][i % 4], [[x + i * 18 + 3, y + h - 1], [x + i * 18 + 17, y + h - 1], [x + i * 18 + 10, y + h + 11]])
    },
    decorate(ctx, { x, y, w, h }) {
      ctx.fillStyle = 'rgba(255,240,220,0.8)'
      for (let i = x + 5; i < x + w - 5; i += 14) ctx.fillRect(i, y + FRONT, 6, h - FRONT)
    },
    floor: { top: ['#e9b98a', '#c98f62'], front: ['#8d4d5c', '#542c48'], side: '#432340' },
    ground: { top: ['#8fae74', '#66865a'], front: ['#4b4436', '#2a2430'], side: '#2a2430' },
    box: { top: ['#ff8d7a', '#dd6455'], front: ['#c8483f', '#8f2c30'], side: '#6a2029' },
    beam: '#5a3556',
    step: ['#ffd9a0', '#a0596a'],
    banister: 'rgba(255,214,140,0.7)',
    rail: '#ff9b6a',
    around: { earth: 0x2a2430, line: 0x201a27, wall: 0x432340, edge: 0xffd45e },
  },
  cave: {
    ...FOUNDRY,
    backdrop: cave,
    // Moss
    trim(ctx, { x, y, w }) {
      for (let i = x + 3; i < x + w - 5; i += 9) {
        ctx.fillStyle = scatter(i + y) > 0.45 ? '#5f8f63' : '#47714f'
        ctx.fillRect(i, y + FRONT - 1, 8, 3 + scatter(i * 3 + y) * 7)
      }
    },
    decorate(ctx, { x, y, w, h }) {
      ctx.strokeStyle = 'rgba(10,18,22,0.5)'
      ctx.lineWidth = 2
      line(ctx, x + w * 0.3, y + FRONT, x + w * 0.45, y + h * 0.6)
      line(ctx, x + w * 0.45, y + h * 0.6, x + w * 0.35, y + h)
      line(ctx, x + w * 0.45, y + h * 0.6, x + w * 0.8, y + h * 0.75)
    },
    floor: { top: ['#93a59d', '#6d8079'], front: ['#4c5b5c', '#2c383d'], side: '#253035' },
    ground: { top: ['#83958d', '#5e7069'], front: ['#3b494b', '#1b2428'], side: '#1b2428' },
    box: { top: ['#a9b2ae', '#848e8b'], front: ['#6a7473', '#454e50'], side: '#363e40' },
    beam: '#35444a',
    step: ['#a8a48c', '#5f5f55'],
    banister: 'rgba(190,160,110,0.6)',
    rail: '#7d6a4a',
    around: { earth: 0x1b2428, line: 0x141b1f, wall: 0x253035, edge: 0x5f8f63 },
  },
  construction: {
    ...FOUNDRY,
    backdrop: construction,
    // The web of a steel girder
    trim(ctx, { x, y, w, h }) {
      if (h >= 50) return
      ctx.fillStyle = 'rgba(40,16,8,0.45)'
      for (let i = x + 10; i < x + w - 14; i += 26) polygon(ctx, ctx.fillStyle, [[i, y + h - 4], [i + 8, y + FRONT + 4], [i + 16, y + h - 4]])
    },
    decorate(ctx, box) {
      if (box.h > 30) return crate(ctx, box)
      // A barrier
      ctx.save()
      ctx.beginPath()
      ctx.rect(box.x, box.y + FRONT, box.w, box.h - FRONT)
      ctx.clip()
      for (let i = box.x - 20; i < box.x + box.w; i += 20) polygon(ctx, 'rgba(25,22,20,0.85)', [[i, box.y + box.h], [i + 18, box.y], [i + 28, box.y], [i + 10, box.y + box.h]])
      ctx.restore()
    },
    floor: { top: ['#f0a070', '#cf7848'], front: ['#a8502f', '#6b2d1d'], side: '#552417' },
    ground: { top: ['#b39a7c', '#8f775d'], front: ['#5f4d40', '#302730'], side: '#302730' },
    box: { top: ['#ffd76a', '#efb936'], front: ['#e0a526', '#a87412'], side: '#7d560c' },
    beam: '#5b4a4a',
    step: ['#d5d2c8', '#7d7a78'],
    banister: 'rgba(255,205,90,0.7)',
    rail: '#e0a526',
    around: { earth: 0x302730, line: 0x251d26, wall: 0x552417, edge: 0xefb936 },
  },
}

// What each theme is made of. A theme only changes looks.
// glass: panes instead of bare steel. floor, ground: draw a platform. box: a crate or whatever it turns into. lamp: a light under a floor.
// Optional, instead of the usual ones: stair, shaft, platform (of a lift), gate (a door) and wall (beside the arena).
// The newer themes have files of their own, in looks.
import { BACKDROPS } from './backdrops.js'
import { BACK, bolt, corners, disc, front, FRONT, glow, gradient, grain, inside, lip, polygon, rect, scatter, shade, stroke, topSurface, tufts } from './draw.js'
import { arcade } from './looks/arcade.js'
import { jungle } from './looks/jungle.js'
import { reef } from './looks/reef.js'
import { retro } from './looks/retro.js'
import { space } from './looks/space.js'

// A steel girder: two flanges and a recessed web with stiffeners and rivets.
function girder(ctx, p, { top, edge, light, mid, dark, worn }) {
  const f = front(p)
  const [y0, y1] = [f.y, f.y + f.h]
  topSurface(ctx, p, top)
  // Raised tread pattern
  inside(ctx, [[p.x + 3, p.y - BACK], [p.x + p.w - 3, p.y - BACK], [p.x + p.w, y0], [p.x, y0]], () => {
    for (let row = 0; row < 3; row++) {
      for (let x = p.x + (row % 2) * 6; x < p.x + p.w; x += 12) {
        stroke(ctx, row % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.2)', 1, [[x, p.y - 4 + row * 3], [x + 4.5, p.y - 5 + row * 3]])
      }
    }
  })
  rect(ctx, gradient(ctx, y0, y1, [mid, dark]), f.x, y0, f.w, f.h)
  rect(ctx, gradient(ctx, y0 + 4, y1 - 4, [shade(dark, -0.35), mid]), f.x + 2, y0 + 4, f.w - 4, f.h - 8)
  for (let x = f.x + 40; x < f.x + f.w - 20; x += 80) {
    rect(ctx, 'rgba(0,0,0,0.35)', x + 5, y0 + 4, 3, f.h - 8)
    rect(ctx, gradient(ctx, y0, y1, [light, dark]), x, y0 + 4, 5, f.h - 8)
    for (const dx of [-7, 12]) bolt(ctx, x + dx, (y0 + y1) / 2, 1.4, light)
  }
  rect(ctx, gradient(ctx, y1 - 4.4, y1, [light, dark]), f.x, y1 - 4.4, f.w, 4.4)
  rect(ctx, 'rgba(255,255,255,0.22)', f.x, y1 - 4.4, f.w, 0.8)
  rect(ctx, gradient(ctx, y0, y0 + 4, [light, mid]), f.x, y0, f.w, 4)
  for (let i = 0; i < f.w / 60; i++) {
    const x = f.x + scatter(i * 3 + p.y + p.x) * (f.w - 20)
    rect(ctx, worn, x, y0 + 1, 5 + scatter(i) * 14, 2 + scatter(i * 5) * 9, 1)
  }
  grain(ctx, f.x, y0, f.w, f.h, 0.55)
  lip(ctx, p, edge)
}

// Poured concrete, with joints, cracks and stains.
function concrete(ctx, p, { top, edge, light, dark }) {
  topSurface(ctx, p, top)
  const f = front(p)
  rect(ctx, gradient(ctx, f.y, f.y + f.h, [light, dark]), f.x, f.y, f.w, f.h)
  for (let x = f.x + 120; x < f.x + f.w - 30; x += 120) {
    rect(ctx, 'rgba(0,0,0,0.4)', x, f.y, 2, f.h)
    rect(ctx, 'rgba(255,255,255,0.1)', x + 2, f.y, 1, f.h)
  }
  for (let i = 0; i < f.w / 70; i++) {
    let x = f.x + scatter(i * 7 + p.y) * f.w
    let y = f.y + 3
    const crack = [[x, y]]
    for (let k = 0; k < 4; k++) crack.push([x += (scatter(i + k * 3) - 0.5) * 14, y += 4 + scatter(i * 3 + k) * 6])
    inside(ctx, corners(f), () => stroke(ctx, 'rgba(0,0,0,0.3)', 0.9, crack))
    rect(ctx, gradient(ctx, f.y, f.y + f.h, ['rgba(0,0,0,0.16)', 'rgba(0,0,0,0)']), f.x + scatter(i * 11) * f.w, f.y, 10 + scatter(i) * 26, f.h)
  }
  grain(ctx, f.x, f.y, f.w, f.h, 1)
  grain(ctx, p.x + 3, p.y - BACK, p.w - 6, BACK + FRONT, 0.5)
  lip(ctx, p, edge)
}

// Natural rock: facets, cracks, and an uneven underside hanging below the straight one.
function rock(ctx, p, colors, hanging) {
  const f = front(p)
  const bottom = []
  const drop = hanging ? 1 : 0
  for (let x = f.x + f.w; x > f.x; x -= 13) bottom.push([Math.max(f.x, x), f.y + f.h + drop * (scatter(x + f.y) * 7 - 1)])
  const shape = [[f.x, f.y], [f.x + f.w, f.y], ...bottom, [f.x + 2, f.y + f.h]]
  // Little stalactites
  if (hanging) {
    for (let x = f.x + 16; x < f.x + f.w - 14; x += 19) {
      const [w, long] = [3 + scatter(x * 3) * 5, 4 + scatter(x + f.y) ** 2 * 30]
      const y = f.y + f.h - 2
      polygon(ctx, colors.dark, [[x - w, y], [x + w, y], [x + 0.6, y + long]])
      polygon(ctx, colors.mid, [[x - w, y], [x - w * 0.1, y], [x + 0.4, y + long]])
    }
  }
  polygon(ctx, gradient(ctx, f.y, f.y + f.h, [colors.light, colors.mid, colors.dark]), shape)
  inside(ctx, shape, () => {
    const size = 15
    for (let i = 0; i < (f.w * f.h) / 120; i++) {
      const x = f.x + scatter(i * 3 + f.y) * f.w
      const y = f.y + scatter(i * 7 + f.x) * f.h
      const s = size * (0.5 + scatter(i))
      const lit = scatter(i * 5) > 0.5
      const facet = [[x, y], [x + s, y - s * 0.35], [x + s * 1.4, y + s * 0.3], [x + s * 0.5, y + s * 0.65]]
      polygon(ctx, lit ? 'rgba(215,240,235,0.08)' : 'rgba(0,0,0,0.15)', facet)
      if (lit) stroke(ctx, 'rgba(225,245,240,0.12)', 0.8, facet.slice(0, 3))
    }
    for (let x = f.x + 22; x < f.x + f.w; x += 38 + scatter(x) * 40) {
      stroke(ctx, 'rgba(0,0,0,0.45)', 1.2, [[x, f.y], [x + 5, f.y + f.h * 0.35], [x - 2, f.y + f.h * 0.6], [x + 6, f.y + f.h + 6]])
    }
    grain(ctx, f.x, f.y, f.w, f.h + 8, 1)
  })
}

// A wooden crate: a frame of boards around planks, with a brace, nails and a mark.
function crate(ctx, b, { light, mid, dark }) {
  const f = front(b)
  topSurface(ctx, b, [mid, light], 2)
  for (let x = b.x + 9; x < b.x + b.w - 3; x += 9) stroke(ctx, 'rgba(50,25,8,0.45)', 0.8, [[x + (x < b.x + b.w / 2 ? 1 : -1), b.y - BACK + 0.5], [x, b.y + FRONT]])
  rect(ctx, gradient(ctx, f.y, f.y + f.h, [mid, dark]), f.x, f.y, f.w, f.h)
  const rows = Math.max(2, Math.round(f.h / 9))
  for (let i = 0; i < rows; i++) {
    const y = f.y + (i * f.h) / rows
    rect(ctx, `rgba(${scatter(i + b.x) > 0.5 ? '255,215,160' : '40,18,4'},${0.05 + scatter(i * 3 + b.x) * 0.1})`, f.x, y, f.w, f.h / rows)
    rect(ctx, 'rgba(35,15,4,0.55)', f.x, y, f.w, 1)
    for (let k = 0; k < 3; k++) {
      const gx = f.x + 5 + scatter(i * 7 + k + b.x) * (f.w - 24)
      stroke(ctx, 'rgba(50,24,8,0.32)', 0.6, [[gx, y + 3 + k * 1.7], [gx + 8, y + 2.6 + k * 1.7], [gx + 17, y + 3.2 + k * 1.7]])
    }
  }
  const board = (points) => {
    polygon(ctx, 'rgba(0,0,0,0.35)', points.map(([x, y]) => [x + 0.8, y + 1.4]))
    polygon(ctx, gradient(ctx, f.y, f.y + f.h, [light, mid]), points)
    stroke(ctx, 'rgba(255,230,185,0.35)', 0.7, points.slice(0, 2))
  }
  const t = f.h > 24 ? 6 : 4
  const [l, r, u, d] = [f.x, f.x + f.w, f.y, f.y + f.h]
  if (f.h > 24) board([[l + t, d - t - 5], [r - t - 5, u + t], [r - t, u + t + 5], [l + t + 5, d - t]])
  board([[l, u], [r, u], [r, u + t], [l, u + t]])
  board([[l, d - t], [r, d - t], [r, d], [l, d]])
  board([[l, u], [l + t, u], [l + t, d], [l, d]])
  board([[r - t, u], [r, u], [r, d], [r - t, d]])
  for (const x of [l + t / 2, r - t / 2]) for (const y of [u + t / 2, d - t / 2]) bolt(ctx, x, y, 1, '#8c8e94')
  grain(ctx, f.x, f.y, f.w, f.h, 0.7)
  rect(ctx, 'rgba(255,225,175,0.5)', b.x, b.y + FRONT - 0.7, b.w, 1.2)
}

function stripes(ctx, area, colors, width, slant) {
  inside(ctx, corners(area), () => {
    for (let i = 0, x = area.x - Math.abs(slant); x < area.x + area.w + Math.abs(slant); i++, x += width) {
      polygon(ctx, colors[i % colors.length], [[x, area.y + area.h], [x + slant, area.y], [x + slant + width + 0.5, area.y], [x + width + 0.5, area.y + area.h]])
    }
  })
}

// A shade on a short stem, with its light falling on the wall behind.
function hangingLamp(rgb, shadeColor) {
  return (ctx, x, y) => {
    const g = ctx.createLinearGradient(0, y + 12, 0, y + 150)
    g.addColorStop(0, `rgba(${rgb},0.26)`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    polygon(ctx, g, [[x - 8, y + 12], [x + 8, y + 12], [x + 74, y + 150], [x - 74, y + 150]])
    glow(ctx, x, y + 14, 34, rgb, 0.5)
    rect(ctx, '#14161c', x - 1.2, y - 1, 2.4, 7)
    polygon(ctx, '#0d0f14', [[x - 11, y + 13], [x - 5, y + 4.6], [x + 5, y + 4.6], [x + 11, y + 13]])
    polygon(ctx, gradient(ctx, y + 5, y + 12, [shade(shadeColor, 0.25), shadeColor]), [[x - 9.6, y + 12], [x - 4.4, y + 5.4], [x + 4.4, y + 5.4], [x + 9.6, y + 12]])
    rect(ctx, '#fff6dc', x - 6.5, y + 12, 13, 2.4, 1)
  }
}

const WOOD = { light: '#c99a62', mid: '#9a6c3c', dark: '#5f3e20' }

export const LOOKS = {
  foundry: {
    backdrop: BACKDROPS.foundry,
    floor: (ctx, p) => girder(ctx, p, { top: ['#5b6a87', '#96a6c3'], edge: '#c9d6ec', light: '#7787a6', mid: '#4a5876', dark: '#28324a', worn: 'rgba(150,84,48,0.28)' }),
    ground: (ctx, p) => concrete(ctx, p, { top: ['#56617a', '#8d99b0'], edge: '#b9c4d8', light: '#4a5469', dark: '#1d2331' }),
    box: (ctx, b) => crate(ctx, b, WOOD),
    lamp: hangingLamp('255,214,150', '#3f6a5c'),
    stairs: { tread: ['#66758f', '#aebbd2'], side: ['#55647f', '#2b354c'], edge: '#d4def0', rail: '#e0a43a' },
    escalator: { side: ['#4d5a75', '#232b3f'], glass: '150,200,255', rail: '#23262e' },
    steel: ['#4a5672', '#8a99b8', '#2c354b'],
    lift: '#e2a83c',
    door: '#b5523a',
    around: { earth: '#232a3b', dark: '#141927', wall: '#2a344c', edge: '#8fa3c4' },
  },
  mall: {
    backdrop: BACKDROPS.mall,
    // Cream marble with a brass line along the front
    floor(ctx, p) {
      topSurface(ctx, p, ['#c9bda8', '#f1e9da'])
      const f = front(p)
      rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#dccfb9', '#b3a48c', '#8b7c67']), f.x, f.y, f.w, f.h)
      rect(ctx, gradient(ctx, f.y + 6, f.y + 9, ['#ecd193', '#a37f3f']), f.x, f.y + 6, f.w, 2.6)
      rect(ctx, 'rgba(60,40,25,0.3)', f.x, f.y + 8.6, f.w, 1)
      for (let x = f.x + 90; x < f.x + f.w - 20; x += 90) {
        rect(ctx, 'rgba(80,60,40,0.3)', x, f.y, 1, f.h)
        stroke(ctx, 'rgba(120,98,72,0.4)', 0.9, [[x, p.y - BACK], [x + (x < p.x + p.w / 2 ? -1 : 1), p.y + FRONT]])
      }
      grain(ctx, f.x, f.y, f.w, f.h, 0.25)
      lip(ctx, p, '#fffaf0')
    },
    ground(ctx, p) {
      topSurface(ctx, p, ['#c0b39d', '#eae0cf'])
      const f = front(p)
      rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#b8a88f', '#7b6c59', '#584b3e']), f.x, f.y, f.w, f.h)
      rect(ctx, gradient(ctx, f.y + 8, f.y + 11, ['#ecd193', '#a37f3f']), f.x, f.y + 8, f.w, 3)
      for (let x = f.x + 80; x < f.x + f.w; x += 80) rect(ctx, 'rgba(50,34,20,0.3)', x, f.y, 1.4, f.h)
      grain(ctx, f.x, f.y, f.w, f.h, 0.4)
      lip(ctx, p, '#fffaf0')
    },
    // Low ones are benches of stone and wood, tall ones planters.
    box(ctx, b) {
      const f = front(b)
      if (b.h > 30) {
        rect(ctx, '#2a2119', b.x + 2, b.y - BACK, b.w - 4, BACK + FRONT, 2)
        for (let i = 0; i < b.w * 0.9; i++) {
          const x = b.x + 4 + scatter(i * 3 + b.x) * (b.w - 8)
          stroke(ctx, ['#3f6b48', '#54865a', '#2f5238'][i % 3], 1.8, [[x, b.y], [x + (scatter(i * 7) - 0.5) * 9, b.y - 4 - scatter(i * 5) * 8]])
        }
      } else {
        topSurface(ctx, b, ['#7d6245', '#b8946a'], 2)
        for (const dy of [-3.6, 0]) stroke(ctx, 'rgba(50,30,12,0.5)', 0.8, [[b.x + 2, b.y + dy], [b.x + b.w - 2, b.y + dy]])
      }
      rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#d6cab5', '#8f816c']), f.x, f.y, f.w, f.h, 1.5)
      rect(ctx, gradient(ctx, f.y, f.y + 5, ['#f2eadb', '#c9bca6']), f.x - 1, f.y - 1, f.w + 2, 5, 1.5)
      rect(ctx, 'rgba(0,0,0,0.3)', f.x, f.y + 4.4, f.w, 1.2)
      rect(ctx, 'rgba(255,255,255,0.09)', f.x + 6, f.y + 9, f.w - 12, Math.max(2, f.h - 15), 2)
      grain(ctx, f.x, f.y, f.w, f.h, 0.6)
    },
    lamp(ctx, x, y) {
      const g = ctx.createLinearGradient(0, y, 0, y + 130)
      g.addColorStop(0, 'rgba(255,236,200,0.22)')
      g.addColorStop(1, 'rgba(255,236,200,0)')
      polygon(ctx, g, [[x - 12, y], [x + 12, y], [x + 56, y + 130], [x - 56, y + 130]])
      rect(ctx, '#a88a50', x - 14, y - 1, 28, 3, 1)
      rect(ctx, '#fff8e6', x - 11, y + 0.8, 22, 1.8, 0.9)
    },
    stairs: { tread: ['#c4b69e', '#f1e8d8'], side: ['#cbbda6', '#85765f'], edge: '#fffaf0', rail: '#cfa757' },
    escalator: { side: ['#d3c7b3', '#8d7f6b'], glass: '205,235,235', rail: '#3a3330' },
    steel: ['#a98d58', '#e6cd93', '#77603a'], // brass
    glass: true, // lifts in glass shafts, and glass doors
    lift: '#e6dac4',
    door: '#4f8f92',
    around: { earth: '#5b4e41', dark: '#3a3129', wall: '#7b6d5c', edge: '#d9b871' },
  },
  park: {
    backdrop: BACKDROPS.park,
    // A boardwalk with a painted front, bulbs and bunting
    floor(ctx, p) {
      topSurface(ctx, p, ['#94694a', '#d9a877'])
      for (let x = p.x + 14; x < p.x + p.w - 3; x += 14) {
        const lean = ((p.x + p.w / 2 - x) / p.w) * 6
        stroke(ctx, 'rgba(60,28,20,0.55)', 1, [[x + lean, p.y - BACK], [x, p.y + FRONT]])
      }
      const f = front(p)
      rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#b0485c', '#7a2f49', '#4d2039']), f.x, f.y, f.w, f.h)
      rect(ctx, 'rgba(255,215,130,0.75)', f.x, f.y + 2.4, f.w, 1.2)
      rect(ctx, 'rgba(255,215,130,0.75)', f.x, f.y + f.h - 2.6, f.w, 1.4)
      grain(ctx, f.x, f.y, f.w, f.h, 0.5)
      for (let x = f.x + 12, i = 0; x < f.x + f.w - 6; x += 24, i++) {
        polygon(ctx, ['#e8636b', '#f0c354', '#55bfa6', '#7d86ea'][i % 4], [[x - 9, f.y + f.h - 1], [x + 9, f.y + f.h - 1], [x, f.y + f.h + 12]])
        polygon(ctx, 'rgba(0,0,0,0.18)', [[x, f.y + f.h - 1], [x + 9, f.y + f.h - 1], [x, f.y + f.h + 12]])
        glow(ctx, x, f.y + f.h / 2, 11, '255,205,110', 0.5)
        disc(ctx, x, f.y + f.h / 2, 2.4, '#ffe9b0')
      }
      lip(ctx, p, '#ffd9a8')
    },
    ground(ctx, p) {
      topSurface(ctx, p, ['#41613f', '#7ba063'])
      const f = front(p)
      rect(ctx, gradient(ctx, f.y, f.y + f.h, ['#5d4636', '#3b2c2c', '#261e28']), f.x, f.y, f.w, f.h)
      for (let i = 0; i < f.w / 14; i++) {
        const [x, y, r] = [f.x + scatter(i * 3) * f.w, f.y + 12 + scatter(i * 7) * (f.h - 14), 1.6 + scatter(i) * 4]
        ctx.fillStyle = scatter(i * 5) > 0.5 ? '#75655a' : '#4a3c3c'
        ctx.beginPath()
        ctx.ellipse(x, y, r * 1.4, r, 0, 0, 7)
        ctx.fill()
      }
      grain(ctx, f.x, f.y, f.w, f.h, 1)
      tufts(ctx, p, ['#5c8a4b', '#86ae66', '#446b3e', '#9cc074'], 0.75, 8)
    },
    // Circus podiums
    box(ctx, b) {
      topSurface(ctx, b, ['#a8864f', '#ecc987'], 2)
      const f = front(b)
      stripes(ctx, f, b.h > 30 ? ['#c4424c', '#ecdcc4'] : ['#3f6fb0', '#ecdcc4'], b.w / 6, 0)
      rect(ctx, gradient(ctx, f.y, f.y + f.h, ['rgba(255,255,255,0.12)', 'rgba(30,8,30,0.5)']), f.x, f.y, f.w, f.h)
      for (const y of [f.y, f.y + f.h - 4]) {
        rect(ctx, gradient(ctx, y, y + 4, ['#ffe09a', '#b27d2c']), f.x - 1, y, f.w + 2, 4, 1)
        rect(ctx, 'rgba(0,0,0,0.3)', f.x, y + 4, f.w, 1)
      }
      if (b.h > 30) {
        const [cx, cy] = [b.x + b.w / 2, f.y + f.h / 2]
        disc(ctx, cx, cy + 1, 11.5, 'rgba(0,0,0,0.35)')
        disc(ctx, cx, cy, 11, '#2f4f86')
        polygon(ctx, '#ffd566', Array.from({ length: 10 }, (_, i) => {
          const a = (i * Math.PI) / 5 - Math.PI / 2
          return [cx + Math.cos(a) * (i % 2 ? 3.7 : 8.8), cy + Math.sin(a) * (i % 2 ? 3.7 : 8.8)]
        }))
      }
      grain(ctx, f.x, f.y, f.w, f.h, 0.5)
    },
    lamp: null,
    stairs: { tread: ['#a87c55', '#eebf8c'], side: ['#a2465c', '#542441'], edge: '#ffe0b0', rail: '#ffcf70' },
    escalator: { side: ['#8c4460', '#42213f'], glass: '255,200,230', rail: '#2a1a2c' },
    steel: ['#6b3f63', '#c98a8f', '#45284a'],
    lift: '#f0b64e',
    door: '#3d7f8f',
    around: { earth: '#33272c', dark: '#1f1822', wall: '#4a2a44', edge: '#ffd45e' },
  },
  cave: {
    backdrop: BACKDROPS.cave,
    floor(ctx, p) {
      topSurface(ctx, p, ['#55676a', '#9fb0a9'])
      grain(ctx, p.x + 3, p.y - BACK, p.w - 6, BACK + FRONT, 1)
      rock(ctx, p, { light: '#71827f', mid: '#4a5a5c', dark: '#273337' }, true)
      rect(ctx, 'rgba(215,235,225,0.35)', p.x, p.y + FRONT - 0.7, p.w, 1.2)
      tufts(ctx, p, ['#5f8f63', '#47714f', '#7aa86f', '#36583f'], 0.45, 9)
    },
    ground(ctx, p) {
      topSurface(ctx, p, ['#4d5f61', '#8b9d96'])
      grain(ctx, p.x + 3, p.y - BACK, p.w - 6, BACK + FRONT, 1)
      rock(ctx, p, { light: '#5b6c6b', mid: '#36454a', dark: '#192227' }, false)
      tufts(ctx, p, ['#5f8f63', '#47714f', '#7aa86f', '#36583f'], 0.35, 8)
    },
    // Hewn boulders
    box(ctx, b) {
      topSurface(ctx, b, ['#6b7a7b', '#b7c3bd'], 4)
      rock(ctx, b, { light: '#8d9a98', mid: '#64716f', dark: '#39464a' }, false)
      const f = front(b)
      stroke(ctx, 'rgba(230,245,240,0.4)', 1.2, [[f.x + 0.6, f.y + f.h - 2], [f.x + 0.6, f.y], [f.x + f.w - 1, f.y]])
      stroke(ctx, 'rgba(0,0,0,0.4)', 1.4, [[f.x + f.w - 0.7, f.y + 1], [f.x + f.w - 0.7, f.y + f.h]])
      tufts(ctx, b, ['#5f8f63', '#47714f', '#7aa86f'], 0.22, 7)
    },
    lamp(ctx, x, y) { // a miner's lantern
      glow(ctx, x, y + 18, 110, '255,190,110', 0.34)
      stroke(ctx, '#0f1518', 1.2, [[x, y - 2], [x, y + 9]])
      rect(ctx, '#1c1712', x - 5, y + 9, 10, 3, 1)
      rect(ctx, '#ffd890', x - 4, y + 12, 8, 9, 1.5)
      disc(ctx, x, y + 17, 2.4, '#fff7dd')
      for (const dx of [-4, 0, 4]) stroke(ctx, '#1c1712', 0.9, [[x + dx, y + 12], [x + dx, y + 21]])
      rect(ctx, '#1c1712', x - 5.4, y + 21, 10.8, 2.6, 1)
    },
    stairs: { tread: ['#7b6241', '#bd9b6c'], side: ['#7a5e3c', '#3d2f20'], edge: '#ddc293', rail: '#a98a58', rope: true },
    escalator: { side: ['#4a5a5e', '#253136'], glass: '150,225,220', rail: '#1c2326' },
    steel: ['#5c4a30', '#9a7d50', '#3a2e1e'],
    lift: '#b98a4a',
    door: '#7a5a38',
    around: { earth: '#222d31', dark: '#141b1e', wall: '#2c3a3f', edge: '#5f8f63' },
  },
  construction: {
    backdrop: BACKDROPS.construction,
    floor: (ctx, p) => girder(ctx, p, { top: ['#8c8a86', '#c9c5bc'], edge: '#efeae0', light: '#d9764a', mid: '#a94e2c', dark: '#5c2716', worn: 'rgba(70,26,12,0.35)' }),
    ground(ctx, p) {
      concrete(ctx, p, { top: ['#7a6450', '#b59a78'], edge: '#d3ba96', light: '#6a5443', dark: '#2c2329' })
      for (let i = 0; i < p.w / 9; i++) {
        const x = p.x + scatter(i * 3) * p.w
        const r = 1 + scatter(i) * 2
        disc(ctx, x, p.y - 4 + scatter(i * 7) * 6, r, ['#8d7a66', '#c5b196', '#6b5a4b'][i % 3])
      }
    },
    // Low ones are concrete barriers, tall ones pallets of bricks.
    box(ctx, b) {
      const f = front(b)
      if (b.h <= 30) {
        topSurface(ctx, b, ['#8f8d88', '#d6d2c8'], 2)
        rect(ctx, '#d8a62a', f.x, f.y, f.w, f.h)
        stripes(ctx, f, ['#e9b52f', '#24211f'], 9, 10)
        rect(ctx, gradient(ctx, f.y, f.y + f.h, ['rgba(255,255,255,0.22)', 'rgba(20,10,0,0.42)']), f.x, f.y, f.w, f.h)
        rect(ctx, gradient(ctx, f.y + f.h - 5, f.y + f.h, ['#a5a19a', '#67635f']), f.x, f.y + f.h - 5, f.w, 5)
        grain(ctx, f.x, f.y, f.w, f.h, 0.9)
        lip(ctx, b, '#fff1c4')
        return
      }
      topSurface(ctx, b, ['#8a4631', '#c87251'], 2)
      rect(ctx, '#4d2a20', f.x, f.y, f.w, f.h)
      const rows = 5
      const tall = (f.h - 7) / rows
      for (let row = 0; row < rows; row++) {
        for (let x = f.x - (row % 2 ? 6 : 0); x < f.x + f.w; x += 12) {
          const [l, r] = [Math.max(f.x, x), Math.min(f.x + f.w, x + 11.2)]
          if (r <= l) continue
          const y = f.y + row * tall
          rect(ctx, gradient(ctx, y, y + tall, [shade('#c05f40', (scatter(x + row * 7) - 0.4) * 0.35), '#8c3f2a']), l, y, r - l, tall - 0.9, 0.6)
        }
      }
      for (const x of [f.x + f.w * 0.25, f.x + f.w * 0.75]) rect(ctx, 'rgba(230,235,240,0.5)', x - 1, f.y, 2, f.h - 7)
      rect(ctx, '#1f1511', f.x, f.y + f.h - 7, f.w, 7)
      rect(ctx, '#b98a55', f.x, f.y + f.h - 7, f.w, 2.4)
      for (const x of [f.x, f.x + f.w / 2 - 4, f.x + f.w - 8]) rect(ctx, '#a17443', x, f.y + f.h - 5, 8, 5)
      grain(ctx, f.x, f.y, f.w, f.h, 0.8)
      lip(ctx, b, '#efa284')
    },
    lamp: hangingLamp('255,226,170', '#c98f22'),
    stairs: { tread: ['#8f8d88', '#d9d5ca'], side: ['#d09a35', '#6d4a14'], edge: '#f4efe2', rail: '#f0c04a' },
    escalator: { side: ['#6b6460', '#352f31'], glass: '255,220,170', rail: '#231f20' },
    steel: ['#7d5b22', '#d8a23a', '#4e3714'],
    lift: '#f0b32e',
    door: '#c1762c',
    around: { earth: '#3b3033', dark: '#231c22', wall: '#4d2f28', edge: '#efb936' },
  },
  jungle,
  space,
  reef,
  retro,
  arcade,
}

// The ground below the arena and the walls beside it, which a following camera can see.
export function drawEarth(ctx, theme, w, h) {
  const { earth, dark } = LOOKS[theme].around
  rect(ctx, gradient(ctx, 0, h, [earth, dark]), 0, 0, w, h)
  for (let i = 0; i < (w * h) / 2600; i++) {
    const [x, y, r] = [scatter(i * 3) * w, scatter(i * 7) * h, 2 + scatter(i) * 8]
    polygon(ctx, scatter(i * 5) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.18)', [[x - r, y], [x - r * 0.3, y - r * 0.6], [x + r, y - r * 0.2], [x + r * 0.6, y + r * 0.6], [x - r * 0.5, y + r * 0.5]])
  }
  grain(ctx, 0, 0, w, h, 1)
}

// What a following camera sees over the arena: its topmost line carried on upwards, blurred, into the dark.
export function drawAbove(ctx, theme, arena, w, h) {
  const strips = 48
  const line = document.createElement('canvas')
  line.width = arena.width
  line.height = 1
  const c = line.getContext('2d', { willReadFrequently: true })
  c.drawImage(arena, 0, 0)
  const { data } = c.getImageData(0, 0, arena.width, 1)
  const size = Math.floor(arena.width / strips)
  // The middle value of each strip, so that a star or the frame of a door makes no streak.
  const middle = (strip, part) => Array.from({ length: size }, (_, i) => data[(strip * size + i) * 4 + part]).sort((x, y) => x - y)[size >> 1]
  line.width = strips
  for (let i = 0; i < strips; i++) rect(c, `rgb(${[0, 1, 2].map((part) => middle(i, part))})`, i, 0, 1, 1)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(line, 0, 0, w, h)
  ctx.globalAlpha = 0.75
  rect(ctx, gradient(ctx, 0, h, [LOOKS[theme].around.dark, `${LOOKS[theme].around.dark}00`]), 0, 0, w, h)
  ctx.globalAlpha = 1
}

export function drawWall(ctx, theme, w, h) {
  const look = LOOKS[theme]
  const { wall, dark, edge } = look.around
  rect(ctx, wall, 0, 0, w, h)
  if (look.wall) {
    look.wall(ctx, w, h)
    return
  }
  for (let row = 0, y = 0; y < h; row++, y += 24) {
    for (let x = row % 2 ? -24 : 0; x < w; x += 48) {
      rect(ctx, `rgba(${scatter(x + y * 3) > 0.5 ? '255,255,255' : '0,0,0'},${scatter(x * 3 + y) * 0.09})`, x + 1, y + 1, 46, 22, 1)
      rect(ctx, 'rgba(255,255,255,0.05)', x + 1, y + 1, 46, 1)
    }
    rect(ctx, dark, 0, y - 1, w, 2)
    for (let x = row % 2 ? 24 : 48; x < w; x += 48) rect(ctx, dark, x - 1, y, 2, 24)
  }
  grain(ctx, 0, 0, w, h, 0.8)
  rect(ctx, edge, w - 3, 0, 3, h)
  rect(ctx, 'rgba(0,0,0,0.4)', w - 9, 0, 6, h)
}


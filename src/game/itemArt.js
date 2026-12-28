// Small things that move or lie around, each drawn once: name -> [width, height, draw, sharpness].
// They are drawn larger than they appear (`sharpness` times) and shrunk again, so they stay crisp.
import { across, bolt, disc, gradient, polygon, rect, stroke } from './draw.js'
import { drawGun } from './gunArt.js'

const EDGE = '#0c0d10'

function soft(c, size, stops) {
  const r = size / 2
  const g = c.createRadialGradient(r, r, 0, r, r, r)
  for (const [at, alpha] of stops) g.addColorStop(at, `rgba(255,255,255,${alpha})`)
  c.fillStyle = g
  c.fillRect(0, 0, size, size)
}

// A case seen from slightly above. Its foot is at y = h.
function box(c, x, y, w, h, { lid, front, edge }) {
  rect(c, EDGE, x - 0.8, y - 0.8, w + 1.6, h + 1.6, 2.4)
  rect(c, gradient(c, y + 5, y + h, front), x, y + 4, w, h - 4, 1.8)
  polygon(c, gradient(c, y, y + 6, lid), [[x + 1.6, y], [x + w - 1.6, y], [x + w, y + 5.5], [x, y + 5.5]])
  stroke(c, edge, 0.7, [[x + 0.8, y + 5.6], [x + w - 0.8, y + 5.6]])
  stroke(c, 'rgba(0,0,0,0.35)', 0.8, [[x + 0.6, y + 7], [x + w - 0.6, y + 7]])
}

function grenade(c) {
  // Lever, pin and a ribbed body
  rect(c, EDGE, 4.4, 0.6, 5, 4.4, 1)
  rect(c, '#8e949c', 5, 1.2, 3.6, 3.2, 0.6)
  stroke(c, '#b9c0c8', 1.1, [[7.4, 1.4], [11, 3.2], [11.8, 8]])
  c.strokeStyle = '#d8c070'
  c.lineWidth = 0.8
  c.beginPath()
  c.arc(3.2, 2.6, 1.7, 0, 7)
  c.stroke()
  c.fillStyle = EDGE
  c.beginPath()
  c.ellipse(6.8, 10.2, 5.4, 5.8, 0, 0, 7)
  c.fill()
  const g = c.createRadialGradient(5, 7.6, 0.6, 6.8, 10.2, 6)
  g.addColorStop(0, '#b3cb74')
  g.addColorStop(0.5, '#66813a')
  g.addColorStop(1, '#2f3f19')
  c.fillStyle = g
  c.beginPath()
  c.ellipse(6.8, 10.2, 4.7, 5.1, 0, 0, 7)
  c.fill()
  for (const y of [8, 10.4, 12.8]) stroke(c, 'rgba(15,25,5,0.5)', 0.6, [[2.8, y], [10.8, y]])
  for (const x of [4.8, 7, 9.2]) stroke(c, 'rgba(15,25,5,0.4)', 0.6, [[x, 5.8], [x, 14.8]])
}

// A picture with a thin edge in another colour, so that dark things stand out against a dark arena.
function outlined(c, color, width, draw) {
  const copy = (paint) => {
    const canvas = document.createElement('canvas')
    canvas.width = c.canvas.width
    canvas.height = c.canvas.height
    const ctx = canvas.getContext('2d')
    ctx.setTransform(c.getTransform())
    paint(ctx)
    return canvas
  }
  const picture = copy(draw)
  const flat = copy((ctx) => {
    draw(ctx)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = color
    ctx.fillRect(0, 0, c.canvas.width, c.canvas.height)
  })
  const far = width * c.getTransform().a
  c.setTransform(1, 0, 0, 1, 0, 0)
  for (const [x, y] of [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]]) c.drawImage(flat, x * far, y * far)
  c.drawImage(picture, 0, 0)
}

export const PARTS = {
  bullet: [26, 8, (c) => {
    c.fillStyle = across(c, 0, 26, ['rgba(255,150,40,0)', 'rgba(255,190,70,0.65)', '#fff6d8'])
    c.beginPath()
    c.moveTo(0, 4)
    c.quadraticCurveTo(16, 1.2, 23, 1.6)
    c.quadraticCurveTo(26, 4, 23, 6.4)
    c.quadraticCurveTo(16, 6.8, 0, 4)
    c.fill()
    disc(c, 22.4, 4, 1.7, '#ffffff')
  }, 3],
  pellets: [28, 18, (c) => {
    for (const [x, y, r] of [[23, 9, 1.9], [18, 4, 1.7], [18, 14, 1.7], [13, 8, 1.5], [9, 12, 1.3], [8, 4.4, 1.3]]) {
      rect(c, across(c, x - 8, x, ['rgba(255,170,50,0)', 'rgba(255,210,110,0.85)']), x - 8, y - 0.8, 8, 1.6, 0.8)
      disc(c, x, y, r, '#fff6d8')
    }
  }, 3],
  // A sniper's bullet: a long, cold streak
  tracer: [90, 7, (c) => {
    c.fillStyle = across(c, 0, 90, ['rgba(120,200,255,0)', 'rgba(170,225,255,0.5)', '#f4fbff'])
    c.beginPath()
    c.moveTo(0, 3.5)
    c.lineTo(84, 1.6)
    c.quadraticCurveTo(90, 3.5, 84, 5.4)
    c.fill()
    rect(c, '#ffffff', 70, 2.7, 17, 1.6, 0.8)
  }, 3],
  // The flame is behind the fins
  rocket: [44, 14, (c) => {
    polygon(c, 'rgba(255,130,40,0.75)', [[17, 3.6], [8, 4.6], [0, 7], [8, 9.4], [17, 10.4]])
    polygon(c, '#ffe59a', [[17, 5], [10, 5.8], [6, 7], [10, 8.2], [17, 9]])
    for (const way of [-1, 1]) polygon(c, EDGE, [[16, 7], [13.4, 7 + way * 6.6], [18, 7 + way * 6.6], [23, 7 + way * 2]])
    for (const way of [-1, 1]) polygon(c, '#7f8a52', [[17, 7], [14.8, 7 + way * 5.8], [17.6, 7 + way * 5.8], [22, 7 + way * 2]])
    rect(c, EDGE, 15.4, 3.2, 20, 7.6, 1.6)
    rect(c, gradient(c, 4, 10, ['#a9b67a', '#6b7843', '#3a4424']), 16, 3.8, 19, 6.4, 1.2)
    rect(c, '#e8b23a', 29, 3.8, 2.4, 6.4)
    polygon(c, EDGE, [[34, 2.6], [39, 3.6], [44, 7], [39, 10.4], [34, 11.4]])
    polygon(c, gradient(c, 3, 11, ['#ff9a5c', '#d8431f', '#7a1c0c']), [[34.6, 3.4], [38.8, 4.3], [42.8, 7], [38.8, 9.7], [34.6, 10.6]])
  }, 3],
  // What a knife leaves in the air
  slash: [34, 30, (c) => {
    c.fillStyle = across(c, 0, 34, ['rgba(255,255,255,0)', 'rgba(225,240,255,0.95)'])
    c.beginPath()
    c.moveTo(4, 1)
    c.quadraticCurveTo(40, 10, 24, 29)
    c.quadraticCurveTo(28, 13, 4, 1)
    c.fill()
  }, 3],
  // Soft shapes, tinted and scaled by whatever uses them
  glow: [90, 90, (c) => soft(c, 90, [[0, 0.9], [0.2, 0.55], [0.5, 0.18], [1, 0]]), 1],
  spark: [12, 12, (c) => soft(c, 12, [[0, 1], [0.35, 0.8], [1, 0]]), 1],
  puff: [64, 64, (c) => {
    for (const [x, y, r] of [[32, 32, 26], [22, 26, 16], [42, 28, 17], [28, 42, 16], [40, 42, 14]]) {
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, 'rgba(255,255,255,0.42)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.fillRect(0, 0, 64, 64)
    }
  }, 1],
  shadow: [44, 14, (c) => {
    c.translate(22, 7)
    c.scale(1, 0.3)
    const g = c.createRadialGradient(0, 0, 1, 0, 0, 21)
    g.addColorStop(0, 'rgba(0,0,0,0.62)')
    g.addColorStop(0.5, 'rgba(0,0,0,0.38)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = g
    c.fillRect(-22, -22, 44, 44)
  }, 2],
  muzzle: [34, 26, (c) => {
    const flame = (color, long, wide) => polygon(c, color, [[2, 13], [8, 13 - wide], [12, 13 - wide * 0.5], [long * 0.7, 13 - wide * 1.1], [long * 0.72, 13 - wide * 0.4], [long, 13], [long * 0.72, 13 + wide * 0.4], [long * 0.7, 13 + wide * 1.1], [12, 13 + wide * 0.5], [8, 13 + wide]])
    flame('rgba(255,140,40,0.75)', 33, 10)
    flame('#ffd36b', 26, 6.4)
    flame('#fffbe8', 18, 3.4)
  }, 3],
  shell: [6, 3, (c) => rect(c, gradient(c, 0, 3, ['#ffe79a', '#d29a34', '#7d5414']), 0, 0, 6, 3, 0.8), 3],

  // Blood: a drop in the air, and what it leaves on a floor seen from low down
  drop: [8, 8, (c) => {
    disc(c, 4, 4, 3.4, '#7d0d12')
    disc(c, 3.7, 3.6, 2.6, '#b5161c')
    disc(c, 2.9, 2.8, 0.8, 'rgba(255,190,190,0.7)')
  }, 3],
  ...Object.fromEntries([0, 1, 2].map((kind) => [`stain${kind}`, [30, 12, (c) => {
    const blots = [
      [[15, 5, 9, 3], [6, 6.4, 3, 1.4], [24, 4, 3.4, 1.4], [28, 6.6, 1, 0.6]],
      [[13, 5.4, 7, 2.6], [20, 4.4, 6, 2], [3, 4.4, 1.6, 0.8], [27.4, 6, 1.4, 0.7]],
      [[16, 5, 11, 3.4], [8, 4, 5, 2], [3, 6.6, 1.3, 0.7], [26, 7, 2.4, 1]],
    ][kind]
    for (const [fill, grow] of [['#4a060a', 0.7], ['#8a1015', 0]]) {
      c.fillStyle = fill
      for (const [x, y, rx, ry] of blots) {
        c.beginPath()
        c.ellipse(x, y, rx + grow, ry + grow * 0.6, 0, 0, 7)
        c.fill()
      }
    }
    // A run down the front edge, and a wet shine
    rect(c, '#8a1015', 11 + kind * 3, 6, 1.7, 5 - kind, 0.8)
    c.fillStyle = 'rgba(255,150,150,0.35)'
    c.beginPath()
    c.ellipse(13, 3.9, 4, 0.7, 0, 0, 7)
    c.fill()
  }, 3]])),

  health: [30, 28, (c) => {
    stroke(c, EDGE, 3, [[10.5, 8], [10.5, 4.6], [18.5, 4.6], [18.5, 8]])
    stroke(c, '#9aa3b0', 1.6, [[10.5, 8], [10.5, 4.6], [18.5, 4.6], [18.5, 8]])
    box(c, 3, 7, 23, 20, { lid: ['#ffffff', '#dde3ec'], front: ['#fafbfd', '#b9c2d0'], edge: '#ffffff' })
    disc(c, 14.5, 19, 6.2, '#ffffff')
    rect(c, '#a81f28', 12.3, 14.2, 4.6, 9.8, 0.8)
    rect(c, '#a81f28', 9.7, 16.8, 9.8, 4.6, 0.8)
    rect(c, '#e2333d', 12.8, 14.6, 3.6, 8.8, 0.6)
    rect(c, '#e2333d', 10.1, 17.2, 8.9, 3.6, 0.6)
    for (const x of [6, 21.5]) rect(c, '#7f8997', x, 11.6, 2, 3, 0.4)
  }, 3],
  grenade: [14, 17, grenade, 3],
  grenadeBox: [30, 28, (c) => {
    for (const x of [3, 14.4]) {
      c.save()
      c.translate(x, 1)
      c.scale(0.92, 0.92)
      grenade(c)
      c.restore()
    }
    box(c, 2, 12, 25, 15, { lid: ['#8a7a4a', '#66592f'], front: ['#6b5e36', '#3b331a'], edge: '#c7b67c' })
    for (const y of [20, 23.4]) stroke(c, 'rgba(0,0,0,0.3)', 0.7, [[3, y], [26, y]])
    for (const x of [4.4, 24.6]) for (const y of [19, 25]) bolt(c, x, y, 0.8, '#b3a878')
    rect(c, '#ffd866', 10, 19.4, 9, 4.6, 0.6)
    stroke(c, '#3b331a', 1, [[12, 21.7], [17, 21.7]])
  }, 3],
  ...Object.fromEntries([['gun', 7.5], ['machineGun', 16], ['sniper', 16], ['shotgun', 16], ['bazooka', 18.5]].map(([gun, left]) => [gun, [gun === 'gun' ? 22 : 48, 22, (c) => outlined(c, 'rgba(232,240,255,0.85)', 0.8, (ctx) => {
    ctx.translate(left, 9.5)
    drawGun(ctx, gun)
  }), 4]])),

  // A doorway of light in the arena's side wall, which is on the left: the light, tinted in the portal's
  // colour, the waves that rise through it, and the frame.
  portal: [24, 72, (c) => {
    const light = c.createLinearGradient(0, 0, 24, 0)
    for (const [at, alpha] of [[0, 1], [0.45, 0.8], [1, 0.4]]) light.addColorStop(at, `rgba(255,255,255,${alpha})`)
    rect(c, '#1a2030', 0, 0, 24, 72)
    rect(c, light, 0, 0, 24, 72)
  }, 2],
  portalWave: [24, 16, (c) => {
    c.lineCap = 'round'
    for (const [width, alpha] of [[5, 0.25], [1.8, 0.95]]) stroke(c, `rgba(255,255,255,${alpha})`, width, [[3, 11], [10, 5], [18, 11]])
  }, 2],
  portalFrame: [24, 72, (c) => {
    // Lintel, sill and the post on the open side.
    for (const [x, y, w, h] of [[0, 0, 24, 6], [0, 68, 24, 4], [19, 0, 5, 72]]) rect(c, '#0c1018', x, y, w, h)
    for (const [x, y, w, h] of [[0, 1, 23, 3.4], [0, 69, 23, 2], [20.2, 1, 2.6, 70]]) rect(c, '#a9b4c8', x, y, w, h)
    for (let y = 9; y < 68; y += 9) disc(c, 21.5, y, 1.3, '#ffffff')
  }, 2],
  // One moving step of an escalator
  step: [20, 11, (c) => {
    rect(c, '#0e1219', 0, 0, 20, 11, 1)
    rect(c, gradient(c, 0, 4, ['#eef3fb', '#8b98ad']), 0.4, 0.4, 19.2, 3.2, 0.6)
    for (let x = 2; x < 19; x += 2) rect(c, 'rgba(20,28,42,0.55)', x, 0.8, 0.8, 2.6)
    rect(c, '#ffc23d', 0.4, 3.5, 19.2, 1)
    rect(c, gradient(c, 4, 11, ['#5a6880', '#262f40']), 0.4, 4.6, 19.2, 6)
    for (let x = 2; x < 19; x += 2.4) rect(c, 'rgba(255,255,255,0.13)', x, 5, 0.7, 5.4)
  }, 3],
}

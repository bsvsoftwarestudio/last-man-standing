// Draws the still parts of any level onto one canvas. The depth is an illusion: every surface
// gets a lit top that recedes upwards and a shaded front.
import { CONFIG } from '../config.js'

const { width: W, height: H } = CONFIG.world
const FRONT = 4 // how far the top surface comes forward of the feet line
const BACK = 8 // how far it recedes behind it
const SKEW = 7

export function drawArena(ctx, geom) {
  drawBackdrop(ctx)
  for (const lift of geom.lifts) drawShaft(ctx, lift)
  const platforms = geom.solids.filter((s) => s.type === 'platform')
  for (const p of platforms) castShadow(ctx, p)
  for (const s of geom.slopes) drawSlope(ctx, s)
  for (const p of platforms) drawBlock(ctx, p, p.h > 30 ? GROUND : STEEL)
  for (const p of platforms) drawTrim(ctx, p)
  for (const b of geom.solids.filter((s) => s.type === 'box')) drawCrate(ctx, b)
}

const STEEL = { top: ['#8fa3c4', '#6d82a6'], front: ['#4d5f82', '#2f3b58'], side: '#26304a' }
const GROUND = { top: ['#7d8ca8', '#5f6f8e'], front: ['#3c4865', '#1b2236'], side: '#1b2236' }
const CRATE = { top: ['#e2b06a', '#c8924c'], front: ['#a8733a', '#7a4f25'], side: '#5f3c1b' }

function gradient(ctx, y0, y1, [a, b]) {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  return g
}

function polygon(ctx, fill, points) {
  ctx.fillStyle = fill
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  ctx.fill()
}

export function drawBlock(ctx, { x, y, w, h }, look) {
  const front = y + FRONT
  const back = y - BACK
  polygon(ctx, look.side, [[x + w, front], [x + w + SKEW, back], [x + w + SKEW, y + h - BACK], [x + w, y + h]])
  polygon(ctx, gradient(ctx, back, front, look.top), [[x, front], [x + SKEW, back], [x + w + SKEW, back], [x + w, front]])
  polygon(ctx, gradient(ctx, front, y + h, look.front), [[x, front], [x + w, front], [x + w, y + h], [x, y + h]])
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.fillRect(x, front - 1, w, 1.5)
}

function drawTrim(ctx, { x, y, w, h }) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  for (let i = x + 12; i < x + w - 6; i += 32) {
    ctx.beginPath()
    ctx.arc(i, y + FRONT + (h > 30 ? 12 : 8), 1.8, 0, 7)
    ctx.fill()
  }
}

function castShadow(ctx, { x, y, w, h }) {
  ctx.save()
  ctx.filter = 'blur(7px)'
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.fillRect(x + 12, y + 14, w, h + 8)
  ctx.restore()
}

function drawBackdrop(ctx) {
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

function drawShaft(ctx, { x, y, w, travel }) {
  const top = y - 50
  ctx.fillStyle = 'rgba(6,10,20,0.5)'
  ctx.fillRect(x + 4, top, w - 8, travel + 50)
  for (const rail of [x + 6, x + w - 10]) {
    ctx.fillStyle = '#5d6f94'
    ctx.fillRect(rail, top, 4, travel + 50)
    ctx.fillStyle = 'rgba(255,255,255,0.2)'
    ctx.fillRect(rail, top, 1, travel + 50)
  }
}

function drawSlope(ctx, s) {
  const steps = Math.max(2, Math.round(s.h / 12))
  const run = s.w / steps
  const rise = s.h / steps
  const moving = s.type === 'escalator'
  const right = s.direction === 'right'
  const foot = s.y + s.h
  const at = (i) => (right ? s.x + i * run : s.x + s.w - i * run)
  const way = right ? 1 : -1

  // The side: a sloping beam under the steps
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 8
  polygon(ctx, moving ? '#27324d' : '#34415f', [
    [at(0), foot], [at(steps), s.y + 2], [at(steps), s.y + 26], [at(0) + way * Math.min(34, s.w / 3), foot],
  ])
  ctx.restore()

  if (moving) {
    // Steps move, so the scene draws them. Here: the belt and a handrail.
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#141b2e'
    ctx.lineWidth = 9
    line(ctx, at(0), foot + 1, at(steps), s.y + 3)
    ctx.strokeStyle = 'rgba(120,200,255,0.14)'
    ctx.lineWidth = 22
    line(ctx, at(0), foot - 17, at(steps), s.y - 17)
    ctx.strokeStyle = '#ffb648'
    ctx.lineWidth = 4
    line(ctx, at(0), foot - 30, at(steps), s.y - 30)
    return
  }
  for (let i = 0; i < steps; i++) {
    const x = Math.min(at(i), at(i + 1))
    const y = foot - (i + 0.5) * rise
    ctx.fillStyle = '#93a6c8'
    ctx.fillRect(x + 1, y - 4, run, 5)
    ctx.fillStyle = '#50628a'
    ctx.fillRect(x, y + 1, run, rise)
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.fillRect(x, y, run, 1)
  }
  ctx.strokeStyle = 'rgba(170,190,225,0.55)'
  ctx.lineWidth = 2
  line(ctx, at(0), foot - 32, at(steps), s.y - 32)
  for (let i = 0; i <= steps; i += 3) line(ctx, at(i), foot - i * rise, at(i), foot - i * rise - 32)
}

function line(ctx, x0, y0, x1, y1) {
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()
}

function drawCrate(ctx, box) {
  const { x, y, w, h } = box
  ctx.save()
  ctx.filter = 'blur(4px)'
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.fillRect(x + 4, y + h - 5, w + 12, 9)
  ctx.restore()
  drawBlock(ctx, box, CRATE)
  ctx.strokeStyle = 'rgba(60,34,12,0.6)'
  ctx.lineWidth = 3
  ctx.strokeRect(x + 4, y + 9, w - 8, h - 14)
  line(ctx, x + 5, y + 10, x + w - 5, y + h - 6)
}

// Small moving parts, each drawn once: name -> [width, height, draw].
export const PARTS = {
  bullet: [22, 8, (c) => {
    const g = c.createLinearGradient(0, 0, 22, 0)
    g.addColorStop(0, 'rgba(255,190,60,0)')
    g.addColorStop(0.6, '#ffc94d')
    g.addColorStop(1, '#fffbe0')
    c.fillStyle = g
    c.beginPath()
    c.roundRect(0, 1, 22, 6, 3)
    c.fill()
  }],
  pellets: [26, 18, (c) => {
    for (const [x, y, r] of [[21, 9, 2.4], [16, 4, 2], [16, 14, 2], [11, 8, 1.8], [7, 12, 1.5], [6, 4, 1.5]]) {
      c.fillStyle = 'rgba(255,190,60,0.45)'
      c.fillRect(x - 6, y - 1, 6, 2)
      c.fillStyle = '#fff3c4'
      c.beginPath()
      c.arc(x, y, r, 0, 7)
      c.fill()
    }
  }],
  // Behind the guns lying around, so that they catch the eye.
  glow: [90, 90, (c) => {
    const g = c.createRadialGradient(45, 45, 4, 45, 45, 45)
    g.addColorStop(0, 'rgba(255,255,255,0.9)')
    g.addColorStop(0.35, 'rgba(255,255,255,0.4)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 90, 90)
  }],
  spark: [12, 12, (c) => {
    const g = c.createRadialGradient(6, 6, 0, 6, 6, 6)
    g.addColorStop(0, '#fff')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 12, 12)
  }],
  shadow: [40, 12, (c) => {
    c.translate(20, 6)
    c.scale(1, 0.28)
    const g = c.createRadialGradient(0, 0, 2, 0, 0, 19)
    g.addColorStop(0, 'rgba(0,0,0,0.6)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = g
    c.fillRect(-20, -20, 40, 40)
  }],
  ammo: [30, 28, (c) => {
    drawBlock(c, { x: 2, y: 10, w: 20, h: 16 }, { top: ['#a6f08a', '#7fd163'], front: ['#4d9a3b', '#2f6a24'], side: '#234f1b' })
    c.fillStyle = '#ffd866'
    for (const x of [6, 11, 16]) {
      c.beginPath()
      c.roundRect(x, 16, 3, 8, 1.5)
      c.fill()
    }
  }],
  health: [30, 28, (c) => {
    drawBlock(c, { x: 2, y: 10, w: 20, h: 16 }, { top: ['#ffffff', '#dfe5ee'], front: ['#f4f6fa', '#c3cbd8'], side: '#8f99aa' })
    c.fillStyle = '#d8313a'
    c.fillRect(10, 15, 4, 10)
    c.fillRect(7, 18, 10, 4)
  }],
  grenade: [12, 14, (c) => {
    c.fillStyle = '#20241a'
    c.fillRect(4, 0, 4, 4)
    c.fillRect(7, 1, 4, 2)
    c.fillStyle = '#5f7a35'
    c.beginPath()
    c.ellipse(6, 9, 5, 5, 0, 0, 7)
    c.fill()
    c.fillStyle = 'rgba(255,255,255,0.35)'
    c.fillRect(3, 6, 3, 2)
  }],
  grenadeBox: [30, 28, (c) => {
    drawBlock(c, { x: 2, y: 14, w: 20, h: 12 }, { top: ['#8b8f5a', '#6f7345'], front: ['#5a5e36', '#393c22'], side: '#2a2c19' })
    for (const x of [1, 9]) {
      c.save()
      c.translate(x + 1, 2)
      PARTS.grenade[2](c)
      c.restore()
    }
  }],
  machineGun: [40, 16, (c) => {
    c.fillStyle = '#17181c'
    c.fillRect(0, 4, 9, 6)
    c.fillRect(8, 3, 18, 6)
    c.fillRect(26, 4.5, 13, 2.6)
    c.fillRect(10, 8, 3.5, 6)
    c.fillStyle = '#c99a3b'
    c.fillRect(16, 9, 6, 6)
    c.fillStyle = '#9aa4b5'
    c.fillRect(9, 3, 16, 1.2)
    c.fillRect(27, 4.5, 11, 0.8)
  }],
  shotgun: [40, 16, (c) => {
    c.fillStyle = '#8a4b22'
    c.beginPath()
    c.moveTo(0, 6)
    c.lineTo(11, 3)
    c.lineTo(13, 8)
    c.lineTo(2, 13)
    c.fill()
    c.fillStyle = '#17181c'
    c.fillRect(10, 3, 30, 3)
    c.fillRect(10, 6.5, 28, 2.5)
    c.fillStyle = '#a35c2c'
    c.fillRect(20, 7, 11, 4.5)
    c.fillStyle = '#c4ccd9'
    c.fillRect(12, 3, 27, 1)
  }],
  step: [18, 8, (c) => {
    c.fillStyle = '#b9c6de'
    c.fillRect(0, 0, 18, 3)
    c.fillStyle = '#ffb648'
    c.fillRect(0, 3, 18, 1.5)
    c.fillStyle = '#4a5878'
    c.fillRect(0, 4.5, 18, 3.5)
  }],
}

export function drawLift(ctx, w) {
  drawBlock(ctx, { x: 0, y: BACK, w, h: 16 }, { top: ['#ffd98a', '#f0b04a'], front: ['#c07a22', '#7d4b12'], side: '#5d370c' })
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, BACK + 7, w, 6)
  ctx.clip()
  ctx.fillStyle = 'rgba(30,20,5,0.55)'
  for (let x = -6; x < w; x += 14) polygon(ctx, ctx.fillStyle, [[x, BACK + 13], [x + 6, BACK + 7], [x + 12, BACK + 7], [x + 6, BACK + 13]])
  ctx.restore()
}

export const LIFT_TOP = BACK
export const LIFT_EXTRA = { w: SKEW + 1, h: BACK + 18 }

export function drawDoor(ctx, h) {
  const w = CONFIG.door.width
  const g = ctx.createLinearGradient(0, 0, w, 0)
  g.addColorStop(0, '#e0704f')
  g.addColorStop(1, '#a13f2a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  polygon(ctx, '#7a2c1c', [[w, 0], [w + 5, 0], [w + 5, h - 6], [w, h]])
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.fillRect(0, 0, 1.5, h)
  ctx.fillStyle = '#ffe09a'
  ctx.fillRect(3, h - 40, 6, 9)
  ctx.fillStyle = 'rgba(0,0,0,0.25)'
  for (let y = 16; y < h - 50; y += 26) ctx.fillRect(2, y, w - 4, 3)
}

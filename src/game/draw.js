// Shared by everything that is drawn onto a canvas.
import { CONFIG } from '../config.js'

const { width: W, height: H } = CONFIG.world
export const FRONT = 4 // how far the top surface of a block comes forward of the feet line
export const BACK = 7 // how far it recedes behind it

// The same number (0 to 1) every time for the same n, so an arena always looks the same.
export const scatter = (n) => {
  const v = Math.sin(n * 12.9898 + 4.1414) * 43758.5453
  return v - Math.floor(v)
}

export function gradient(ctx, y0, y1, colors) {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
  return g
}

export function across(ctx, x0, x1, colors) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0)
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
  return g
}

export function trace(ctx, points) {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
}

export function polygon(ctx, fill, points) {
  ctx.fillStyle = fill
  trace(ctx, points)
  ctx.fill()
}

export function rect(ctx, fill, x, y, w, h, radius = 0) {
  ctx.fillStyle = fill
  if (!radius) {
    ctx.fillRect(x, y, w, h)
    return
  }
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()
}

export function disc(ctx, x, y, r, fill) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.fill()
}

export function line(ctx, x0, y0, x1, y1) {
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()
}

export function stroke(ctx, color, width, points) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
}

// A round pool of light. rgb: 'r,g,b'.
export function glow(ctx, x, y, r, rgb, strength) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${rgb},${strength})`)
  g.addColorStop(0.4, `rgba(${rgb},${strength * 0.42})`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

// A soft-edged dark patch, built up in layers. Blur filters would be simpler, but Safari has none.
export function softShadow(ctx, x, y, w, h, spread, strength) {
  const layers = 7
  ctx.fillStyle = `rgba(0,0,0,${strength / layers})`
  for (let i = 0; i < layers; i++) {
    const by = (spread * (i + 0.5)) / layers
    ctx.beginPath()
    ctx.roundRect(x - by, y - by, w + by * 2, h + by * 2, by + 1)
    ctx.fill()
  }
}

// Fine speckles that take away the look of plastic. Drawn over a shape: call inside a clip, or on a rectangle.
let speckles = null
export function grain(ctx, x, y, w, h, strength = 0.5) {
  if (!speckles) {
    speckles = document.createElement('canvas')
    speckles.width = speckles.height = 192
    const c = speckles.getContext('2d')
    for (let i = 0; i < 5200; i++) {
      const light = scatter(i * 3.1) > 0.5
      c.fillStyle = light ? `rgba(255,255,255,${0.03 + scatter(i) * 0.09})` : `rgba(0,0,0,${0.04 + scatter(i) * 0.13})`
      const size = 0.6 + scatter(i * 7.7) * 1.7
      c.fillRect(scatter(i * 1.7) * 192, scatter(i * 2.3) * 192, size * (1 + scatter(i * 5.3) * 2), size)
    }
  }
  ctx.save()
  ctx.globalAlpha *= strength
  ctx.fillStyle = ctx.createPattern(speckles, 'repeat')
  ctx.fillRect(x, y, w, h)
  ctx.restore()
}

// Everything `draw` paints stays inside the shape.
export function inside(ctx, points, draw) {
  ctx.save()
  trace(ctx, points)
  ctx.clip()
  draw()
  ctx.restore()
}

export function mix(a, b, amount) {
  const part = (hex, i) => parseInt(hex.slice(i, i + 2), 16)
  return `#${[1, 3, 5].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * amount).toString(16).padStart(2, '0')).join('')}`
}
export const shade = (hex, amount) => mix(hex, amount < 0 ? '#000000' : '#ffffff', Math.abs(amount))

// The surface somebody stands on: lit, and narrower towards the back.
export function topSurface(ctx, { x, y, w }, [far, near], inset = 3) {
  polygon(ctx, gradient(ctx, y - BACK, y + FRONT, [far, near]), [[x + inset, y - BACK], [x + w - inset, y - BACK], [x + w, y + FRONT], [x, y + FRONT]])
}

// A bolt or rivet, lit from above.
export function bolt(ctx, x, y, r, color) {
  disc(ctx, x + r * 0.25, y + r * 0.45, r * 1.15, 'rgba(0,0,0,0.45)')
  disc(ctx, x, y, r, color)
  disc(ctx, x - r * 0.25, y - r * 0.3, r * 0.45, 'rgba(255,255,255,0.45)')
}

export const corners = ({ x, y, w, h }) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
export const front = ({ x, y, w, h }) => ({ x, y: y + FRONT, w, h: h - FRONT })

// The bright line along the front edge of a surface, and the shadow under its lip.
export function lip(ctx, { x, y, w }, bright) {
  rect(ctx, bright, x, y + FRONT - 0.8, w, 1.5)
  rect(ctx, gradient(ctx, y + FRONT + 0.6, y + FRONT + 5, ['rgba(0,0,0,0.45)', 'rgba(0,0,0,0)']), x, y + FRONT + 0.7, w, 4.4)
}

// Grass, moss or weeds along a front edge.
export function tufts(ctx, { x, y, w }, tones, density, tall) {
  for (let i = 0; i < w * density; i++) {
    const at = x + 1 + scatter(i * 3 + y) * (w - 2)
    const long = tall * (0.35 + scatter(i * 7 + x) * 0.65)
    const down = scatter(i * 11) > 0.45
    stroke(ctx, tones[Math.floor(scatter(i * 5) * tones.length)], 1.3, down
      ? [[at, y + FRONT - 1.5], [at + (scatter(i) - 0.5) * 2.5, y + FRONT + long]]
      : [[at, y + FRONT + 1], [at + (scatter(i) - 0.5) * 4, y + FRONT - long * 0.7]])
  }
}

// For scenery: a colour from top to bottom.
export const fill = (ctx, colors) => rect(ctx, gradient(ctx, 0, H, colors), 0, 0, W, H)

export function darken(ctx, rgb, middle, edge) {
  const g = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 1150)
  g.addColorStop(0, `rgba(${rgb},${middle})`)
  g.addColorStop(1, `rgba(${rgb},${edge})`)
  rect(ctx, g, 0, 0, W, H)
}

// Light falling at a slant, as through a window.
export function beam(ctx, x, y, w, long, slant, rgb, strength) {
  const g = ctx.createLinearGradient(x, y, x + slant, y + long)
  g.addColorStop(0, `rgba(${rgb},${strength})`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  polygon(ctx, g, [[x, y], [x + w, y], [x + w + slant * 1.25, y + long], [x + slant * 0.8, y + long]])
}

// Where the ends of a slope are, and how to get from one step to the next.
export function slopeLine(s) {
  const way = s.direction === 'right' ? 1 : -1
  const x0 = way > 0 ? s.x : s.x + s.w
  return { way, foot: s.y + s.h, at: (t) => x0 + way * t * s.w, height: (t) => s.y + s.h * (1 - t) }
}

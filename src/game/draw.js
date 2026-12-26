// Shared by everything that is drawn onto a canvas.
export const FRONT = 4 // how far the top surface of a block comes forward of the feet line
export const BACK = 8 // how far it recedes behind it
export const SKEW = 7

export function gradient(ctx, y0, y1, [a, b]) {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  return g
}

export function polygon(ctx, fill, points) {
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

export function line(ctx, x0, y0, x1, y1) {
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()
}

// The guns, seen from the side and pointing right. The barrel lies along y = 0, with the grip near x = 0.
import { disc, gradient, line, polygon, rect, stroke } from './draw.js'

const STEEL = ['#7d8795', '#3b414b', '#1a1d22']
const BLACK = ['#474c55', '#22252b', '#101215']
const WOOD = ['#c07a42', '#8b4d24', '#552b12']
const EDGE = '#090a0c'

const metal = (ctx, colors, x, y, w, h, r = 0.6) => {
  rect(ctx, EDGE, x - 0.5, y - 0.5, w + 1, h + 1, r + 0.4)
  rect(ctx, gradient(ctx, y, y + h, colors), x, y, w, h, r)
}

function edged(ctx, colors, y0, y1, points) {
  polygon(ctx, gradient(ctx, y0, y1, colors), points)
  ctx.strokeStyle = EDGE
  ctx.lineWidth = 0.7
  ctx.lineJoin = 'round'
  ctx.stroke()
}

const DRAW = {
  gun(ctx) {
    edged(ctx, BLACK, 0, 8, [[-2.6, 1], [2.2, 1], [1.2, 7.4], [-3.6, 7.4]]) // grip
    for (const y of [3, 4.4, 5.8]) stroke(ctx, 'rgba(255,255,255,0.14)', 0.4, [[-2.4, y], [0.9, y]])
    stroke(ctx, EDGE, 0.8, [[2, 1.6], [2.4, 4], [4.8, 3.8], [5.2, 1.6]]) // trigger guard
    metal(ctx, BLACK, -3, 0.2, 11.4, 1.8)
    metal(ctx, STEEL, -3.6, -2.4, 13.4, 3) // slide
    for (let x = -2.8; x < 0; x += 0.9) stroke(ctx, 'rgba(0,0,0,0.5)', 0.4, [[x, -2], [x, 0.2]])
    rect(ctx, '#0b0c0e', 2.6, -2.1, 3, 1.1)
    rect(ctx, EDGE, 8.6, -3.3, 1, 1)
    rect(ctx, EDGE, -3.2, -3.2, 1.2, 0.9)
  },

  machineGun(ctx) {
    // Folding stock
    edged(ctx, BLACK, -2, 5, [[-12.5, -1.6], [-4, -1.8], [-4, 1.4], [-8, 2], [-10, 4.6], [-12.5, 4.6]])
    rect(ctx, '#2c3037', -12.6, -1.8, 1.4, 6.6, 0.5)
    edged(ctx, BLACK, 1, 9, [[-2.6, 1.6], [1, 1.6], [-0.4, 8], [-3.8, 7.6]]) // grip
    stroke(ctx, EDGE, 0.8, [[1, 2], [1.6, 4.4], [4, 4.2], [4.4, 2]])
    // Curved magazine
    edged(ctx, ['#5a606b', '#2b2f36'], 2, 12, [[4.6, 1.8], [8.6, 1.8], [10.4, 10.4], [6.8, 11.4]])
    for (const y of [4.4, 6.6, 8.8]) stroke(ctx, 'rgba(255,255,255,0.2)', 0.5, [[5.4 + y * 0.17, y], [8 + y * 0.2, y - 0.4]])
    metal(ctx, STEEL, 17, -1, 9.4, 1.9) // barrel
    metal(ctx, BLACK, 24.4, -1.6, 3, 3) // muzzle brake
    metal(ctx, BLACK, 9.6, -2.2, 9.4, 4.2, 1) // handguard
    for (let x = 11; x < 18; x += 2) disc(ctx, x, -0.3, 0.55, '#07080a')
    metal(ctx, STEEL, -4.2, -2.8, 14.4, 5, 0.9) // receiver
    rect(ctx, '#0d0e11', 2.2, -1.8, 4.4, 1.5, 0.3)
    rect(ctx, '#caa24a', 2.8, -1.5, 2.6, 0.8, 0.3)
    // Rail and sight
    rect(ctx, EDGE, -2, -3.8, 11, 1.1)
    metal(ctx, BLACK, 0, -6.4, 5.4, 2.7, 0.8)
    rect(ctx, '#ff5145', 4.7, -5.7, 0.9, 1.2)
    stroke(ctx, EDGE, 1, [[18, -2], [18, -4.2]])
  },

  shotgun(ctx) {
    // Wooden stock with a rubber pad
    edged(ctx, WOOD, -2, 6, [[-13, 0.2], [-4.6, -1.8], [-1.6, -1.6], [-1, 2], [-4.6, 3], [-13, 6]])
    ctx.lineWidth = 0.4
    ctx.strokeStyle = 'rgba(50,20,5,0.55)'
    line(ctx, -12, 2, -4, 0)
    line(ctx, -12, 3.6, -5, 1.4)
    rect(ctx, '#16171a', -14, 0, 1.6, 6.4, 0.5)
    stroke(ctx, EDGE, 0.8, [[-0.6, 2], [0.2, 4.4], [2.8, 4.2], [3.2, 2]])
    metal(ctx, STEEL, 7, -2.4, 20, 2) // barrel
    metal(ctx, BLACK, 7, 0.3, 17.6, 1.7) // magazine tube
    disc(ctx, 26, -3, 0.7, '#e9d08a')
    metal(ctx, STEEL, -2.4, -2.8, 10.6, 5.2, 1) // receiver
    rect(ctx, '#0d0e11', 2, -1.4, 4.2, 1.5, 0.4)
    rect(ctx, '#c23b2c', 2.6, -1.1, 2.6, 0.9, 0.3)
    metal(ctx, WOOD, 11.4, -0.5, 8, 3.4, 1.2) // pump
    for (let x = 12.6; x < 19; x += 1.4) stroke(ctx, 'rgba(40,15,5,0.6)', 0.5, [[x, 0], [x, 2.4]])
  },
}

export const drawGun = (ctx, kind) => DRAW[kind](ctx)

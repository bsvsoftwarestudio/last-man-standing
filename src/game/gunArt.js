// The weapons, seen from the side and pointing right. The barrel or blade lies along y = 0, with the grip near x = 0.
import { disc, gradient, line, polygon, rect, stroke } from './draw.js'

const STEEL = ['#7d8795', '#3b414b', '#1a1d22']
const BLACK = ['#474c55', '#22252b', '#101215']
const WOOD = ['#c07a42', '#8b4d24', '#552b12']
const OLIVE = ['#8b9a5f', '#5c6a3a', '#333d1f']
const EDGE = '#090a0c'

export const NAMES = { knife: 'Knife', gun: 'Pistol', machineGun: 'Machine gun', sniper: 'Sniper rifle', shotgun: 'Shotgun', bazooka: 'Bazooka' }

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
  // A combat knife: a clipped point, a saw back, a guard and a ribbed grip
  knife(ctx) {
    edged(ctx, ['#f4f8fc', '#c3ccd8', '#76808f'], -2.4, 2.4, [[3.4, -2.2], [13.6, -2.2], [16, -1.3], [20.4, 1], [17.4, 2.2], [3.4, 2.2]])
    polygon(ctx, 'rgba(255,255,255,0.85)', [[4, 1.1], [17.6, 1.1], [20, 1], [17.3, 2], [4, 2]]) // the edge that cuts
    stroke(ctx, 'rgba(40,48,60,0.55)', 0.7, [[5, -0.3], [13.6, -0.3]])
    for (let x = 5; x < 11; x += 1.5) polygon(ctx, EDGE, [[x, -2.6], [x + 0.75, -1.5], [x + 1.5, -2.6]])
    metal(ctx, STEEL, 2, -3.4, 1.6, 6.8, 0.7) // guard
    metal(ctx, BLACK, -5.8, -1.7, 7.8, 3.5, 1.3)
    for (let x = -4.6; x < 1.6; x += 1.4) stroke(ctx, 'rgba(255,255,255,0.18)', 0.5, [[x, -1.2], [x, 1.3]])
    metal(ctx, STEEL, -7, -1.5, 1.6, 3.1, 0.7)
  },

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

  sniper(ctx) {
    // A long stock with a raised cheek rest
    edged(ctx, OLIVE, -2, 6, [[-12.6, -1.2], [-9.4, -2.6], [-5, -2.6], [-3.4, -1.6], [2, -1.6], [2, 2], [-2.4, 2.4], [-6, 3], [-8.4, 5.4], [-12.6, 5.4]])
    rect(ctx, '#15171a', -13.6, -1.4, 1.5, 7, 0.5)
    edged(ctx, BLACK, 1, 8, [[-2.8, 1.8], [0.4, 1.8], [-0.8, 7.2], [-3.8, 6.8]]) // grip
    stroke(ctx, EDGE, 0.8, [[0.6, 2], [1.2, 4.2], [3.4, 4], [3.8, 2]])
    metal(ctx, STEEL, 13, -0.9, 14.6, 1.7) // a long, thin barrel
    metal(ctx, BLACK, 25.6, -1.5, 3.2, 2.9, 0.8)
    edged(ctx, OLIVE, -2, 3, [[1.6, -1.4], [15.6, -1], [15.6, 1.4], [13, 2.4], [1.6, 2.6]])
    metal(ctx, BLACK, 5, 2.2, 4, 4, 0.7) // magazine
    metal(ctx, STEEL, -2.6, -2.5, 10.4, 2.9, 0.7)
    stroke(ctx, EDGE, 1.7, [[0.4, -1], [-0.6, 1.4]]) // bolt
    disc(ctx, -0.7, 1.7, 1.1, '#aab3c0')
    // Folded legs, and the scope
    stroke(ctx, EDGE, 1.3, [[14.6, 1.8], [22.4, 3.4]])
    for (const x of [0.6, 6]) rect(ctx, EDGE, x, -4.4, 1.3, 2.4)
    metal(ctx, BLACK, -2.2, -6.7, 11.4, 2.7, 1.1)
    metal(ctx, BLACK, 7.4, -7.4, 4.2, 4.1, 1)
    metal(ctx, BLACK, -4, -7, 2.8, 3.3, 0.9)
    rect(ctx, '#8fdcff', 11, -6.7, 0.9, 2.7, 0.4)
    disc(ctx, 3.4, -7.2, 1, '#59606c')
  },

  bazooka(ctx) {
    // Grips and trigger under the tube
    edged(ctx, BLACK, 2, 10, [[-2, 3.4], [1.2, 3.4], [0, 9.4], [-3.4, 9.2]])
    edged(ctx, BLACK, 2, 9, [[9.4, 3.4], [12.2, 3.4], [11.8, 8.8], [8.8, 8.8]])
    stroke(ctx, EDGE, 0.8, [[1.4, 4], [2, 6.4], [4.6, 6.2], [5, 4]])
    // The rocket's nose looks out of the front
    edged(ctx, ['#ff9a5c', '#d8431f', '#7a1c0c'], -3, 3, [[21, -2.9], [24.4, -2.3], [28, 0], [24.4, 2.3], [21, 2.9]])
    metal(ctx, OLIVE, -15, -3.9, 36, 7.8, 1.6) // tube
    rect(ctx, 'rgba(255,255,255,0.22)', -14, -2.9, 34, 1.1, 0.5)
    metal(ctx, BLACK, 18.6, -4.7, 3.4, 9.4, 1.2)
    edged(ctx, BLACK, -5, 5, [[-14, -3.9], [-18, -5.6], [-18, 5.6], [-14, 3.9]]) // the back opens out
    for (const x of [-9.4, 5.6]) metal(ctx, BLACK, x, -4.4, 2.2, 8.8, 0.6)
    for (let x = 9; x < 17; x += 3.2) polygon(ctx, '#e8b23a', [[x, 3.2], [x + 1.6, -0.4], [x + 3, -0.4], [x + 1.4, 3.2]])
    // Shoulder pad and sight
    metal(ctx, BLACK, -8.6, 3.4, 6.4, 2.2, 0.8)
    metal(ctx, BLACK, 1, -9, 5, 3.6, 0.8)
    rect(ctx, EDGE, 2.8, -5.6, 1.4, 1.8)
    rect(ctx, '#8fdcff', 5.4, -8.3, 0.9, 2.2, 0.3)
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

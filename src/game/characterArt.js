// Draws every animation frame of a character in code, once per colour.
export const FRAME = { w: 52, h: 48, scale: 2, footX: 22, footY: 44 }
export const RUN_FRAMES = 8

const POSES = [
  ['idle0', { bob: 0, legs: [2, -2], knees: [0, 0], lean: 0 }],
  ['idle1', { bob: 0.8, legs: [2, -2], knees: [0, 0], lean: 0 }],
  ...Array.from({ length: RUN_FRAMES }, (_, i) => {
    const a = (i / RUN_FRAMES) * Math.PI * 2
    return [`run${i}`, {
      bob: Math.abs(Math.sin(a)) * -1.6,
      legs: [Math.sin(a) * 8, -Math.sin(a) * 8],
      knees: [Math.max(0, Math.cos(a)) * 6, Math.max(0, -Math.cos(a)) * 6],
      lean: 2,
    }]
  }),
  ['jump', { bob: -1, legs: [5, -4], knees: [6, 2], lean: 1 }],
  ['fall', { bob: -1, legs: [6, -6], knees: [1, 3], lean: -1 }],
]

export function createCharacterTexture(scene, key, color) {
  if (scene.textures.exists(key)) return
  const { w, h, scale, footX, footY } = FRAME
  const texture = scene.textures.createCanvas(key, w * scale * POSES.length, h * scale)
  const ctx = texture.getContext()
  POSES.forEach(([name, pose], i) => {
    ctx.save()
    ctx.scale(scale, scale)
    ctx.translate(i * w + footX, footY)
    drawPose(ctx, pose, color)
    ctx.restore()
    texture.add(name, 0, i * w * scale, 0, w * scale, h * scale)
  })
  texture.refresh()
}

function shade(hex, amount) {
  const target = amount < 0 ? 0 : 255
  const part = (i) => {
    const v = parseInt(hex.slice(i, i + 2), 16)
    return Math.round(v + (target - v) * Math.abs(amount))
  }
  return `rgb(${part(1)},${part(3)},${part(5)})`
}

function limb(ctx, color, width, points) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
}

// Origin is between the feet; the character faces right and is about 36 px tall.
function drawPose(ctx, { bob, legs, knees, lean }, color) {
  const dark = shade(color, -0.5)
  const hip = -13 + bob
  const leg = (i, tone) => {
    const foot = [legs[i], -2 - knees[i]]
    limb(ctx, tone, 5, [[0, hip], [legs[i] * 0.6 + 2, (hip + foot[1]) / 2], foot])
    limb(ctx, '#1a2033', 4.5, [[foot[0] - 1, foot[1]], [foot[0] + 3, foot[1]]])
  }
  leg(1, shade(color, -0.65))
  leg(0, dark)

  const chest = -24 + bob
  // Backpack, then torso lit from the upper left
  ctx.fillStyle = '#39445f'
  ctx.beginPath()
  ctx.roundRect(lean - 10, chest, 6, 10, 2)
  ctx.fill()
  const body = ctx.createLinearGradient(-7, chest - 2, 8, hip)
  body.addColorStop(0, shade(color, 0.35))
  body.addColorStop(0.45, color)
  body.addColorStop(1, dark)
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.roundRect(lean * 0.6 - 6, chest - 1, 12, 14, 4)
  ctx.fill()
  ctx.fillStyle = '#1f273c'
  ctx.fillRect(lean * 0.4 - 6, hip - 2, 12, 2.5)

  // Head with a swept hair tuft and a headband
  const hx = lean + 1
  const hy = -30 + bob
  const skin = ctx.createRadialGradient(hx - 2, hy - 2, 1, hx, hy, 8)
  skin.addColorStop(0, '#ffe2c4')
  skin.addColorStop(1, '#d39a6e')
  ctx.fillStyle = skin
  ctx.beginPath()
  ctx.arc(hx, hy, 6, 0, 7)
  ctx.fill()
  ctx.fillStyle = '#2b2233'
  ctx.beginPath()
  ctx.arc(hx - 0.5, hy - 1, 6.3, Math.PI * 0.85, Math.PI * 1.9)
  ctx.fill()
  limb(ctx, color, 2.4, [[hx - 6, hy - 1.5], [hx + 5.6, hy - 2.5]])
  limb(ctx, color, 1.8, [[hx - 6, hy - 1.5], [hx - 11, hy + 1 - bob]])
  ctx.fillStyle = '#1a2033'
  ctx.fillRect(hx + 2.5, hy, 1.8, 2.4)

  // Arm and pistol, level with where bullets appear
  const gun = -22
  ctx.fillStyle = '#242b3f'
  ctx.fillRect(lean + 10, gun - 2, 10, 3.6)
  ctx.fillRect(lean + 10, gun, 3, 6)
  ctx.fillStyle = '#9fb0cf'
  ctx.fillRect(lean + 11, gun - 2, 9, 1.1)
  limb(ctx, shade(color, -0.2), 4, [[lean - 1, chest + 3], [lean + 5, gun + 4], [lean + 11, gun + 2]])
}

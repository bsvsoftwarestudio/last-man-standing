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

const OLIVE = '#59633d'

function mix(a, b, amount) {
  const part = (hex, i) => parseInt(hex.slice(i, i + 2), 16)
  return `#${[1, 3, 5].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * amount).toString(16).padStart(2, '0')).join('')}`
}
const shade = (hex, amount) => mix(hex, amount < 0 ? '#000000' : '#ffffff', Math.abs(amount))

// Camouflage: darker and lighter patches, kept inside the current clip.
function camo(ctx, color, patches) {
  patches.forEach(([x, y, rx, ry], i) => {
    ctx.fillStyle = i % 2 ? shade(color, 0.28) : shade(color, -0.4)
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0.4, 0, 7)
    ctx.fill()
  })
}

function limb(ctx, color, width, points) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
}

// Origin is between the feet; the soldier faces right and is about 36 px tall.
// The helmet and shoulder patch carry the player's colour; the uniform only hints at it.
function drawPose(ctx, { bob, legs, knees, lean }, color) {
  const uniform = mix(OLIVE, color, 0.22)
  const hip = -13 + bob
  const leg = (i, tone) => {
    const foot = [legs[i], -2 - knees[i]]
    const knee = [legs[i] * 0.6 + 2, (hip + foot[1]) / 2]
    limb(ctx, tone, 5.5, [[0, hip], knee, foot])
    limb(ctx, shade(tone, -0.35), 2, [[knee[0] - 1, knee[1] - 1], [knee[0] + 1, knee[1] + 1]])
    // Combat boots
    limb(ctx, '#17181c', 5.5, [[foot[0], foot[1] - 2.5], [foot[0], foot[1] - 0.5], [foot[0] + 3.5, foot[1] - 0.5]])
  }
  leg(1, shade(uniform, -0.45))
  leg(0, shade(uniform, -0.15))

  const chest = -25 + bob
  // Field pack with a bedroll
  ctx.fillStyle = '#3d4429'
  ctx.beginPath()
  ctx.roundRect(lean - 12, chest + 1, 7, 11, 2)
  ctx.fill()
  ctx.fillStyle = '#7b7350'
  ctx.beginPath()
  ctx.roundRect(lean - 12.5, chest - 1.5, 7, 4, 2)
  ctx.fill()

  // Jacket
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(lean * 0.6 - 6.5, chest, 13, 14, 3)
  ctx.clip()
  const cloth = ctx.createLinearGradient(-7, 0, 8, 0)
  cloth.addColorStop(0, shade(uniform, 0.2))
  cloth.addColorStop(1, shade(uniform, -0.25))
  ctx.fillStyle = cloth
  ctx.fillRect(-10, chest, 22, 14)
  ctx.restore()
  // Armoured vest with pouches, and a belt
  ctx.fillStyle = '#343a26'
  ctx.beginPath()
  ctx.roundRect(lean * 0.6 - 4.5, chest + 1.5, 11, 9.5, 2)
  ctx.fill()
  ctx.fillStyle = '#5d6442'
  for (const x of [-3, 0.6, 4.2]) ctx.fillRect(lean * 0.6 + x, chest + 6.5, 2.6, 3.6)
  ctx.fillStyle = '#17181c'
  ctx.fillRect(lean * 0.4 - 6.5, hip - 1.5, 13, 2.2)

  // Face, chin strap and eye
  const hx = lean + 1
  const hy = -29.5 + bob
  ctx.fillStyle = '#d9a57c'
  ctx.beginPath()
  ctx.roundRect(hx - 4.5, hy - 3, 9.5, 8, 3)
  ctx.fill()
  limb(ctx, '#2a2d20', 1.2, [[hx - 1.5, hy - 1], [hx, hy + 4.5], [hx + 3.5, hy + 4.7]])
  ctx.fillStyle = '#17181c'
  ctx.fillRect(hx + 2.6, hy, 1.7, 1.7)

  // Combat helmet: low over the ears at the back, with a short brim
  const helmet = new Path2D()
  helmet.moveTo(hx + 7.5, hy - 1)
  helmet.lineTo(hx - 2, hy - 0.6)
  helmet.lineTo(hx - 3, hy + 2.4)
  helmet.lineTo(hx - 7.4, hy + 2)
  helmet.bezierCurveTo(hx - 8.8, hy - 10, hx + 6, hy - 11.5, hx + 6.2, hy - 2.6)
  helmet.closePath()
  ctx.save()
  ctx.clip(helmet)
  const steel = ctx.createRadialGradient(hx - 2, hy - 7, 1, hx, hy - 2, 11)
  steel.addColorStop(0, shade(color, 0.3))
  steel.addColorStop(0.5, color)
  steel.addColorStop(1, shade(color, -0.45))
  ctx.fillStyle = steel
  ctx.fillRect(hx - 12, hy - 14, 24, 20)
  camo(ctx, color, [[hx - 5, hy - 3, 2.4, 1.5], [hx + 0.5, hy - 7, 2, 1], [hx + 3, hy - 3.6, 2.2, 1.2]])
  ctx.restore()
  ctx.strokeStyle = shade(color, -0.6)
  ctx.lineWidth = 0.9
  ctx.stroke(helmet)

  // Pistol, level with where bullets appear, and the arm holding it
  const gun = -22
  ctx.fillStyle = '#17181c'
  ctx.fillRect(lean + 11, gun - 2, 10, 3.8)
  ctx.fillRect(lean + 11, gun, 3.2, 6)
  ctx.fillStyle = '#8b94a3'
  ctx.fillRect(lean + 12, gun - 2, 9, 1)
  const shoulder = [lean - 1, chest + 3.5]
  const elbow = [lean + 5, gun + 5]
  limb(ctx, shade(uniform, 0.08), 4.6, [shoulder, elbow, [lean + 10, gun + 2.4]])
  limb(ctx, color, 4.6, [[shoulder[0] + 0.8, shoulder[1] + 0.5], [shoulder[0] + 2, shoulder[1] + 1.4]])
  limb(ctx, '#2a2d20', 4, [[lean + 11.5, gun + 2], [lean + 12.5, gun + 2]])
}

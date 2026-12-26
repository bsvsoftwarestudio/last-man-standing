// Draws every animation frame of a character in code, once per colour.
export const FRAME = { w: 72, h: 56, scale: 2, footX: 34, footY: 51 }
export const RUN_FRAMES = 8
export const CRAWL_FRAMES = 6
export const LIMP_LEVELS = 3 // 0 is a healthy walk

// Every shot in the legs makes the limp worse. Anybody badly hurt limps too. Always a whole number,
// because there is a set of pictures for each: a machine gun's bullet counts as half a wound.
export function limpLevel({ legWounds, health }) {
  const weak = health <= 20 ? 2 : health <= 40 ? 1 : 0
  return Math.min(LIMP_LEVELS, Math.max(Math.ceil(legWounds), weak))
}
const COLUMNS = 8
const TALL = [1.08, 42 / 36] // poses are drawn 36 px tall, then stretched to the real height

const wave = (count, i) => (i / count) * Math.PI * 2

// The near leg is the wounded one: it goes stiff, takes a shorter step and the body sinks over it.
function walk(i, limp) {
  const a = wave(RUN_FRAMES, i)
  const sink = Math.max(0, -Math.cos(a)) * limp
  return {
    bob: Math.abs(Math.sin(a)) * -1.6 + sink * 5,
    legs: [Math.sin(a) * 8 * (1 - limp * 0.6) - limp * 3, -Math.sin(a) * 8 * (1 - limp * 0.3)],
    knees: [Math.max(0, Math.cos(a)) * 6 * (1 - limp * 0.85), Math.max(0, -Math.cos(a)) * 6 * (1 - limp * 0.3)],
    lean: 2 + limp * 1.5 + sink * 3.5,
    limp,
  }
}

const POSES = [
  ...Array.from({ length: LIMP_LEVELS + 1 }, (_, level) => {
    const limp = level / LIMP_LEVELS
    const rest = { legs: [2 + limp * 3, -2], knees: [limp * 2, 0], lean: limp * 2.5, limp }
    return [
      [`idle${level}_0`, { ...rest, bob: limp * 1.5 }],
      [`idle${level}_1`, { ...rest, bob: 0.8 + limp * 2 }],
      ...Array.from({ length: RUN_FRAMES }, (_, i) => [`run${level}_${i}`, walk(i, limp)]),
    ]
  }).flat(),
  ['jump', { bob: -1, legs: [5, -4], knees: [6, 2], lean: 1, limp: 0 }],
  ['fall', { bob: -1, legs: [6, -6], knees: [1, 3], lean: -1, limp: 0 }],
  ...Array.from({ length: CRAWL_FRAMES }, (_, i) => [`crawl${i}`, { crawl: Math.sin(wave(CRAWL_FRAMES, i)) }]),
]

export function createCharacterTexture(scene, key, color) {
  if (scene.textures.exists(key)) return
  const { w, h, scale, footX, footY } = FRAME
  const texture = scene.textures.createCanvas(key, w * scale * COLUMNS, h * scale * Math.ceil(POSES.length / COLUMNS))
  const ctx = texture.getContext()
  POSES.forEach(([name, pose], i) => {
    const x = (i % COLUMNS) * w
    const y = Math.floor(i / COLUMNS) * h
    ctx.save()
    ctx.scale(scale, scale)
    ctx.translate(x + footX, y + footY)
    if (pose.crawl === undefined) {
      ctx.scale(...TALL)
      drawPose(ctx, pose, color)
    } else drawCrawl(ctx, pose.crawl, color)
    ctx.restore()
    texture.add(name, 0, x * scale, y * scale, w * scale, h * scale)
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

function drawHead(ctx, hx, hy, color) {
  // Face, chin strap and eye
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
}

function drawPistol(ctx, x, y) {
  ctx.fillStyle = '#17181c'
  ctx.fillRect(x, y - 2, 10, 3.8)
  ctx.fillRect(x, y, 3.2, 6)
  ctx.fillStyle = '#8b94a3'
  ctx.fillRect(x + 1, y - 2, 9, 1)
}

// Leopard crawl: flat on the ground, about 16 px high. `reach` runs from -1 to 1 as the limbs swap over.
function drawCrawl(ctx, reach, color) {
  const uniform = mix(OLIVE, color, 0.22)
  const leg = (swing, tone) => {
    const knee = [-13 + swing * 3, -3.5 - Math.max(0, swing) * 2]
    const foot = [-22 + swing * 3.5, -2.5]
    limb(ctx, tone, 5, [[-6, -5], knee, foot])
    limb(ctx, '#17181c', 4.5, [[foot[0] - 0.5, foot[1]], [foot[0] - 3, foot[1] + 0.3]])
  }
  const arm = (swing, tone) => limb(ctx, tone, 4.2, [[7, -7], [10 + swing * 3, -2.2], [16 + swing * 1.5, -3.5]])
  leg(-reach, shade(uniform, -0.45))
  arm(-reach, shade(uniform, -0.4))

  // Body, vest and pack
  limb(ctx, shade(uniform, 0.02), 9, [[-6, -5.2], [6, -7]])
  limb(ctx, '#343a26', 7.5, [[-1, -5.8], [5, -6.8]])
  ctx.fillStyle = '#3d4429'
  ctx.beginPath()
  ctx.roundRect(-6, -13.5, 10, 5.5, 2)
  ctx.fill()
  leg(reach, shade(uniform, -0.15))

  ctx.save()
  ctx.translate(12, -9)
  ctx.scale(0.88, 0.88)
  drawHead(ctx, 0, 0, color)
  ctx.restore()
  drawPistol(ctx, 19, -6)
  arm(reach, shade(uniform, 0.08))
  limb(ctx, '#2a2d20', 3.6, [[19, -4], [20, -4]])
}

// Origin is between the feet; the soldier faces right and is about 36 px tall before stretching.
// The helmet and shoulder patch carry the player's colour; the uniform only hints at it.
function drawPose(ctx, { bob, legs, knees, lean, limp }, color) {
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
  if (limp) {
    // A bandage, redder the worse it gets
    const thigh = [legs[0] * 0.4 + 1.4, hip + 4.5]
    limb(ctx, '#e9e2d0', 3.4, [[thigh[0] - 1.6, thigh[1]], [thigh[0] + 1.8, thigh[1] + 0.6]])
    limb(ctx, '#c0282d', 1 + limp * 1.8, [[thigh[0], thigh[1]], [thigh[0] + 0.8, thigh[1] + 0.3]])
  }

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

  drawHead(ctx, lean + 1, -29.5 + bob, color)

  // Pistol, level with where bullets appear, and the arm holding it
  const gun = -22
  drawPistol(ctx, lean + 11, gun)
  const shoulder = [lean - 1, chest + 3.5]
  const elbow = [lean + 5, gun + 5]
  limb(ctx, shade(uniform, 0.08), 4.6, [shoulder, elbow, [lean + 10, gun + 2.4]])
  limb(ctx, color, 4.6, [[shoulder[0] + 0.8, shoulder[1] + 0.5], [shoulder[0] + 2, shoulder[1] + 1.4]])
  limb(ctx, '#2a2d20', 4, [[lean + 11.5, gun + 2], [lean + 12.5, gun + 2]])
}

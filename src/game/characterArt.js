// Draws every animation frame of a soldier in code, once per colour. The arms and the gun they hold are frames
// of their own, laid over the body: the gun has to stay level with where the bullets come out.
import { CONFIG } from '../config.js'
import { across, disc, gradient, mix, rect, shade, stroke, trace } from './draw.js'
import { drawGun } from './gunArt.js'
import { DETAIL } from './view.js'

export const FRAME = { w: 76, h: 62, scale: DETAIL, footX: 32, footY: 57 }
export const RUN_FRAMES = 12
export const CRAWL_FRAMES = 8
export const LIMP_LEVELS = 3 // 0 is a healthy walk
export const STRIDE = 10.5 // px a foot reaches in front of the hips, and behind

// Every shot in the legs makes the limp worse. Anybody badly hurt limps too. Always a whole number,
// because there is a set of pictures for each: a machine gun's bullet counts as half a wound.
export function limpLevel({ legWounds, health }) {
  const weak = health <= 20 ? 2 : health <= 40 ? 1 : 0
  return Math.min(LIMP_LEVELS, Math.max(Math.ceil(legWounds), weak))
}
const COLUMNS = 10
const GUN_Y = -CONFIG.gun.bulletHeight
const PRONE_GUN_Y = -CONFIG.gun.proneBulletHeight
const HIP = -22
const THIGH = 9.2
const SHIN = 9.2

// Where one foot is at this point of the walk (0 to 1): on the ground moving back, then lifted and swung forward.
function footAt(phase, reach, lift) {
  const p = phase - Math.floor(phase)
  if (p < 0.5) return { x: reach * (1 - p * 4), y: 0, pitch: Math.max(0, p - 0.36) * 3.6 }
  const q = (p - 0.5) * 2
  return { x: -reach * Math.cos(Math.PI * q), y: -Math.sin(Math.PI * q) * lift, pitch: 0.55 * (1 - q * 1.5) }
}

// The near leg is the wounded one: it goes stiff, takes a shorter step and the body sinks over it.
function walk(i, limp) {
  const phase = i / RUN_FRAMES
  const near = footAt(phase, STRIDE * (1 - limp * 0.5), 7.5 * (1 - limp * 0.75))
  const far = footAt(phase + 0.5, STRIDE * (1 - limp * 0.2), 7.5 * (1 - limp * 0.2))
  const sink = phase < 0.5 ? Math.sin(phase * 2 * Math.PI) * limp : 0
  return { feet: [near, far], bob: 1.2 - Math.abs(Math.sin(phase * Math.PI * 2)) * 1.8 + sink * 3, lean: 3.2 + limp + sink * 3, limp }
}

const still = (near, far) => [{ x: near, y: 0, pitch: 0 }, { x: far, y: 0, pitch: 0 }]
const POSES = [
  ...Array.from({ length: LIMP_LEVELS + 1 }, (_, level) => {
    const limp = level / LIMP_LEVELS
    const rest = { feet: still(4 + limp * 2, -4), lean: 0.8 + limp * 3, limp }
    return [
      [`idle${level}_0`, { ...rest, bob: 0.6 + limp * 1.5 }],
      [`idle${level}_1`, { ...rest, bob: 1.2 + limp * 2 }],
      ...Array.from({ length: RUN_FRAMES }, (_, i) => [`run${level}_${i}`, walk(i, limp)]),
    ]
  }).flat(),
  ['jump', { feet: [{ x: 7, y: -7, pitch: 0.15 }, { x: -6, y: -2.5, pitch: 0.7 }], bob: -0.5, lean: 2.4, limp: 0 }],
  ['fall', { feet: [{ x: 6, y: -2.5, pitch: -0.15 }, { x: -7, y: -5, pitch: 0.35 }], bob: -0.5, lean: -0.6, limp: 0 }],
  ...Array.from({ length: CRAWL_FRAMES }, (_, i) => [`crawl${i}`, { crawl: Math.sin((i / CRAWL_FRAMES) * Math.PI * 2) }]),
  ...['knife', 'stab', 'gun', 'machineGun', 'sniper', 'shotgun', 'bazooka'].flatMap((gun) => [[`${gun}Up`, { gun }], [`${gun}Down`, { gun, prone: true }]]),
]
// How far the body sinks in each frame, so that the arms can go with it.
export const BOB = Object.fromEntries(POSES.map(([name, pose]) => [name, pose.bob ?? 0]))

export function createCharacterTexture(scene, key, color) {
  if (scene.textures.exists(key)) return
  const { w, h, scale, footX, footY } = FRAME
  const texture = scene.textures.createCanvas(key, w * scale * COLUMNS, h * scale * Math.ceil(POSES.length / COLUMNS))
  const ctx = texture.getContext()
  const look = outfit(color)
  POSES.forEach(([name, pose], i) => {
    const x = (i % COLUMNS) * w
    const y = Math.floor(i / COLUMNS) * h
    ctx.save()
    ctx.scale(scale, scale)
    ctx.translate(x + footX, y + footY)
    if (pose.gun) drawArms(ctx, pose, look)
    else if (pose.crawl === undefined) drawPose(ctx, pose, look)
    else drawCrawl(ctx, pose.crawl, look)
    ctx.restore()
    texture.add(name, 0, x * scale, y * scale, w * scale, h * scale)
  })
  texture.refresh()
}

// One soldier with a weapon, for pictures outside the arena. The origin is between the feet; they face right.
// stance: the name of a frame, 'prone', or a pose of its own, such as { feet, bob, lean, limp }.
// ahead: how much further forward they hold the weapon than in the game, to keep it clear of the face.
export function drawSoldier(ctx, { stance = 'idle0_0', gun, color, ahead = 0 }) {
  const look = outfit(color)
  const prone = stance === 'prone'
  const pose = prone ? null : stance.feet ? stance : Object.fromEntries(POSES)[stance]
  if (prone) drawCrawl(ctx, 0.3, look)
  else drawPose(ctx, pose, look)
  if (!gun) return
  ctx.save()
  if (!prone) ctx.translate(0, pose.bob)
  drawArms(ctx, { gun, prone, ahead }, look)
  ctx.restore()
}

const INK = '#12150f'
const WEB = '#3a4029' // straps and vest
const SKINS = ['#e0ad85', '#c98e63', '#a56f48', '#7b4e33']

// The helmet, shoulder patch and bedroll carry the player's colour; the uniform only hints at it.
function outfit(color) {
  const uniform = mix('#828e62', color, 0.36)
  const sum = [...color].reduce((n, c) => n + c.charCodeAt(0), 0)
  return { color, uniform, far: shade(uniform, -0.38), skin: SKINS[sum % SKINS.length] }
}

// A rounded limb that narrows along its length: dark edge, lit upper side, shaded lower side.
function limb(ctx, color, points, widths) {
  const shape = (grow) => {
    points.forEach(([x, y], i) => {
      ctx.beginPath()
      ctx.arc(x, y, widths[i] / 2 + grow, 0, 7)
      ctx.fill()
      if (!i) return
      const [px, py] = points[i - 1]
      const long = Math.hypot(x - px, y - py) || 1
      const [nx, ny] = [-(y - py) / long, (x - px) / long]
      const [a, b] = [widths[i - 1] / 2 + grow, widths[i] / 2 + grow]
      trace(ctx, [[px + nx * a, py + ny * a], [x + nx * b, y + ny * b], [x - nx * b, y - ny * b], [px - nx * a, py - ny * a]])
      ctx.fill()
    })
  }
  ctx.fillStyle = shade(color, -0.72)
  shape(0.7)
  ctx.fillStyle = color
  shape(0)
  const w = Math.min(...widths)
  stroke(ctx, shade(color, 0.22), w * 0.22, points.map(([x, y]) => [x + w * 0.2, y - w * 0.12]))
  stroke(ctx, shade(color, -0.3), w * 0.24, points.map(([x, y]) => [x - w * 0.3, y + w * 0.1]))
}

// Bends in the middle to reach from a to b. side: which way the joint points.
function bend(a, b, first, second, side) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const long = Math.min(first + second - 0.05, Math.hypot(dx, dy) || 0.01)
  const along = (first * first - second * second + long * long) / (2 * long)
  const out = Math.sqrt(Math.max(0, first * first - along * along)) * side
  const [ux, uy] = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)]
  return [a[0] + ux * along + uy * out, a[1] + uy * along - ux * out]
}

// Turns around the ankle, so that it always stays on the leg.
function drawBoot(ctx, ankle, pitch, dark) {
  ctx.save()
  ctx.translate(...ankle)
  ctx.rotate(pitch)
  ctx.translate(0.2, 5)
  ctx.fillStyle = gradient(ctx, -6, 0, dark ? ['#1d1b17', '#0f0e0c'] : ['#4a4133', '#221d17'])
  ctx.strokeStyle = '#0a0a08'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(-2.8, -6.2)
  ctx.lineTo(2.2, -6.2)
  ctx.quadraticCurveTo(2.6, -3.9, 5.2, -3.5)
  ctx.quadraticCurveTo(7.1, -3, 6.9, -0.9)
  ctx.lineTo(-3.1, -0.9)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  rect(ctx, '#0c0b0a', -3.4, -1.1, 10.4, 1.3, 0.5)
  if (!dark) {
    stroke(ctx, 'rgba(255,235,200,0.35)', 0.5, [[2.6, -4.1], [5.2, -3]])
    for (const ly of [-5.2, -4.1]) stroke(ctx, '#8b8168', 0.5, [[0.6, ly], [2.4, ly + 0.3]])
  }
  ctx.restore()
}

function drawLeg(ctx, foot, hip, tone, near, limp) {
  // The heel comes up over the toe, which stays where it is.
  const [sin, cos] = [Math.sin(foot.pitch), Math.cos(foot.pitch)]
  const ankle = [foot.x + 6.8 - cos * 7 + sin * 5, foot.y - cos * 5 - sin * 7]
  // A foot out of reach is brought closer rather than the leg stretched.
  const far = Math.hypot(ankle[0] - hip[0], ankle[1] - hip[1])
  const most = THIGH + SHIN - 0.3
  if (far > most) {
    ankle[0] = hip[0] + ((ankle[0] - hip[0]) * most) / far
    ankle[1] = hip[1] + ((ankle[1] - hip[1]) * most) / far
  }
  const knee = bend(hip, ankle, THIGH, SHIN, 1)
  // In the air a foot hangs from the shin, with the toes a little down.
  const shin = Math.atan2(knee[0] - ankle[0], ankle[1] - knee[1])
  const lifted = Math.min(1, -foot.y / 3)
  drawBoot(ctx, ankle, foot.pitch + (shin + 0.12 - foot.pitch) * lifted, !near)
  limb(ctx, tone, [knee, ankle], [5.6, 4.4])
  limb(ctx, tone, [hip, knee], [7.4, 5.7])
  // Creases, a cargo pocket and a knee pad
  if (near) {
    const mid = [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2]
    rect(ctx, shade(tone, -0.18), mid[0] - 2.6, mid[1] - 1.6, 4.2, 4, 0.8)
    stroke(ctx, shade(tone, 0.16), 0.5, [[mid[0] - 2.4, mid[1] - 0.4], [mid[0] + 1.4, mid[1] - 0.4]])
  }
  ctx.fillStyle = near ? '#2b2f22' : '#171a12'
  ctx.beginPath()
  ctx.ellipse(knee[0] + 0.9, knee[1], 2.5, 3.1, 0, 0, 7)
  ctx.fill()
  if (near) {
    stroke(ctx, '#565d42', 0.6, [[knee[0] + 1.4, knee[1] - 1.8], [knee[0] + 2.3, knee[1]]])
    if (limp) {
      // A bandage, redder the worse it gets
      const at = [hip[0] + (knee[0] - hip[0]) * 0.55, hip[1] + (knee[1] - hip[1]) * 0.55]
      for (const by of [-1.5, 0, 1.5]) stroke(ctx, '#ece5d4', 1.5, [[at[0] - 3, at[1] + by + 0.4], [at[0] + 3, at[1] + by - 0.4]])
      stroke(ctx, '#b3202a', 0.8 + limp * 2, [[at[0] - 0.4, at[1]], [at[0] + 0.9, at[1] + 0.4]])
    }
  }
}

// Origin at the base of the neck.
function drawHead(ctx, { color, skin }) {
  // Neck, jaw, nose and ear
  limb(ctx, shade(skin, -0.25), [[-0.4, 0.6], [0.2, -2.4]], [4.2, 4])
  ctx.fillStyle = across(ctx, -4, 6, [shade(skin, -0.28), skin, shade(skin, 0.1)])
  ctx.strokeStyle = shade(skin, -0.65)
  ctx.lineWidth = 0.7
  ctx.beginPath()
  ctx.moveTo(-3.4, -8)
  ctx.lineTo(4.8, -8)
  ctx.lineTo(5, -5.6)
  ctx.lineTo(6.1, -4.1)
  ctx.lineTo(5, -3.6)
  ctx.lineTo(4.9, -1.9)
  ctx.quadraticCurveTo(4.2, -0.3, 2, -0.5)
  ctx.quadraticCurveTo(-1.6, -1, -3.2, -3.8)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  stroke(ctx, shade(skin, -0.5), 0.55, [[3.3, -2.3], [4.7, -2.4]]) // mouth
  stroke(ctx, '#ffffff', 1, [[3.4, -5.6], [4.3, -5.6]])
  disc(ctx, 4.1, -5.6, 0.62, '#1c1a18')
  stroke(ctx, shade(skin, -0.6), 0.75, [[2.7, -6.9], [4.8, -6.6]])
  // Chin strap
  stroke(ctx, '#23261b', 0.9, [[-1.2, -7], [0.3, -2.4], [2.6, -0.5]])

  // Helmet: a dome low over the neck, with a brim, a cover band and goggles pushed up
  const dome = new Path2D()
  dome.moveTo(6.6, -7.7)
  dome.lineTo(-1.2, -7)
  dome.quadraticCurveTo(-1.8, -4, -3.4, -3.9)
  dome.lineTo(-6, -4.4)
  dome.bezierCurveTo(-8, -10.6, -4.4, -14.2, 0.4, -14.1)
  dome.bezierCurveTo(4.6, -14, 6.4, -11.3, 6.1, -8.7)
  dome.closePath()
  ctx.strokeStyle = shade(color, -0.75)
  ctx.lineWidth = 1.3
  ctx.stroke(dome)
  ctx.save()
  ctx.clip(dome)
  const steel = ctx.createRadialGradient(1.2, -12.6, 0.5, -0.4, -8.6, 9.5)
  steel.addColorStop(0, shade(color, 0.55))
  steel.addColorStop(0.35, shade(color, 0.08))
  steel.addColorStop(0.75, shade(color, -0.22))
  steel.addColorStop(1, shade(color, -0.55))
  ctx.fillStyle = steel
  ctx.fillRect(-10, -16, 20, 14)
  // Patches of camouflage in the same colour
  ;[[-4.6, -7.6, 2.1, 1.2], [-1.5, -11.4, 1.9, 1], [3.4, -10.4, 1.7, 0.9], [0.6, -8.6, 1.3, 0.8]].forEach(([x, y, rx, ry], i) => {
    ctx.fillStyle = i % 2 ? shade(color, 0.2) : shade(color, -0.34)
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0.4, 0, 7)
    ctx.fill()
  })
  ctx.restore()
  stroke(ctx, '#20231a', 1.5, [[-6.6, -8.6], [5.9, -9.6]])
  rect(ctx, '#15181a', 2.4, -11.3, 4.4, 3.2, 1.2)
  rect(ctx, across(ctx, 2.8, 6.4, ['#4c86a8', '#bfe9ff']), 3.1, -10.7, 3.2, 1.9, 0.8)
  stroke(ctx, shade(color, 0.35), 0.6, [[-1, -7.2], [6.4, -7.9]])
}

function drawPack(ctx, { color, uniform }) {
  const cloth = mix('#4b5234', uniform, 0.25)
  stroke(ctx, '#1a1d16', 0.6, [[-9.4, -14], [-10.6, -29]]) // aerial
  rect(ctx, INK, -12.5, -15.9, 8.9, 14.2, 2.6)
  rect(ctx, across(ctx, -12, -4, [shade(cloth, -0.3), cloth, shade(cloth, 0.08)]), -11.9, -15.3, 7.8, 13, 2.2)
  rect(ctx, shade(cloth, -0.2), -11.4, -8.3, 5.4, 5, 1)
  stroke(ctx, shade(cloth, 0.22), 0.6, [[-11.2, -8.3], [-6.2, -8.3]])
  stroke(ctx, '#23261b', 0.9, [[-8.6, -15], [-8.6, -3]])
  // Bedroll in the player's colour
  rect(ctx, INK, -12.9, -18.4, 9, 4.6, 2.3)
  rect(ctx, gradient(ctx, -18, -14, [shade(color, 0.1), shade(color, -0.45)]), -12.4, -17.9, 8, 3.6, 1.8)
  for (const x of [-10.8, -6.8]) stroke(ctx, '#23261b', 0.9, [[x, -17.8], [x, -14.5]])
}

// Origin at the hips, upright. The torso is 15 px long.
function drawTorso(ctx, { uniform }) {
  const body = new Path2D()
  body.moveTo(-4.6, 0.8)
  body.quadraticCurveTo(-6.4, -8, -5, -13.4)
  body.quadraticCurveTo(-3, -15.8, 1, -15.6)
  body.quadraticCurveTo(5, -15, 5.8, -10.8)
  body.quadraticCurveTo(6.2, -4, 4.6, 0.8)
  body.closePath()
  ctx.strokeStyle = shade(uniform, -0.72)
  ctx.lineWidth = 1.4
  ctx.stroke(body)
  ctx.fillStyle = across(ctx, -6, 6, [shade(uniform, -0.4), uniform, shade(uniform, 0.2)])
  ctx.fill(body)
  ctx.save()
  ctx.clip(body)
  // Armoured vest, with rows of webbing
  rect(ctx, across(ctx, -4, 7, [shade(WEB, -0.3), WEB, shade(WEB, 0.18)]), -3.8, -13, 11, 10.6, 1.6)
  for (const y of [-11, -9, -7]) stroke(ctx, 'rgba(0,0,0,0.28)', 0.5, [[-3.4, y], [6.4, y]])
  ctx.restore()
  // Pouches on the front, a radio and a shoulder strap
  for (const [x, y] of [[0.2, -6.6], [3.5, -6.5]]) {
    rect(ctx, '#1c2015', x - 0.4, y - 0.4, 3.6, 5.2, 0.9)
    rect(ctx, gradient(ctx, y, y + 4.4, ['#69714c', '#444a30']), x, y, 2.8, 4.4, 0.7)
    rect(ctx, '#7f8860', x, y, 2.8, 1.5, 0.6)
  }
  rect(ctx, '#171917', -2.8, -12.2, 2.4, 4, 0.5)
  disc(ctx, -1.6, -11.2, 0.45, '#7cff9a')
  stroke(ctx, '#23261b', 1.5, [[-3.6, -13.8], [1.6, -8.4]])
  // Belt with a buckle
  rect(ctx, '#1b1a16', -5, -1.4, 10, 2.5, 0.8)
  rect(ctx, '#a99c6d', 2.6, -1.1, 1.9, 1.9, 0.4)
}

// Origin is between the feet; the soldier faces right and is CONFIG.player.height tall.
function drawPose(ctx, { feet, bob, lean, limp }, look) {
  const hip = [0, HIP + bob]
  drawLeg(ctx, feet[1], [hip[0] - 0.8, hip[1]], look.far, false, 0)
  ctx.save()
  ctx.translate(...hip)
  ctx.rotate(lean * 0.045)
  drawPack(ctx, look)
  ctx.restore()
  drawLeg(ctx, feet[0], [hip[0] + 0.6, hip[1]], look.uniform, true, limp)
  // Holster on the hip
  rect(ctx, '#15140f', hip[0] - 3.4, hip[1] + 0.6, 3.6, 6, 1)
  ctx.save()
  ctx.translate(...hip)
  ctx.rotate(lean * 0.045)
  drawTorso(ctx, look)
  ctx.translate(1, -14.4)
  ctx.rotate(-lean * 0.045)
  ctx.scale(0.93, 0.93)
  drawHead(ctx, look)
  ctx.restore()
}

function drawHand(ctx, x, y) {
  disc(ctx, x, y, 2.4, INK)
  disc(ctx, x, y, 1.8, '#494634')
  disc(ctx, x + 0.4, y - 0.5, 0.8, '#6d694f')
}

const HOLDS = { // where the hands go, measured from the middle of the weapon
  knife: { at: 10, near: [-1.6, 0.6], far: [-1, -4.6] },
  stab: { at: 20, near: [-1.6, 0.6], far: [-13, -1] }, // the arm stretched out
  gun: { at: 15, near: [-0.5, 2.6], far: [1.6, 3] },
  machineGun: { at: 12, near: [-1.4, 3], far: [12.5, 1.8] },
  sniper: { at: 11, near: [-1.4, 2.8], far: [12, 2.2] },
  bazooka: { at: 12, near: [-0.8, 5.4], far: [10.4, 5.4] },
  shotgun: { at: 12, near: [-2.6, 2.6], far: [14, 2.2] },
}

function drawArms(ctx, { gun, prone, ahead = 0 }, { uniform, far, color }) {
  const hold = HOLDS[gun]
  const [gx, gy] = prone ? [hold.at + 4 + ahead, PRONE_GUN_Y] : [hold.at + ahead, GUN_Y]
  const hand = ([x, y]) => [gx + x, gy + y]
  const shoulder = prone ? [4.4, -7.6] : [1, -33.6]
  // Lying down, they lean on their elbows: down from the shoulder, and up again to the weapon.
  const reach = (to) => (prone ? [(shoulder[0] + to[0]) / 2 + 0.4, -3.2] : bend(shoulder, to, 9.5, 9.5, -1))
  const farHand = hand(hold.far)
  limb(ctx, far, [shoulder, reach(farHand), farHand], [5, 4.4, 3.4])
  ctx.save()
  if (prone) { // the magazine stops at the ground
    ctx.beginPath()
    ctx.rect(-20, -40, 80, 41)
    ctx.clip()
  }
  ctx.translate(gx, gy)
  drawGun(ctx, gun === 'stab' ? 'knife' : gun)
  ctx.restore()
  drawHand(ctx, ...farHand)
  const nearHand = hand(hold.near)
  const elbow = reach(nearHand)
  limb(ctx, shade(uniform, 0.05), [shoulder, elbow, nearHand], [6, 5, 3.6])
  // Shoulder patch, elbow pad and glove
  const patch = [shoulder[0] + (elbow[0] - shoulder[0]) * 0.32, shoulder[1] + (elbow[1] - shoulder[1]) * 0.32]
  rect(ctx, shade(color, -0.55), patch[0] - 2.2, patch[1] - 2.2, 4.4, 4.4, 1.2)
  rect(ctx, color, patch[0] - 1.6, patch[1] - 1.6, 3.2, 3.2, 0.8)
  disc(ctx, elbow[0] - 0.3, elbow[1] + 0.5, 2, '#2b2f22')
  drawHand(ctx, ...nearHand)
}

// Leopard crawl, flat on the ground. `reach` runs from -1 to 1 as the legs swap over.
function drawCrawl(ctx, reach, look) {
  const { uniform, far, color } = look
  const leg = (swing, tone, near) => {
    const hip = [-7, -5]
    const knee = [-14.5 + swing * 3.4, -4.2 - Math.max(0, swing) * 1.6]
    const ankle = [-22 + swing * 3.2, -3]
    limb(ctx, tone, [knee, ankle], [4.8, 3.9])
    limb(ctx, tone, [hip, knee], [6.6, 5])
    limb(ctx, near ? '#33291e' : '#171410', [ankle, [ankle[0] - 3.4, -2.6]], [4.4, 3.8])
  }
  leg(-reach, far, false)
  // Body, vest and pack
  limb(ctx, uniform, [[-7, -5.4], [5.5, -7]], [8.4, 9.4])
  limb(ctx, WEB, [[-3, -6.2], [4.6, -7.2]], [7.6, 8.2])
  rect(ctx, INK, -8.6, -14.6, 11.6, 6.4, 2.4)
  rect(ctx, gradient(ctx, -14, -9, ['#5d6643', '#3c422a']), -8, -14, 10.4, 5.2, 2)
  rect(ctx, shade(color, -0.1), -10.6, -13.4, 3.4, 4.6, 1.7)
  leg(reach, uniform, true)
  ctx.save()
  ctx.translate(10.5, -6)
  ctx.scale(0.8, 0.72)
  drawHead(ctx, look)
  ctx.restore()
}

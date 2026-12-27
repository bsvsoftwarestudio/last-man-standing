// Draws the still parts of any level onto one canvas, and the lifts and doors that move in front of it.
// The depth is an illusion: every surface gets a lit top that recedes upwards and a shaded front.
import { CONFIG } from '../config.js'
import { escalatorDx } from '../sim/movers.js'
import { across, BACK, bolt, disc, FRONT, gradient, grain, inside, polygon, rect, shade, softShadow, stroke } from './draw.js'
import { LOOKS } from './themes.js'

export function drawArena(ctx, geom, theme) {
  const look = LOOKS[theme]
  look.backdrop(ctx, geom)
  const platforms = geom.solids.filter((s) => s.type === 'platform')
  const boxes = geom.solids.filter((s) => s.type === 'box').sort((a, b) => a.h - b.h)
  for (const p of platforms) softShadow(ctx, p.x + 8, p.y + 12, p.w - 4, p.h + 4, 16, 0.55)
  if (look.lamp) for (const p of platforms) drawLamps(ctx, p, geom, look)
  for (const shaft of geom.shafts) drawShaft(ctx, shaft, look)
  for (const s of geom.slopes) (s.type === 'escalator' ? drawEscalator : drawStairs)(ctx, s, look)
  for (const p of platforms) (p.h >= 50 ? look.ground : look.floor)(ctx, p)
  for (const d of geom.doors) drawDoorway(ctx, d, look)
  for (const b of boxes) {
    softShadow(ctx, b.x + 5, b.y + b.h - 3, b.w + 4, 4, 8, 0.5)
    look.box(ctx, b)
  }
}

function drawLamps(ctx, p, { slopes, shafts, doors, hazards }, look) {
  if (p.w < 150 || p.h >= 50) return
  const count = Math.max(1, Math.round(p.w / 230))
  for (let i = 0; i < count; i++) {
    const x = p.x + ((i + 0.5) * p.w) / count
    const y = p.y + p.h
    const taken = (s, room) => x > s.x - room && x < s.x + s.w + room && y + 20 > s.y && y < s.y + (s.h ?? s.travel)
    if (![...slopes, ...shafts, ...doors, ...hazards].some((s) => taken(s, 24))) look.lamp(ctx, x, y)
  }
}

function drawShaft(ctx, { x, y, w, travel, loop }, look) {
  const [top, foot] = [y - 54, y + travel]
  const [dark, light, deep] = look.steel
  if (look.glass) return drawGlassShaft(ctx, { x, y, w, top, foot, loop }, look)
  // A recess with latticework at the back
  rect(ctx, across(ctx, x, x + w, ['rgba(4,6,12,0.82)', 'rgba(10,14,24,0.55)', 'rgba(4,6,12,0.82)']), x + 1, top, w - 2, foot - top)
  inside(ctx, [[x + 8, top], [x + w - 8, top], [x + w - 8, foot], [x + 8, foot]], () => {
    for (let at = top; at < foot; at += 45) {
      ctx.globalAlpha = 0.5
      stroke(ctx, dark, 2, [[x + 8, at], [x + w - 8, at + 45]])
      stroke(ctx, deep, 2, [[x + w - 8, at], [x + 8, at + 45]])
      rect(ctx, dark, x + 8, at - 1.5, w - 16, 3)
      ctx.globalAlpha = 1
    }
  })
  // Guide rails
  for (const rail of [x + 2, x + w - 9]) {
    rect(ctx, across(ctx, rail, rail + 7, [deep, light, dark, deep]), rail, top, 7, foot - top)
    for (let at = top + 14; at < foot; at += 45) bolt(ctx, rail + 3.5, at, 1.4, light)
  }
  if (loop) {
    // Arrows show that it only goes up. A toothed chain carries the platforms.
    for (const cx of [x + 13, x + w - 13]) {
      ctx.setLineDash([4, 3])
      stroke(ctx, 'rgba(150,160,180,0.5)', 2.6, [[cx, top], [cx, foot]])
      ctx.setLineDash([])
    }
    for (let at = y + 40; at < foot - 20; at += 60) {
      const mid = x + w / 2
      stroke(ctx, 'rgba(0,0,0,0.35)', 6, [[mid - 11, at + 7], [mid, at - 4], [mid + 11, at + 7]])
      stroke(ctx, 'rgba(255,225,150,0.34)', 4, [[mid - 11, at + 5], [mid, at - 6], [mid + 11, at + 5]])
    }
    return
  }
  // Winch and cables
  for (const cx of [x + w / 2 - 5, x + w / 2 + 5]) stroke(ctx, 'rgba(170,180,200,0.45)', 1.4, [[cx, top + 8], [cx, foot]])
  rect(ctx, '#0c0f16', x - 1, top - 1, w + 2, 16, 2)
  rect(ctx, gradient(ctx, top, top + 14, [light, dark]), x, top, w, 13, 2)
  disc(ctx, x + w / 2, top + 13, 10, '#0c0f16')
  disc(ctx, x + w / 2, top + 13, 8.6, dark)
  disc(ctx, x + w / 2, top + 13, 5.6, light)
  bolt(ctx, x + w / 2, top + 13, 2, deep)
}

// Panes in brass frames, as in a mall.
function drawGlassShaft(ctx, { x, y, w, top, foot, loop }, { steel: [dark, light, deep] }) {
  rect(ctx, 'rgba(36,58,62,0.62)', x, top, w, foot - top)
  rect(ctx, across(ctx, x, x + w, ['rgba(190,235,235,0.22)', 'rgba(190,235,235,0.04)', 'rgba(190,235,235,0.16)']), x, top, w, foot - top)
  for (let at = y; at <= foot; at += 90) {
    const end = Math.min(foot, at + 90)
    if (end - at > 40) polygon(ctx, 'rgba(255,255,255,0.09)', [[x + w * 0.55, at], [x + w * 0.8, at], [x + w * 0.45, end], [x + w * 0.2, end]])
    rect(ctx, gradient(ctx, at - 2, at + 2, [light, deep]), x, at - 2, w, 3)
  }
  for (const post of [x, x + w - 5]) rect(ctx, across(ctx, post, post + 5, [deep, light, dark]), post, top, 5, foot - top)
  if (loop) {
    // Arrows show that it only goes up.
    const mid = x + w / 2
    for (let at = y + 45; at < foot - 20; at += 90) stroke(ctx, 'rgba(255,240,205,0.5)', 3.4, [[mid - 8, at + 4], [mid, at - 4], [mid + 8, at + 4]])
  }
  rect(ctx, 'rgba(40,25,15,0.5)', x - 2, top - 2, w + 4, 14, 3)
  rect(ctx, gradient(ctx, top - 1, top + 10, ['#f4ecdd', '#b9a98f']), x - 1, top - 1, w + 2, 11, 2.5)
}

// Where the ends of a slope are, and how to get from one step to the next.
function slopeLine(s) {
  const way = s.direction === 'right' ? 1 : -1
  const x0 = way > 0 ? s.x : s.x + s.w
  return { way, foot: s.y + s.h, at: (t) => x0 + way * t * s.w, height: (t) => s.y + s.h * (1 - t) }
}

function drawStairs(ctx, s, look) {
  const { tread, side, edge, rail, rope } = look.stairs
  const { way, at, height, foot } = slopeLine(s)
  const count = Math.max(2, Math.round(s.h / 11))
  const [run, rise] = [(s.w / count) * way, s.h / count]
  const under = (t, dy) => [at(t), Math.min(foot, height(t) + dy)]

  // Shadow on the wall behind
  polygon(ctx, 'rgba(0,0,0,0.28)', [[at(0) + 10, foot], [at(1) + 10, s.y + 12], [at(1) + 10, s.y + 42], [at(0.16) + 10, foot]])

  // Railing on the far side
  const posts = Math.max(2, Math.round(s.w / 48))
  const top = (t, up) => [at(t), height(t) - up]
  for (let i = 0; i <= posts; i++) {
    const t = Math.min(0.985, Math.max(0.015, i / posts))
    stroke(ctx, '#0b0d12', 4, [top(t, 0), top(t, 35)])
    stroke(ctx, shade(rail, -0.25), 2.4, [top(t, 0), top(t, 35)])
    if (rope) disc(ctx, ...top(t, 36), 2.6, shade(rail, -0.1))
  }
  for (const [up, width] of [[35, 4], [19, 2.4]]) {
    const points = Array.from({ length: posts * 8 + 1 }, (_, i) => {
      const sag = rope ? Math.sin(((i % 8) / 8) * Math.PI) * 5 : 0
      const [x, y] = top(i / (posts * 8), up)
      return [x, y + sag]
    })
    stroke(ctx, '#0b0d12', width + 1.6, points)
    stroke(ctx, rail, width, points)
    stroke(ctx, 'rgba(255,255,255,0.4)', width * 0.3, points.map(([x, y]) => [x, y - width * 0.25]))
  }

  // The far beam, then each step's top, then the beam in front
  polygon(ctx, shade(side[1], -0.45), [under(0, -4), under(1, -4), under(1, 14), under(0.1, 14)])
  for (let i = 0; i < count; i++) {
    const x = at(0) + i * run
    const y = foot - (i + 0.5) * rise
    const [l, r] = [Math.min(x, x + run), Math.max(x, x + run)]
    polygon(ctx, shade(side[1], -0.25), [[l, y], [r, y], [r, y + rise + 2], [l, y + rise + 2]])
    polygon(ctx, gradient(ctx, y - 6, y + 2, tread), [[l + 1.4, y - 6], [r - 1, y - 6], [r + 0.8, y + 2], [l - 0.8, y + 2]])
    rect(ctx, edge, l - 0.8, y + 1.2, r - l + 1.6, 1.4)
  }
  const zigzag = [[at(0), foot]]
  for (let i = 0; i < count; i++) {
    const y = foot - (i + 0.5) * rise + 2.6
    zigzag.push([at(0) + i * run, y], [at(0) + (i + 1) * run, y])
  }
  zigzag.push(under(1, 24), [at(Math.min(0.3, 26 / s.h)), foot])
  polygon(ctx, gradient(ctx, s.y, foot, side), zigzag)
  inside(ctx, zigzag, () => {
    // A shaded groove along the beam, and wear
    stroke(ctx, 'rgba(0,0,0,0.3)', 5, [under(0, 22), under(1, 22)])
    stroke(ctx, 'rgba(255,255,255,0.18)', 1.2, [under(0, 11), under(1, 11)])
    for (let i = 0; i < count; i++) {
      const y = foot - (i + 0.5) * rise
      rect(ctx, 'rgba(0,0,0,0.3)', Math.min(at(0) + i * run, at(0) + (i + 1) * run), y + 2.6, Math.abs(run), 2)
    }
    grain(ctx, s.x, s.y, s.w, s.h + 4, 0.8)
  })
  for (let i = 1; i < count; i += 2) bolt(ctx, at((i + 0.5) / count), height((i + 0.5) / count) + 13, 1.3, shade(side[0], 0.35))
}

function drawEscalator(ctx, s, look) {
  const { side, glass, rail } = look.escalator
  const { way, at, height, foot } = slopeLine(s)
  const [x0, x1] = [at(0), at(1)]
  const along = (dy) => [[x0, foot + dy], [x1, s.y + dy]]
  polygon(ctx, 'rgba(0,0,0,0.28)', [[x0 + 10, foot], [x1 + 10, s.y + 12], [x1 + 10, s.y + 44], [at(0.2) + 10, foot]])

  // Glass on the far side, under a handrail that curls over at both ends
  const pane = [...along(0), [x1, s.y - 30], [x0, foot - 30]]
  polygon(ctx, `rgba(${glass},0.16)`, pane)
  inside(ctx, pane, () => {
    for (let t = 0.08; t < 1; t += 0.23) {
      polygon(ctx, `rgba(${glass},0.16)`, [[at(t), height(t)], [at(t + 0.07), height(t + 0.07)], [at(t + 0.07) + 14, height(t) - 60], [at(t) + 14, height(t) - 60]])
    }
    for (let t = 0.2; t < 1; t += 0.2) stroke(ctx, `rgba(${glass},0.5)`, 1.2, [[at(t), height(t)], [at(t), height(t) - 30]])
  })
  const hand = [[x0 - way * 3, foot - 6], [x0 - way * 8, foot - 14], [x0 - way * 7, foot - 26], [x0, foot - 31], [x1, s.y - 31], [x1 + way * 6, s.y - 27], [x1 + way * 7, s.y - 16], [x1 + way * 3, s.y - 7]]
  stroke(ctx, '#08090c', 7, hand)
  stroke(ctx, rail, 5, hand)
  stroke(ctx, 'rgba(255,255,255,0.35)', 1.2, hand.slice(3, 5).map(([x, y]) => [x, y - 1.6]))
  stroke(ctx, `rgba(${glass},0.7)`, 1, along(-27.6))

  // The truss, with the shaft the steps run in
  const body = [[x0, foot], [x0, foot - 2], [x1, s.y - 2], [x1, s.y + 28], [at(Math.min(0.34, 30 / s.h)), foot]]
  polygon(ctx, gradient(ctx, s.y, foot, side), body)
  inside(ctx, body, () => {
    stroke(ctx, '#090c12', 15, along(5))
    stroke(ctx, 'rgba(255,255,255,0.28)', 1.4, along(13.6))
    for (let t = 0.12; t < 1; t += 0.14) stroke(ctx, 'rgba(0,0,0,0.35)', 1.2, [[at(t), height(t) + 13], [at(t), height(t) + 40]])
    stroke(ctx, 'rgba(0,0,0,0.4)', 3, along(27))
    grain(ctx, s.x, s.y, s.w, s.h, 0.6)
  })
  // Lit arrows show which way it carries people.
  const slant = Math.atan2(-way * s.h, s.w)
  for (let t = 0.2; t < 0.95; t += 0.16) {
    ctx.save()
    ctx.translate(at(t), height(t) + 21)
    ctx.rotate(slant)
    ctx.scale(Math.sign(escalatorDx(s)), 1)
    stroke(ctx, 'rgba(110,255,170,0.28)', 5, [[-3, -3], [1, 0], [-3, 3]])
    stroke(ctx, '#8dffba', 1.8, [[-3, -3], [1, 0], [-3, 3]])
    ctx.restore()
  }
}

function drawDoorway(ctx, { x, y, w, h }, look) {
  const [dark, light, deep] = look.steel
  rect(ctx, 'rgba(0,0,0,0.42)', x - 4, y, w + 8, h - 4)
  // The far post, the housing the door slides into, and its sill
  for (const side of [x - 6, x + w + 2]) {
    rect(ctx, across(ctx, side, side + 4, [light, dark, deep]), side, y, 4, h - 5)
  }
  rect(ctx, '#0a0c12', x - 9, y - 1, w + 18, 15, 2)
  rect(ctx, gradient(ctx, y, y + 13, [light, dark, deep]), x - 8, y - 1, w + 16, 14, 2)
  bolt(ctx, x - 5, y + 6, 1.3, light)
  bolt(ctx, x + w + 5, y + 6, 1.3, light)
  rect(ctx, deep, x - 7, y + h - 5, w + 14, 7, 1)
  rect(ctx, 'rgba(255,255,255,0.3)', x - 7, y + h - 5, w + 14, 1)
}

// Rollers stand out this far on each side of a lift.
export const LIFT_SIDE = 3
export const LIFT_TOP = BACK
export const LIFT_EXTRA = { w: LIFT_SIDE * 2, h: BACK + 32 }

export function drawLift(ctx, w, theme) {
  const look = LOOKS[theme]
  const [dark, light, deep] = look.steel
  const [x, y] = [LIFT_SIDE, BACK]
  // Struts below
  const foot = y + 28
  for (const [a, b] of [[x + 5, x + w / 2 - 7], [x + w - 5, x + w / 2 + 7]]) {
    stroke(ctx, '#0a0c12', 4.4, [[a, y + 15], [b, foot]])
    stroke(ctx, dark, 2.6, [[a, y + 15], [b, foot]])
  }
  rect(ctx, '#0a0c12', x + w / 2 - 11, foot - 4, 22, 7, 2)
  rect(ctx, gradient(ctx, foot - 3, foot + 2, [light, dark]), x + w / 2 - 10, foot - 3, 20, 5, 1.5)
  // Rollers against the rails
  for (const cx of [x - 0.4, x + w + 0.4]) {
    disc(ctx, cx, y + 11, 4.2, '#0a0c12')
    disc(ctx, cx, y + 11, 2.8, light)
    disc(ctx, cx, y + 11, 1.1, deep)
  }
  // Grating on top
  polygon(ctx, gradient(ctx, 0, y + FRONT, [dark, light]), [[x + 3, 0], [x + w - 3, 0], [x + w, y + FRONT], [x, y + FRONT]])
  for (let i = x + 8; i < x + w - 4; i += 6) stroke(ctx, 'rgba(0,0,0,0.4)', 1.1, [[i + ((x + w / 2 - i) / w) * 5, 1.2], [i, y + 3]])
  rect(ctx, 'rgba(255,255,255,0.75)', x, y + FRONT - 1, w, 1.4)
  // A striped front, with lamps
  rect(ctx, '#0a0c12', x - 0.5, y + FRONT, w + 1, 13, 1.5)
  inside(ctx, [[x, y + FRONT + 0.4], [x + w, y + FRONT + 0.4], [x + w, y + 16], [x, y + 16]], () => {
    rect(ctx, gradient(ctx, y + 4, y + 16, [shade(look.lift, 0.25), look.lift, shade(look.lift, -0.4)]), x, y + 4, w, 13)
    if (look.glass) rect(ctx, gradient(ctx, y + 9, y + 12, ['#ecd193', '#a37f3f']), x, y + 9, w, 2.6)
    else for (let i = x - 10; i < x + w; i += 15) polygon(ctx, 'rgba(18,16,16,0.82)', [[i, y + 16], [i + 8, y + 4], [i + 15, y + 4], [i + 7, y + 16]])
    grain(ctx, x, y, w, 18, 0.8)
  })
  rect(ctx, 'rgba(0,0,0,0.35)', x, y + 13.6, w, 2.4)
  for (const cx of [x + 5, x + w - 5]) {
    disc(ctx, cx, y + 10, 3, '#0a0c12')
    disc(ctx, cx, y + 10, 2, '#fff2c0')
  }
}

// Tinted glass in a brass frame, dark enough to see at once that it is shut.
function drawGlassDoor(ctx, w, h, color, dark, light) {
  rect(ctx, '#2a211a', 0, 0, w, h)
  rect(ctx, across(ctx, 0, w, [light, dark]), 0.8, 0, w - 1.6, h - 1)
  for (const [y, tall] of [[8, h - 62], [h - 48, 40]]) {
    rect(ctx, '#1d3b3e', 2.6, y, w - 5.2, tall, 1)
    rect(ctx, gradient(ctx, y, y + tall, [shade(color, 0.3), color, shade(color, -0.25)]), 3.2, y + 0.6, w - 6.4, tall - 1.2, 0.8)
    for (let at = y + 8; at < y + tall - 12; at += 32) stroke(ctx, 'rgba(255,255,255,0.45)', 1, [[4.4, at + 9], [w - 4.4, at]])
  }
  rect(ctx, '#fff4d8', w / 2 - 0.9, h - 40, 1.8, 13, 0.9)
}

export function drawDoor(ctx, h, theme) {
  const w = CONFIG.door.width
  const { door: color, glass, steel: [dark, light] } = LOOKS[theme]
  if (glass) return drawGlassDoor(ctx, w, h, color, dark, light)
  rect(ctx, '#0b0c10', 0, 0, w, h)
  rect(ctx, across(ctx, 0, w, [shade(color, 0.35), color, shade(color, -0.45)]), 0.8, 0, w - 1.6, h - 1)
  // Panels pressed into it, a window at eye height, and a striped foot
  for (let y = 18; y < h - 70; y += 24) {
    rect(ctx, 'rgba(0,0,0,0.38)', 2.4, y, w - 4.8, 18, 1.2)
    rect(ctx, 'rgba(255,255,255,0.13)', 2.8, y + 15.8, w - 5.6, 1.4)
  }
  rect(ctx, '#0b0c10', 2, h - 44, w - 4, 17, 1.6)
  rect(ctx, gradient(ctx, h - 43, h - 28, ['#bfe4ff', '#5a86ad']), 2.8, h - 43, w - 5.6, 15, 1.2)
  stroke(ctx, 'rgba(255,255,255,0.7)', 0.9, [[4, h - 33], [7.4, h - 41]])
  inside(ctx, [[0.8, h - 15], [w - 0.8, h - 15], [w - 0.8, h - 2], [0.8, h - 2]], () => {
    rect(ctx, '#e4b031', 0, h - 15, w, 14)
    for (let y = h - 24; y < h; y += 7) polygon(ctx, '#1b1a1a', [[0, y + 6], [w, y], [w, y + 3.4], [0, y + 9.4]])
  })
  for (const y of [4, h - 21]) for (const x of [2.8, w - 2.8]) bolt(ctx, x, y, 0.9, '#c9cdd6')
  rect(ctx, 'rgba(255,255,255,0.4)', 0.8, 0, 0.9, h - 1)
  grain(ctx, 0, 0, w, h, 0.7)
}

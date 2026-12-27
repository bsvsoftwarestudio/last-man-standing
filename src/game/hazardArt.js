// Draws the arena's hazards, each in the style of its theme.
import { CONFIG } from '../config.js'
import { dropY, hazardNow } from '../sim/hazards.js'
import { bolt, disc, glow, gradient, grain, inside, polygon, rect, scatter, shade, stroke } from './draw.js'

const { warn } = CONFIG.hazards
export const THING = { w: 40, h: 44, top: 9 } // `top` is what hangs above the area
const EDGE = '#0c0d10'

// What comes down, by theme.
const THINGS = {
  foundry(c) { // a ladle of molten metal tipping over
    glow(c, 20, 24, 20, '255,120,40', 0.6)
    polygon(c, EDGE, [[3, 8], [37, 8], [32, 31], [26, 36], [14, 36], [8, 31]])
    polygon(c, gradient(c, 8, 36, ['#6d6a72', '#3a3840', '#232127']), [[4.2, 9], [35.8, 9], [31, 30.4], [25.6, 35], [14.4, 35], [9, 30.4]])
    polygon(c, gradient(c, 8, 16, ['#fff0ae', '#ff9a34']), [[6, 9.6], [34, 9.6], [33, 14], [27, 13], [25, 19], [21, 14], [15, 17], [12, 13], [7, 14]])
    for (const x of [10, 20, 30]) bolt(c, x, 25, 1.4, '#8c8993')
    stroke(c, '#8c8993', 2.4, [[5, 9], [12, 1], [28, 1], [35, 9]])
  },
  mall(c) { // a run of ceiling lights
    stroke(c, '#23262d', 1.6, [[8, 0], [8, 9]])
    stroke(c, '#23262d', 1.6, [[32, 0], [32, 9]])
    glow(c, 20, 25, 20, '220,235,255', 0.5)
    rect(c, EDGE, 1, 8, 38, 15, 2.5)
    rect(c, gradient(c, 9, 22, ['#99a2b1', '#4c5360']), 2, 9, 36, 13, 2)
    for (const x of [4, 22]) rect(c, gradient(c, 18, 29, ['#ffffff', '#b9d3f2']), x, 20, 14, 6, 2)
  },
  park(c) { // a show light
    stroke(c, '#23181f', 3, [[20, 0], [20, 10]])
    stroke(c, '#2a2028', 3, [[5, 20], [7, 9], [33, 9], [35, 20]])
    glow(c, 20, 30, 20, '255,225,150', 0.6)
    rect(c, EDGE, 6, 10, 28, 22, 5)
    rect(c, gradient(c, 11, 31, ['#c85a6c', '#6a2440']), 7, 11, 26, 20, 4)
    for (let y = 14; y < 24; y += 3) rect(c, 'rgba(0,0,0,0.35)', 11, y, 18, 1.2)
    polygon(c, gradient(c, 27, 36, ['#fff6d0', '#ffc65a']), [[8, 27], [32, 27], [35, 36], [5, 36]])
  },
  cave(c) { // a stalactite
    const shape = [[1, 0], [39, 0], [35, 10], [31, 14], [28, 25], [24, 30], [20.6, 44], [17, 31], [12, 26], [9, 13], [4, 9]]
    polygon(c, '#141d20', shape)
    const inner = shape.map(([x, y]) => [20 + (x - 20) * 0.93, y * 0.96])
    polygon(c, gradient(c, 0, 44, ['#58696b', '#8ea09f', '#c7d6d1']), inner)
    inside(c, inner, () => {
      polygon(c, 'rgba(10,20,24,0.4)', [[22, 0], [40, 0], [30, 22], [21, 44], [24, 20]])
      for (const x of [9, 15, 21, 28]) stroke(c, 'rgba(235,250,245,0.35)', 1, [[x, 0], [x + 2, 11], [19 + (x - 18) * 0.35, 30]])
      grain(c, 0, 0, 40, 44, 1)
    })
  },
  construction(c) { // bricks slipping off a board
    for (const [x, y, turn] of [[2, 12, -0.06], [14.5, 11, 0.04], [27, 12, 0.1], [8, 21.6, 0.05], [21, 21.4, -0.08], [14, 31, 0.12]]) {
      c.save()
      c.translate(x, y)
      c.rotate(turn)
      rect(c, EDGE, -0.7, -0.7, 13, 9.8, 1)
      rect(c, gradient(c, 0, 8.4, [shade('#c96343', scatter(x) * 0.2), '#87391f']), 0, 0, 11.8, 8.4, 0.8)
      rect(c, 'rgba(255,225,205,0.4)', 0.4, 0.3, 11, 1)
      for (const k of [3, 6, 9]) disc(c, k, 4.6, 1, 'rgba(50,14,6,0.55)')
      grain(c, 0, 0, 12, 8.4, 0.9)
      c.restore()
    }
  },
}
export const drawThing = (ctx, theme) => (THINGS[theme] ?? THINGS.foundry)(ctx)

const SPARKS = [0xff6f8a, 0xffd84a, 0x6fe0c8, 0x9a8bff, 0xffffff]

// How each jet looks. count: images per pixel of width. place(i, time): how far along its life image i
// is (0 to 1) and where it goes, as { t, x, y, size, alpha, tint }; x and y are shares of the area.
const JETS = {
  flame: {
    image: 'puff', count: 0.6, add: true,
    place(i, time, strength) {
      const t = (time / 19 + scatter(i * 7)) % 1
      const wander = Math.sin(time / 6 + i * 2) * 0.05 * t
      return {
        x: 0.5 + (scatter(i * 3) - 0.5) * (0.78 - t * 0.5) + wander, y: t * 0.94, size: (0.62 - t * 0.38) * (0.45 + strength * 0.55),
        alpha: Math.min(1, (1 - t) * 1.6) * 0.8, tint: t < 0.16 ? 0xfff0b0 : t < 0.42 ? 0xffa030 : t < 0.7 ? 0xf0561c : 0x8a2412,
      }
    },
  },
  steam: {
    image: 'puff', count: 0.5,
    place(i, time, strength) {
      const t = (time / 26 + scatter(i * 5)) % 1
      return { x: 0.5 + (scatter(i * 11) - 0.5) * (0.35 + t * 0.7), y: t * 0.95, size: (0.18 + t * 0.62) * (0.45 + strength * 0.55), alpha: 0.75 * (1 - t), tint: 0xe9f6f4 }
    },
  },
  fireworks: {
    image: 'spark', count: 1.3, add: true,
    place(i, time) {
      const t = (time / 28 + scatter(i * 13)) % 1
      return { x: 0.5 + (scatter(i * 29) - 0.5) * t * 1.1, y: Math.sin(t * 2.3) * (0.55 + scatter(i) * 0.45), size: 0.9 - t * 0.4, alpha: 1 - t * 0.7, tint: SPARKS[i % SPARKS.length] }
    },
  },
}
const STYLES = {
  foundry: { jet: 'flame', light: 0xff8a3c },
  mall: { jet: 'electric', light: 0x7fd4ff },
  park: { jet: 'fireworks', light: 0xff6fae },
  cave: { jet: 'steam', light: 0x9fe8d8 },
  construction: { jet: 'steam', light: 0xffd23f },
}

function electric(g, { x, y, w, h }, time, strength) {
  const beat = Math.floor(time / 3)
  for (let i = 0; i < 4; i++) {
    const points = Array.from({ length: 9 }, (_, k) => ({
      x: x + 8 + (scatter(beat * 3 + i * 31 + k) * 0.9 + 0.05) * (w - 16), y: y + h - (h * strength * k) / 8,
    }))
    for (const [width, color, alpha] of [[9, 0x3f8dff, 0.16], [4, 0x7fd0ff, 0.5], [1.5, 0xffffff, 1]]) {
      g.lineStyle(width, color, alpha).beginPath().moveTo(points[0].x, points[0].y)
      for (const p of points) g.lineTo(p.x, p.y)
      g.strokePath()
    }
  }
}

// Returns what draws them, for the step `time` (with a fraction). Needs the images from itemArt.js and `thing`.
export function createHazards(scene, hazards, theme, depth) {
  const style = STYLES[theme] ?? STYLES.foundry
  const jet = JETS[style.jet]
  const g = scene.add.graphics().setDepth(depth)
  const views = hazards.map((h) => {
    if (h.kind !== 'jet') return { thing: scene.add.image(0, 0, 'thing').setOrigin(0.5, 0).setDepth(depth) }
    const light = scene.add.image(h.x + h.w / 2, h.y + h.h, 'glow').setDepth(depth).setTint(style.light).setBlendMode('ADD')
    const bits = Array.from({ length: jet ? Math.round(h.w * jet.count) : 0 }, () => scene.add.image(0, 0, jet.image).setDepth(depth).setBlendMode(jet.add ? 'ADD' : 'NORMAL'))
    return { light, bits }
  })

  function drawJet(h, { light, bits }, { phase, t, blink }, time) {
    const floor = h.y + h.h
    g.fillStyle(0x0b0e14).fillRoundedRect(h.x - 3, floor - 4, h.w + 6, 7, 2)
    g.fillStyle(0x4e586a).fillRect(h.x - 2, floor - 3.4, h.w + 4, 1.4)
    g.fillStyle(phase === 'idle' ? 0x252c38 : blink || phase === 'on' ? 0xff4a3d : style.light)
    for (let x = h.x + 3; x < h.x + h.w - 4; x += 7) g.fillRoundedRect(x, floor - 1.6, 4.4, 3, 1)
    const strength = phase === 'warn' ? 0.06 + (t / warn) * 0.16 : phase === 'on' ? Math.min(1, 0.3 + t / 8) : 0
    light.setVisible(strength > 0).setScale((h.w / 45) * (0.8 + strength), 0.5 + strength * 1.8).setAlpha(0.15 + strength * 0.4 + scatter(Math.floor(time / 2)) * 0.12)
    if (style.jet === 'electric' && strength) electric(g, h, time, strength)
    bits.forEach((image, i) => {
      image.setVisible(strength > 0)
      if (!strength) return
      const b = jet.place(i, time, strength)
      image.setPosition(h.x + h.w * b.x, floor - 3 - b.y * h.h * strength).setScale(b.size).setAlpha(b.alpha).setTint(b.tint)
    })
  }

  function drawDrop(h, { thing }, { phase, t, blink }) {
    const floor = h.y + h.h
    if (phase !== 'idle') g.fillStyle(0xff4a3d, blink ? 0.9 : 0.45).fillRoundedRect(h.x, floor - 1.5, h.w, 3, 1.5)
    // The next one is there a while after the last has fallen.
    const shake = phase === 'warn' ? Math.sin(t * 1.3) * 2.2 : 0
    thing.setVisible(phase !== 'idle' || t > 90).setAlpha(phase === 'idle' ? Math.min(1, (t - 90) / 30) : 1)
    thing.setScale(h.w / THING.w * (thing.frame.width ? THING.w / thing.frame.width : 1))
    thing.setPosition(h.x + h.w / 2 + shake, (phase === 'on' ? dropY(h, t) : h.y) - (THING.top * h.w) / THING.w).setRotation(shake * 0.02)
  }

  return function draw(time) {
    g.clear()
    hazards.forEach((h, i) => {
      const { phase, t: whole } = hazardNow(h, Math.floor(time))
      const t = whole + (time % 1)
      const blink = phase === 'warn' && Math.floor(t / 8) % 2 === 0
      // While it warns, the place it is about to strike lights up, brightest at the floor.
      if (phase === 'warn') g.fillGradientStyle(0xff4a3d, 0xff4a3d, 0xff4a3d, 0xff4a3d, 0.02, 0.02, blink ? 0.4 : 0.16, blink ? 0.4 : 0.16).fillRect(h.x, h.y, h.w, h.h)
      ;(h.kind === 'jet' ? drawJet : drawDrop)(h, views[i], { phase, t, blink }, time)
    })
  }
}

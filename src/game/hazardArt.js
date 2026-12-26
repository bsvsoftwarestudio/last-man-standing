// Draws the arena's hazards, each in the style of its theme. Redrawn every frame.
import { CONFIG } from '../config.js'
import { dropY, hazardNow } from '../sim/hazards.js'

const { warn, drop } = CONFIG.hazards

const STYLES = {
  foundry: { jet: flame, thing: molten, light: 0xff8a3c },
  mall: { jet: electric, thing: lamp, light: 0x7fd4ff },
  park: { jet: fireworks, thing: lamp, light: 0xff6fae },
  cave: { jet: steam, thing: stalactite, light: 0x9fe8d8 },
  construction: { jet: steam, thing: bricks, light: 0xffd23f },
}

// The same number for the same n, and different ones for neighbours.
const scatter = (n) => (((Math.sin(n * 12.9898) * 43758.5453) % 1) + 1) % 1

// strength: 0 to 1, how much of its height it fills.
function flame(g, { x, y, w, h }, time, strength) {
  const count = Math.round(w / 5)
  for (const [color, size, reach] of [[0xe8481c, 11, 1], [0xff9a2e, 8, 0.75], [0xffe28a, 5, 0.45]]) {
    for (let i = 0; i < count; i++) {
      const up = (time / 16 + scatter(i * 7 + size)) % 1
      const cx = x + 8 + scatter(i * 3 + size) * (w - 16) + Math.sin(time / 5 + i) * 3
      g.fillStyle(color, 0.85 * (1 - up * 0.7)).fillCircle(cx, y + h - 4 - up * h * strength * reach, size * (1 - up * 0.6) * (0.5 + strength / 2))
    }
  }
}

function steam(g, { x, y, w, h }, time, strength) {
  for (let i = 0; i < w / 3; i++) {
    const up = (time / 22 + scatter(i * 5)) % 1
    const cx = x + w / 2 + (scatter(i * 11) - 0.5) * w * (0.4 + up * 0.7)
    g.fillStyle(0xe6f6f4, 0.42 * (1 - up)).fillCircle(cx, y + h - up * h * strength, (5 + up * 12) * (0.4 + strength * 0.6))
  }
}

function electric(g, { x, y, w, h }, time, strength) {
  const beat = Math.floor(time / 3)
  for (let i = 0; i < 4; i++) {
    let px = x + 8 + scatter(beat + i * 17) * (w - 16)
    let py = y + h
    g.lineStyle(i ? 2 : 3.5, i ? 0x8fdcff : 0xffffff, 0.9).beginPath().moveTo(px, py)
    for (let k = 1; k <= 6; k++) {
      px = x + scatter(beat * 3 + i * 31 + k) * w
      py = y + h - (h * strength * k) / 6
      g.lineTo(px, py)
    }
    g.strokePath()
  }
  g.fillStyle(0x6fc8ff, 0.12).fillRect(x, y + h - h * strength, w, h * strength)
}

const SPARKS = [0xff6f8a, 0xffd84a, 0x6fe0c8, 0x9a8bff, 0xffffff]
function fireworks(g, { x, y, w, h }, time, strength) {
  for (let i = 0; i < w; i++) {
    const t = (time / 26 + scatter(i * 13)) % 1
    const side = (scatter(i * 29) - 0.5) * w
    g.fillStyle(SPARKS[i % SPARKS.length], 1 - t * 0.6).fillCircle(x + w / 2 + side * t, y + h - h * strength * Math.sin(t * 2.4) * (0.6 + scatter(i) * 0.4), 2.6)
  }
}

function stalactite(g, x, y, w) {
  g.fillStyle(0x5d6d70).fillTriangle(x, y - 6, x + w, y - 6, x + w / 2, y + drop.size + 8)
  g.fillStyle(0x8fa3a3).fillTriangle(x + 4, y - 6, x + w * 0.45, y - 6, x + w / 2, y + drop.size + 4)
}
function bricks(g, x, y, w) {
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 3 - row; i++) {
      const bw = w / 3
      g.fillStyle(row + i === 1 ? 0xc8613d : 0xa94a2c).fillRect(x + i * bw + (row * bw) / 2, y + 12 - row * 12, bw - 2, 11)
    }
  }
}
function lamp(g, x, y, w) {
  g.fillStyle(0x39404f).fillRect(x, y, w, 9)
  g.fillStyle(0xfff3c4).fillRect(x + 4, y + 9, w - 8, 7)
  g.fillStyle(0xfff3c4, 0.25).fillTriangle(x + 4, y + 16, x + w - 4, y + 16, x + w / 2, y + 40)
}
function molten(g, x, y, w) {
  g.fillStyle(0xe8481c).fillEllipse(x + w / 2, y + 12, w * 0.8, 26)
  g.fillStyle(0xffb648).fillEllipse(x + w / 2, y + 13, w * 0.5, 16)
}

// time: the step to draw, with a fraction.
export function drawHazards(g, hazards, theme, time) {
  const style = STYLES[theme] ?? STYLES.foundry
  g.clear()
  for (const h of hazards) {
    const { phase, t: whole } = hazardNow(h, Math.floor(time))
    const t = whole + (time % 1)
    const floor = h.y + h.h
    const blink = phase === 'warn' && Math.floor(t / 8) % 2 === 0
    // While it warns, the place it is about to strike lights up.
    if (phase === 'warn') g.fillStyle(0xff4a3d, blink ? 0.2 : 0.08).fillRect(h.x, h.y, h.w, h.h)
    if (h.kind === 'jet') {
      g.fillStyle(0x10151f).fillRect(h.x, floor - 4, h.w, 7)
      g.fillStyle(phase === 'idle' ? 0x55606f : blink || phase === 'on' ? 0xff4a3d : style.light)
      for (let x = h.x + 5; x < h.x + h.w - 4; x += 10) g.fillRect(x, floor - 3, 5, 4)
      if (phase === 'warn') style.jet(g, h, time, 0.06 + (t / warn) * 0.16)
      if (phase === 'on') style.jet(g, h, time, Math.min(1, 0.3 + t / 8))
    } else {
      g.fillStyle(phase === 'idle' ? 0x10151f : 0xff4a3d, phase === 'idle' ? 0.35 : blink ? 0.9 : 0.5).fillRect(h.x, floor - 2, h.w, 3)
      if (phase === 'on') style.thing(g, h.x, dropY(h, t), h.w)
      else {
        // The next one is there a while after the last has fallen.
        const shake = phase === 'warn' ? Math.sin(t * 1.3) * 2.5 : 0
        if (phase === 'warn' || t > 90) style.thing(g, h.x + shake, h.y, h.w)
      }
    }
  }
}

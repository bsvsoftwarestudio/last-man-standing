import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { clearTouch, holdTouch, readTouch } from '../src/game/touch.js'
import { frameArena, MARGIN, readStick } from '../src/game/view.js'
import { emptyInput } from '../src/sim/input.js'

const { width: W, height: H } = CONFIG.world

describe('the camera on a touch screen', () => {
  // Long phone, older phone, small phone, tablet, and upright.
  const screens = [[932, 430], [844, 390], [667, 375], [568, 320], [1024, 768], [390, 844]]
  it.each(screens)('never shows anything empty at the edges on a %i by %i screen', (w, h) => {
    for (const wide of [true, false]) for (const x of [0, 60, 960, W]) for (const y of [0, 310, H]) {
      const f = frameArena(w, h, x, y, wide)
      const [halfW, halfH] = [w / f.zoom / 2, h / f.zoom / 2]
      expect(f.x - halfW).toBeGreaterThanOrEqual(-MARGIN.beside - 0.01)
      expect(f.x + halfW).toBeLessThanOrEqual(W + MARGIN.beside + 0.01)
      expect(f.y - halfH).toBeGreaterThanOrEqual(-0.01)
      expect(f.y + halfH).toBeLessThanOrEqual(H + MARGIN.below + 0.01)
      // The spot being followed stays on the screen.
      expect(Math.abs(f.x - x)).toBeLessThanOrEqual(halfW)
      expect(Math.abs(f.y - y)).toBeLessThanOrEqual(halfH)
    }
  })

  it('shows the full width in the wide view', () => {
    expect(844 / frameArena(844, 390, 100, 100, true).zoom).toBeCloseTo(W)
  })
})

describe('on-screen controls', () => {
  it('read the stick', () => {
    expect(readStick(0, 0)).toEqual({ left: false, right: false, jump: false, down: false })
    expect(readStick(40, 5)).toEqual({ left: false, right: true, jump: false, down: false })
    expect(readStick(-32, 32)).toEqual({ left: true, right: false, jump: false, down: true })
    expect(readStick(3, 45)).toEqual({ left: false, right: false, jump: false, down: true })
    expect(readStick(3, -45)).toEqual({ left: false, right: false, jump: true, down: false })
    expect(readStick(32, -32)).toEqual({ left: false, right: true, jump: true, down: false })
  })

  it('do not jump again and again for a thumb resting on the line', () => {
    expect(readStick(0, -20, false).jump).toBe(false)
    expect(readStick(0, -20, true).jump).toBe(true)
    expect(readStick(0, -10, true).jump).toBe(false)
  })

  it('count a quick tap once, even if it ended before the game looked', () => {
    clearTouch()
    holdTouch('jump', true)
    holdTouch('jump', false)
    expect(readTouch(emptyInput()).jump).toBe(true)
    expect(readTouch(emptyInput()).jump).toBe(false)
    holdTouch('shoot', true)
    readTouch(emptyInput())
    expect(readTouch(emptyInput()).shoot).toBe(true)
    clearTouch()
    expect(readTouch(emptyInput()).shoot).toBe(false)
  })
})

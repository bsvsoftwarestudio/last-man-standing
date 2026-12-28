import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { chooseWeapon, clearTouch, holdTouch, readChoice, readTouch } from '../src/game/touch.js'
import { frameArena, MARGIN, readStick } from '../src/game/view.js'
import { createState, step } from '../src/sim/index.js'
import { emptyInput } from '../src/sim/input.js'
import { weapon } from '../src/sim/weapons.js'
import { loadBuiltInLevel } from '../src/level/levels/index.js'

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
      expect(f.y - halfH).toBeGreaterThanOrEqual(-MARGIN.above - 0.01)
      expect(f.y + halfH).toBeLessThanOrEqual(H + MARGIN.below + 0.01)
      // The spot being followed stays on the screen.
      expect(Math.abs(f.x - x)).toBeLessThanOrEqual(halfW)
      expect(Math.abs(f.y - y)).toBeLessThanOrEqual(halfH)
    }
  })

  it.each(screens.slice(0, 5))('leaves room for the display over the top floor on a %i by %i screen', (w, h) => {
    for (const wide of [true, false]) {
      const f = frameArena(w, h, 960, 90, wide)
      expect((60 - f.y) * f.zoom + h / 2).toBeGreaterThan(50) // where the name over somebody's head is on the screen
    }
  })

  it('shows the full width in the wide view', () => {
    expect(844 / frameArena(844, 390, 100, 100, true).zoom).toBeCloseTo(W)
  })
})

describe('on-screen controls', () => {
  it('read the stick', () => {
    expect(readStick(0, 0)).toEqual({ left: false, right: false, down: false })
    expect(readStick(40, 5)).toEqual({ left: false, right: true, down: false })
    expect(readStick(-32, 32)).toEqual({ left: true, right: false, down: true })
    expect(readStick(3, 45)).toEqual({ left: false, right: false, down: true })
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

  // Plays steps with these keys held, after somebody has tapped a weapon in the display.
  function tap(name, keys = {}, steps = 12) {
    const state = createState({ level: loadBuiltInLevel('foundry'), players: [{ id: 'a' }, { id: 'b' }], seed: 1, countdown: 0 })
    const [me] = state.players
    Object.assign(me, { gun: 'gun', ammo: 5, machineGunRounds: 5, sniperRounds: 1, bazookaRounds: 1 })
    clearTouch()
    chooseWeapon(name)
    const shots = []
    for (let i = 0; i < steps; i++) shots.push(...step(state, { a: readChoice({ ...emptyInput(), ...keys }, me) }).filter((e) => e.type === 'shot'))
    return { me, shots: shots.map((e) => e.bullet.gun) }
  }

  it.each(['knife', 'gun', 'machineGun', 'sniper', 'bazooka'])('take the %s in hand when it is tapped', (name) => {
    expect(weapon(tap(name).me)).toBe(name)
  })

  it('fire nothing on the way to the weapon that was tapped', () => {
    expect(tap('knife', { shoot: true }).shots).toEqual([])
    expect(tap('sniper', { shoot: true }).shots).toEqual(['sniper'])
  })

  it('ignore a tap on a weapon that has just run out, and leave the last word to the switch key', () => {
    expect(weapon(tap('shotgun').me)).toBe('gun')
    expect(weapon(tap('bazooka', { swap: true }).me)).toBe('machineGun')
  })
})

import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { jumpHeight, mobility, moveSpeed, SUPPORT } from '../src/sim/movement.js'
import { FLOOR, makeState, press, run, typesOf } from './helpers.js'

const HALF = CONFIG.player.width / 2
const highest = (state, inputs, steps = 90) => {
  let top = Infinity
  run(state, steps, inputs, (s) => { top = Math.min(top, s.players[0].y) })
  return top
}

describe('walking', () => {
  it('reaches full speed, faces the way it walks and stops', () => {
    const s = makeState([200, 1800])
    run(s, 30, { a: press('left') })
    expect(s.players[0].vx).toBeCloseTo(-CONFIG.player.speed)
    expect(s.players[0].facing).toBe(-1)
    run(s, 30)
    expect(s.players[0].vx).toBe(0)
  })

  it('stays inside the arena', () => {
    const s = makeState([50, 1800])
    run(s, 120, { a: press('left') })
    expect(s.players[0].x).toBe(HALF)
  })

  it('is stopped by a box', () => {
    const s = makeState([200, 1800], [{ type: 'box', x: 300, y: FLOOR - 50, w: 50, h: 50 }])
    run(s, 120, { a: press('right') })
    expect(s.players[0].x).toBe(300 - HALF)
    expect(s.players[0].y).toBe(FLOOR)
  })

  it('steps over a small ledge', () => {
    const s = makeState([200, 1800], [{ type: 'platform', x: 300, y: FLOOR - 10, w: 200, h: 20 }])
    run(s, 40, { a: press('right') })
    expect(s.players[0].y).toBe(FLOOR - 10)
  })
})

describe('jumping', () => {
  it('reaches the configured height and lands again', () => {
    const s = makeState([200, 1800])
    expect(highest(s, { a: press('jump') })).toBeCloseTo(FLOOR - CONFIG.player.jumpHeight, 0)
    expect(s.players[0].grounded).toBe(true)
  })

  it('jumps once per key press', () => {
    const s = makeState([200, 1800])
    expect(typesOf(run(s, 200, { a: press('jump') })).filter((t) => t === 'jump')).toHaveLength(1)
  })

  it('bumps its head on a platform', () => {
    const s = makeState([200, 1800], [{ type: 'platform', x: 100, y: FLOOR - 100, w: 200, h: 20 }])
    expect(highest(s, { a: press('jump') })).toBe(FLOOR - 80 + CONFIG.player.height)
  })

  it('lands on a platform within reach', () => {
    const s = makeState([200, 1800], [{ type: 'platform', x: 230, y: FLOOR - 60, w: 200, h: 20 }])
    run(s, 60, { a: press('jump', 'right') })
    expect(s.players[0].y).toBe(FLOOR - 60)
  })
})

describe('health effects', () => {
  it('falls to the configured worst speed and jump height', () => {
    const { speed, jumpHeight: full } = CONFIG.player
    const { minSpeedFactor, minJumpHeightFactor } = CONFIG.health
    expect(moveSpeed(100)).toBeCloseTo(speed)
    expect(moveSpeed(20)).toBeCloseTo(speed * minSpeedFactor)
    expect(jumpHeight(100)).toBeCloseTo(full)
    expect(jumpHeight(20)).toBeCloseTo(full * minJumpHeightFactor)
    for (let h = 20; h < 100; h += 20) {
      expect(moveSpeed(h)).toBeLessThan(moveSpeed(h + 20))
      expect(jumpHeight(h)).toBeLessThan(jumpHeight(h + 20))
    }
  })

  it('shows in real movement', () => {
    const s = makeState([200, 1800])
    s.players[0].health = 20
    expect(highest(s, { a: press('jump') })).toBeCloseTo(FLOOR - CONFIG.player.jumpHeight * CONFIG.health.minJumpHeightFactor, 0)
    run(s, 30, { a: press('right') })
    expect(s.players[0].vx).toBeCloseTo(CONFIG.player.speed * CONFIG.health.minSpeedFactor)
  })

  it('leg wounds slow more than their damage alone, but never below the worst', () => {
    const hurt = { health: 90, legWounds: 1 }
    expect(mobility(hurt)).toBeLessThan(90)
    expect(moveSpeed(mobility({ health: 50, legWounds: 5 }))).toBeCloseTo(moveSpeed(CONFIG.health.crippled))
  })

  it('a badly hurt player can still get over a half-height box', () => {
    const s = makeState([250, 1800], [{ type: 'box', x: 300, y: FLOOR - 22, w: 50, h: 22 }])
    s.players[0].health = CONFIG.health.crippled
    run(s, 60, { a: press('right') })
    expect(s.players[0].x).toBe(300 - HALF)
    run(s, 30, { a: press('right', 'jump') })
    expect(s.players[0].y).toBe(FLOOR - 22)
  })
})

describe('crawling', () => {
  it('is slower than walking, and ends when down is let go', () => {
    const s = makeState([200, 1800])
    run(s, 30, { a: press('right', 'down') })
    expect(s.players[0].prone).toBe(true)
    expect(s.players[0].vx).toBeCloseTo(CONFIG.player.speed * CONFIG.player.crawlFactor)
    run(s, 2)
    expect(s.players[0].prone).toBe(false)
  })

  it('fits under a low ceiling, where nobody can stand up or jump', () => {
    const s = makeState([200, 1800], [{ type: 'platform', x: 230, y: FLOOR - 40, w: 200, h: 20 }])
    run(s, 60, { a: press('right') })
    expect(s.players[0].x).toBe(230 - HALF)
    run(s, 60, { a: press('right', 'down') })
    expect(s.players[0].x).toBeGreaterThan(240)
    run(s, 10, { a: press('jump') })
    expect(s.players[0]).toMatchObject({ prone: true, y: FLOOR })
    run(s, 300, { a: press('right') })
    expect(s.players[0].prone).toBe(false)
    expect(s.players[0].x).toBeGreaterThan(430)
  })
})

describe('stairs and escalators', () => {
  const stairs = { type: 'stairs', x: 300, y: FLOOR - 180, w: 240, h: 180, direction: 'right' }
  const upper = { type: 'platform', x: 540, y: FLOOR - 180, w: 400, h: 20 }

  it('are climbed onto the floor above and walked back down', () => {
    const s = makeState([250, 1800], [stairs, upper])
    run(s, 180, { a: press('right') })
    expect(s.players[0].y).toBe(FLOOR - 180)
    const events = run(s, 180, { a: press('left') })
    expect(s.players[0].y).toBe(FLOOR)
    expect(typesOf(events)).not.toContain('land') // feet never left the steps
  })

  it('are walked past, or dropped through, with down held', () => {
    const s = makeState([250, 1800], [stairs, upper])
    run(s, 260, { a: press('right', 'down') })
    expect(s.players[0].x).toBeGreaterThan(540)
    expect(s.players[0].y).toBe(FLOOR)

    const t = makeState([250, 1800], [stairs, upper])
    run(t, 50, { a: press('right') })
    expect(t.players[0].support).toBe(SUPPORT.SLOPE)
    run(t, 40, { a: press('down') })
    expect(t.players[0].y).toBe(FLOOR)
  })

  it('an escalator carries a player who stands still', () => {
    const s = makeState([250, 1800], [{ ...stairs, type: 'escalator', travel: 'up', speed: 1 }, upper])
    run(s, 35, { a: press('right') })
    const { x, y } = s.players[0]
    run(s, 60)
    expect(s.players[0].x).toBeGreaterThan(x + 50)
    expect(s.players[0].y).toBeLessThan(y - 35)
    run(s, 300)
    expect(s.players[0].y).toBe(FLOOR - 180)
  })
})

describe('lifts with down held', () => {
  const alone = { type: 'lift', x: 400, w: 100, y: 400, travel: 390, speed: 1, pause: 90, direction: 'up', cars: 1 }
  const chain = { type: 'lift', x: 400, w: 100, y: 300, travel: 700, speed: 1, pause: 90, direction: 'up', cars: 4 }

  it('catch whoever falls on them, who then lies down on them', () => {
    for (const lift of [alone, chain]) {
      const s = makeState([450, 1800], [lift])
      Object.assign(s.players[0], { y: 250, vy: 0, grounded: false, support: SUPPORT.NONE })
      let steps = 0
      while (!s.players[0].grounded && steps++ < 200) run(s, 1, { a: press('down') })
      expect(s.players[0].support).toBe(SUPPORT.LIFT)
      expect(s.players[0].y).toBeLessThan(FLOOR - 200)
      const { supportIndex } = s.players[0]
      run(s, 60, { a: press('down') })
      expect(s.players[0]).toMatchObject({ support: SUPPORT.LIFT, supportIndex, prone: true })
    }
  })

  it('catch whoever drops off the stairs above them', () => {
    const s = makeState([250, 1800], [
      { type: 'stairs', x: 380, y: 420, w: 160, h: 120, direction: 'right' },
      { ...alone, y: FLOOR - 200, travel: 100 },
    ])
    Object.assign(s.players[0], { x: 450, y: 300, vy: 0, grounded: false, support: SUPPORT.NONE })
    run(s, 40)
    expect(s.players[0].support).toBe(SUPPORT.SLOPE)
    run(s, 120, { a: press('down') })
    expect(s.players[0].support).toBe(SUPPORT.LIFT)
  })

  it('take whoever crawls onto them from a floor', () => {
    const floor = { type: 'platform', x: 200, y: 600, w: 200, h: 20 }
    const s = makeState([250, 1800], [floor, { ...alone, y: 598, travel: 100 }])
    Object.assign(s.players[0], { x: 340, y: 600 })
    let seen = false
    run(s, 600, { a: press('right', 'down') }, (now) => { seen ||= now.players[0].support === SUPPORT.LIFT })
    expect(seen).toBe(true)
  })
})

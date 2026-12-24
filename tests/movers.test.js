import { describe, expect, it } from 'vitest'
import { SUPPORT } from '../src/sim/movement.js'
import { liftPeriod, liftY } from '../src/sim/movers.js'
import { FLOOR, makeState, press, run, typesOf } from './helpers.js'

const lift = { type: 'lift', x: 160, y: FLOOR - 300, w: 80, travel: 300, speed: 1.5, pause: 60, direction: 'up' }

describe('lifts', () => {
  it('follow the step count alone and never jump', () => {
    const period = liftPeriod(lift)
    expect(liftY(lift, 0)).toBe(FLOOR)
    expect(liftY(lift, period / 2)).toBe(FLOOR - 300)
    for (let t = 0; t < period * 2; t++) {
      expect(liftY(lift, t)).toBe(liftY(lift, t + period))
      expect(Math.abs(liftY(lift, t + 1) - liftY(lift, t))).toBeLessThanOrEqual(lift.speed)
    }
    expect(liftY({ ...lift, direction: 'down' }, 0)).toBe(FLOOR - 300)
  })

  it('carry a player up and down, exactly on the surface', () => {
    const s = makeState([200, 1800], [lift])
    run(s, liftPeriod(lift) + 30, {}, () => {
      const p = s.players[0]
      expect(p.grounded).toBe(true)
      expect(p.y).toBeCloseTo(liftY(lift, s.tick), 6)
    })
    expect(s.players[0].support).toBe(SUPPORT.LIFT)
  })

  it('never crush a player underneath', () => {
    const s = makeState([200, 1800], [{ ...lift, direction: 'down' }])
    run(s, liftPeriod(lift) / 2 + 10)
    expect(s.players[0].y).toBe(FLOOR)
  })

  it('leave a player behind who is blocked by a ceiling', () => {
    const s = makeState([200, 1800], [lift, { type: 'platform', x: 100, y: FLOOR - 200, w: 200, h: 20 }])
    run(s, 300, {}, () => expect(s.players[0].y - 36).toBeGreaterThanOrEqual(FLOOR - 180))
    expect(s.players[0].y).toBe(FLOOR)
  })
})

describe('doors', () => {
  const door = { type: 'door', x: 300, y: FLOOR - 160, h: 160, open: false }

  it('stop players until opened, once per key press', () => {
    const s = makeState([200, 1800], [door])
    run(s, 60, { a: press('right') })
    expect(s.players[0].x).toBe(290)
    expect(typesOf(run(s, 30, { a: press('interact') })).filter((t) => t === 'door')).toHaveLength(1)
    run(s, 60, { a: press('right') })
    expect(s.players[0].x).toBeGreaterThan(320)
  })

  it('cannot be used from far away', () => {
    const s = makeState([200, 1800], [door])
    run(s, 5, { a: press('interact') })
    expect(s.doors[0]).toBe(false)
  })

  it('do not close on somebody', () => {
    const s = makeState([306, 340], [{ ...door, open: true }])
    run(s, 1, { b: press('interact') })
    expect(s.doors[0]).toBe(true)
    s.players[0].x = 200
    run(s, 1)
    run(s, 1, { b: press('interact') })
    expect(s.doors[0]).toBe(false)
  })

  it('block bullets only when closed', () => {
    for (const open of [false, true]) {
      const s = makeState([200, 400], [{ ...door, open }])
      run(s, 60, { a: press('shoot') })
      expect(s.players[1].health < 100).toBe(open)
    }
  })
})

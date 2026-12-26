import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { SUPPORT } from '../src/sim/movement.js'
import { liftMove, liftPeriod, liftY } from '../src/sim/movers.js'
import { getGeometry } from '../src/sim/collision.js'
import { findRoute, floorAt, getNavGraph } from '../src/level/navgraph.js'
import { FLOOR, makeLevel, makeState, press, run, typesOf } from './helpers.js'

const lift = { type: 'lift', x: 160, y: FLOOR - 300, w: 80, travel: 300, speed: 1.5, pause: 60, direction: 'up' }

describe('one-way lifts', () => {
  const loop = { type: 'lift', x: 160, y: FLOOR - 400, w: 80, travel: 400, speed: 1, cars: 4, direction: 'up' }
  const landing = { type: 'platform', x: 240, y: FLOOR - 200, w: 200, h: 20 }

  it.each(['up', 'down'])('have evenly spaced platforms that only ever go %s', (direction) => {
    const { lifts } = getGeometry(makeLevel([{ ...loop, direction }]))
    expect(lifts).toHaveLength(4)
    for (let t = 0; t < 900; t++) {
      const ys = lifts.map((l) => liftY(l, t)).sort((a, b) => a - b)
      for (const [i, y] of ys.slice(1).entries()) expect(y - ys[i]).toBeCloseTo(100, 6)
      for (const l of lifts) expect([0, direction === 'up' ? -1 : 1]).toContain(Math.round(liftMove(l, t) * 1e6) / 1e6)
    }
  })

  it('carry a rider up, and never take anybody back down with them', () => {
    const s = makeState([200, 1800], [loop])
    const [p] = s.players
    let highest = FLOOR
    let before = p.y
    run(s, 1500, {}, () => {
      expect(Math.abs(p.y - before)).toBeLessThan(15) // falls onto the next one at worst
      before = p.y
      highest = Math.min(highest, p.y)
    })
    expect(highest).toBeLessThan(FLOOR - 390)
  })

  it('put a rider down safely at the bottom, and catch nobody who is not on them', () => {
    const s = makeState([200, 1800], [{ ...loop, direction: 'down' }])
    const [p] = s.players
    Object.assign(p, { y: FLOOR - 380, grounded: false })
    run(s, 600, { a: press('down') }, () => expect(p.y).toBeGreaterThan(FLOOR - 381)) // lying down on it is safe too
    expect(p).toMatchObject({ y: FLOOR, grounded: true })
    run(s, 600, {}, () => expect(p.y).toBe(FLOOR))
  })

  it('are never planned against their direction', () => {
    const route = (direction, from, to) => {
      const graph = getNavGraph(makeLevel([{ ...loop, direction }, landing]))
      return findRoute(graph, floorAt(graph, 300, from).id, 300, floorAt(graph, 300, to).id, 300)?.links.map((l) => l.type)
    }
    expect(route('up', FLOOR, FLOOR - 200)).toEqual(['board', 'ride', 'alight'])
    expect(route('up', FLOOR - 200, FLOOR)).not.toContain('board')
    expect(route('down', FLOOR, FLOOR - 200)).toBeUndefined()
  })
})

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

  it('can be left at the lowest stop by lying down, without being put back on', () => {
    const s = makeState([200, 1800], [lift])
    run(s, 5)
    expect(s.players[0].support).toBe(SUPPORT.LIFT)
    run(s, 2, { a: press('down') })
    run(s, 5)
    expect(s.players[0].support).toBe(SUPPORT.SOLID)
    run(s, 100)
    expect(s.players[0].support).toBe(SUPPORT.LIFT) // still standing there when it leaves
  })

  it('never crush a player underneath', () => {
    const s = makeState([200, 1800], [{ ...lift, direction: 'down' }])
    run(s, liftPeriod(lift) / 2 + 10)
    expect(s.players[0].y).toBe(FLOOR)
  })

  it('leave a player behind who is blocked by a ceiling', () => {
    const s = makeState([200, 1800], [lift, { type: 'platform', x: 100, y: FLOOR - 200, w: 200, h: 20 }])
    run(s, 300, {}, () => expect(s.players[0].y - CONFIG.player.height).toBeGreaterThanOrEqual(FLOOR - 180))
    expect(s.players[0].y).toBe(FLOOR)
  })
})

describe('doors', () => {
  const door = { type: 'door', x: 300, y: FLOOR - 160, h: 160, open: false }

  it('close soon after somebody has gone through, or later if nobody does', () => {
    const s = makeState([280, 1800], [door])
    run(s, 1, { a: press('interact') })
    let closedAt = null
    run(s, 90, { a: press('right') }, () => { if (!s.doors[0]) closedAt ??= s.players[0].x })
    expect(closedAt).toBeGreaterThan(320)
    expect(closedAt).toBeLessThan(365)

    const t = makeState([280, 1800], [door])
    run(t, 1, { a: press('interact') })
    run(t, CONFIG.door.openFor - 10)
    expect(t.doors[0]).toBe(true)
    run(t, 10)
    expect(t.doors[0]).toBe(false)
  })

  it('stay locked for five seconds once somebody has gone through', () => {
    const s = makeState([280, 1800], [door])
    run(s, 1, { a: press('interact') })
    let closed = false
    run(s, 90, { a: press('right') }, () => { closed ||= !s.doors[0] && s.doorLocks[0] === CONFIG.door.lockFor })
    expect(closed).toBe(true)
    s.players[0].x = 340
    s.doorLocks[0] = 100
    expect(typesOf(run(s, 1, { a: press('interact') }))).toContain('locked')
    expect(s.doors[0]).toBe(false)
    run(s, 100)
    run(s, 1, { a: press('interact') })
    expect(s.doors[0]).toBe(true)
  })

  it('can be opened again at once if nobody went through', () => {
    const s = makeState([280, 1800], [door])
    for (const open of [true, false, true]) {
      run(s, 1, { a: press('interact') })
      run(s, 1)
      expect(s.doors[0]).toBe(open)
    }
  })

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

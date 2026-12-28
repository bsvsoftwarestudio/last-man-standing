import { describe, expect, it } from 'vitest'
import { limpLevel, LIMP_LEVELS } from '../src/game/characterArt.js'
import { LOOKS } from '../src/game/themes.js'
import { THEMES } from '../src/level/schema.js'
import { CONFIG } from '../src/config.js'
import { loadBuiltInLevel } from '../src/level/levels/index.js'
import { getGeometry } from '../src/sim/collision.js'
import { emptyInput } from '../src/sim/input.js'
import { createBody, moveBody } from '../src/sim/movement.js'
import { FLOOR, makeState, press, run } from './helpers.js'

const UP = FLOOR - 400
const PORTALS = [
  { type: 'platform', x: 1620, y: UP, w: 300, h: 20 },
  { type: 'portal', x: 0, y: FLOOR, pair: 1 },
  { type: 'portal', x: 1920, y: UP, pair: 1 },
]

describe('portals', () => {
  it('take whoever walks in to the other one, once, until they step out', () => {
    const s = makeState([100, 1000], PORTALS)
    const [p] = s.players
    const events = run(s, 40, { a: press('left') }, () => expect(p.grounded).toBe(true))
    expect(events.filter((e) => e.type === 'portal')).toEqual([{ type: 'portal', playerId: 'a', portal: 1, x: 1910, y: UP }])
    run(s, 300)
    expect(p.y).toBe(UP) // standing still in it does nothing
    run(s, 20, { a: press('left') })
    expect(p.y).toBe(UP)
    run(s, 40, { a: press('right') })
    expect(p).toMatchObject({ y: FLOOR })
    expect(p.x).toBeLessThan(100)
  })

  it('catch whoever falls or crawls in', () => {
    const s = makeState([10, 1000], PORTALS)
    Object.assign(s.players[0], { y: FLOOR - 120, grounded: false })
    run(s, 40)
    expect(s.players[0]).toMatchObject({ y: UP, grounded: true })
    const t = makeState([60, 1000], PORTALS)
    run(t, 60, { a: press('left', 'down') })
    expect(t.players[0]).toMatchObject({ y: UP, prone: true })
  })
})

describe('portals in the built-in arenas', () => {
  const { width } = CONFIG.world
  const half = CONFIG.player.width / 2

  it.each(['park', 'cave', 'space'])('have no room behind them, and let everybody out again (%s)', (id) => {
    const level = loadBuiltInLevel(id)
    const geom = getGeometry(level)
    expect(geom.portals.length).toBeGreaterThan(0)
    for (const [i, p] of geom.portals.entries()) {
      expect([0, width]).toContain(p.x)
      const away = p.x ? -1 : 1
      const wall = p.x + away * half
      // Standing against the wall, or jumping there, always goes through.
      for (const above of [0, 20, 40, 60]) {
        const body = createBody(wall, p.y - above)
        expect(moveBody(body, emptyInput(), geom, geom.solids, 0)).toBe('portal')
        expect(body.portal).toBe(p.to)
      }
      // Out of it, a few steps away and back in, however weak.
      for (const health of [100, 1]) {
        const body = createBody(wall, p.y, health)
        body.portal = i
        const go = (way, steps, until = () => false) => {
          for (let n = 0; n < steps && !until(); n++) if (moveBody(body, press(way > 0 ? 'right' : 'left'), geom, geom.solids, 0) === 'portal') return true
          return false
        }
        expect(go(away, 90, () => Math.abs(body.x - p.x) > CONFIG.portal.reach + 4)).toBe(false)
        expect(Math.abs(body.x - p.x)).toBeGreaterThan(CONFIG.portal.reach)
        expect(go(-away, 90)).toBe(true)
      }
    }
  })
})

describe('looks', () => {
  it('has pictures of walking for every state of health', () => {
    for (let health = 1; health <= 100; health++) {
      for (let legWounds = 0; legWounds <= 8; legWounds += 0.5) {
        const level = limpLevel({ health, legWounds })
        expect(Number.isInteger(level) && level >= 0 && level <= LIMP_LEVELS).toBe(true)
        if (legWounds > 0) expect(level).toBeGreaterThan(0)
      }
    }
  })

  it('knows every theme', () => expect(Object.keys(LOOKS).sort()).toEqual([...THEMES].sort()))
})

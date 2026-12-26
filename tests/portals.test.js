import { describe, expect, it } from 'vitest'
import { limpLevel, LIMP_LEVELS } from '../src/game/characterArt.js'
import { LOOKS } from '../src/game/themes.js'
import { THEMES } from '../src/level/schema.js'
import { FLOOR, makeState, press, run } from './helpers.js'

const UP = FLOOR - 400
const PORTALS = [
  { type: 'platform', x: 1000, y: UP, w: 300, h: 20 },
  { type: 'portal', x: 24, y: FLOOR, pair: 1 },
  { type: 'portal', x: 1286, y: UP, pair: 1 },
]

describe('portals', () => {
  it('take whoever walks in to the other one, once, until they step out', () => {
    const s = makeState([100, 1800], PORTALS)
    const [p] = s.players
    const events = run(s, 40, { a: press('left') }, () => expect(p.grounded).toBe(true))
    expect(events.filter((e) => e.type === 'portal')).toEqual([{ type: 'portal', playerId: 'a', portal: 1, x: 1286, y: UP }])
    run(s, 300)
    expect(p.y).toBe(UP) // standing still in it does nothing
    run(s, 20, { a: press('left') })
    expect(p.y).toBe(UP)
    run(s, 40, { a: press('right') })
    expect(p).toMatchObject({ y: FLOOR })
    expect(p.x).toBeLessThan(100)
  })

  it('catch whoever falls or crawls in', () => {
    const s = makeState([24, 1800], PORTALS)
    Object.assign(s.players[0], { y: FLOOR - 120, grounded: false })
    run(s, 40)
    expect(s.players[0]).toMatchObject({ y: UP, grounded: true })
    const t = makeState([60, 1800], PORTALS)
    run(t, 60, { a: press('left', 'down') })
    expect(t.players[0]).toMatchObject({ y: UP, prone: true })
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

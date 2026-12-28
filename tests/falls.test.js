import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { findRoute, floorAt, getNavGraph } from '../src/level/navgraph.js'
import { createHostRoom, joinHostRoom } from '../src/net/room.js'
import { cleanEvents } from '../src/net/wire.js'
import { fallDamage } from '../src/sim/movement.js'
import { FLOOR, makeLevel, makeState, press, run } from './helpers.js'

const { safe, deadly } = CONFIG.fall
const drop = (height, { on = true, xs = [500, 1800], blocks = [] } = {}) => {
  const s = makeState(xs, blocks, { fallDamage: on })
  Object.assign(s.players[0], { y: FLOOR - height, highest: FLOOR - height, grounded: false })
  return s
}

describe('fall damage', () => {
  it('grows from nothing to deadly', () => {
    expect(fallDamage(safe)).toBe(0)
    expect(fallDamage((safe + deadly) / 2)).toBe(50)
    expect(fallDamage(deadly)).toBe(100)
    expect(fallDamage(2000)).toBe(100)
  })

  it('hurts only when it is on, and only once', () => {
    const height = (safe + deadly) / 2
    for (const on of [true, false]) {
      const s = drop(height, { on })
      const hits = run(s, 200).filter((e) => e.type === 'hit')
      expect(s.players[0].health).toBe(on ? 50 : 100)
      expect(hits).toHaveLength(on ? 1 : 0)
      if (on) expect(cleanEvents(hits, s)).toHaveLength(1) // and gets through to other players
    }
  })

  it('leaves jumping, and jumping down one floor, harmless', () => {
    const s = makeState([500, 1800], [{ type: 'platform', x: 400, y: FLOOR - 180, w: 200, h: 20 }], { fallDamage: true })
    s.players[0].y = FLOOR - 180
    run(s, 5, { a: press('right') })
    run(s, 120, { a: press('right', 'jump') })
    run(s, 60)
    expect(s.players[0]).toMatchObject({ y: FLOOR, health: 100 })
  })

  it('counts from where the fall was last broken', () => {
    const s = drop(500, { blocks: [{ type: 'platform', x: 400, y: FLOOR - 250, w: 130, h: 20 }] })
    run(s, 60)
    expect(s.players[0].y).toBe(FLOOR - 250)
    run(s, 120, { a: press('right') })
    expect(s.players[0]).toMatchObject({ y: FLOOR, health: 100 })
  })

  it('knocks out whoever falls too far, credited to nobody', () => {
    const s = drop(deadly + 10)
    const events = run(s, 200)
    expect(events.find((e) => e.type === 'eliminated')).toMatchObject({ playerId: 'a', by: null, cause: 'fall' })
    expect(s).toMatchObject({ phase: 'over', winnerId: 'b' })
    expect(s.players[1].kills).toBe(0)
  })

  it('still leaves a winner when the last two fall together', () => {
    const s = drop(deadly + 10)
    Object.assign(s.players[1], { y: FLOOR - deadly - 10, highest: FLOOR - deadly - 10, grounded: false })
    run(s, 200)
    expect(s.phase).toBe('over')
    expect(s.players.filter((p) => p.alive).map((p) => p.id)).toEqual([s.winnerId])
  })

  it('makes bots take the stairs', () => {
    const graph = getNavGraph(makeLevel([
      { type: 'platform', x: 400, y: FLOOR - 450, w: 300, h: 20 },
      { type: 'stairs', x: 700, y: FLOOR - 450, w: 600, h: 450, direction: 'left' },
    ]))
    const [from, to] = [floorAt(graph, 420, FLOOR - 450).id, floorAt(graph, 380, FLOOR).id]
    const highest = (health) => Math.max(...findRoute(graph, from, 420, to, 380, [], 100, health).links.map((l) => l.height ?? 0))
    expect(highest(Infinity)).toBeGreaterThan(safe)
    expect(highest(100)).toBeLessThanOrEqual(safe)
  })

  it('is announced to everybody in the room', () => {
    const host = createHostRoom({ version: '1', name: 'Ann', level: makeLevel(), rules: { fallDamage: true }, onChange: () => {} })
    const [a, b] = [{}, {}]
    for (const [link, other] of [[a, b], [b, a]]) Object.assign(link, { send: (text) => other.onText?.(text), sendFast() {}, close() {} })
    host.connect(a)
    const heard = []
    joinHostRoom(b, { version: '1', name: 'Ben', onRoom: (_, __, rules) => heard.push(rules), onStart() {}, onEnd() {} })
    host.setRules({ fallDamage: false, hazards: 1, respawn: true, minutes: 4 })
    host.setRules({ respawn: true, minutes: 11 })
    expect(heard).toEqual([
      { fallDamage: true, hazards: false, respawn: false, minutes: 0 },
      { fallDamage: false, hazards: false, respawn: true, minutes: 4 },
      { fallDamage: false, hazards: false, respawn: true, minutes: 0 },
    ])
    expect(host.start({ bots: 0, difficulty: 'easy', seed: 1 }).transport.state.fallDamage).toBe(false)
  })
})

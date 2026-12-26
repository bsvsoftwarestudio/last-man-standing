import { describe, expect, it } from 'vitest'
import { botInput, createBot } from '../src/bots/bot.js'
import { CONFIG } from '../src/config.js'
import { cleanEvents } from '../src/net/wire.js'
import { hazardNow, hazardReach } from '../src/sim/hazards.js'
import { step } from '../src/sim/index.js'
import { FLOOR, makeState, press, run } from './helpers.js'

const { warn, jet, drop } = CONFIG.hazards
const vent = { type: 'hazard', x: 500, y: FLOOR - 90, w: 60, h: 90, kind: 'jet', every: 480, offset: 0 }
const rock = { ...vent, y: FLOOR - 200, h: 200, kind: 'drop' }
const make = (hazard, xs = [530, 1800], hazards = true) => makeState(xs, [hazard], { hazards })

describe.each([['jet', vent, jet.damage], ['drop', rock, drop.damage]])('a %s', (_, hazard, amount) => {
  it('warns first, then strikes once per round of it', () => {
    let warned = 0
    for (let t = 0; t < hazard.every; t++) {
      const { phase } = hazardNow(hazard, t)
      if (phase === 'warn') warned++
      if (phase === 'on') expect(warned).toBe(warn)
      expect(!!hazardReach(hazard, t)).toBe(phase === 'on')
    }
  })

  it('hurts whoever stands there, once each time', () => {
    const s = make(hazard)
    const events = run(s, 960).filter((e) => e.type === 'hit')
    expect(events).toHaveLength(2)
    expect(cleanEvents(events, s)).toHaveLength(2)
    expect(s.players.map((p) => p.health)).toEqual([100 - 2 * amount, 100])
  })

  it('does nothing in rounds without hazards', () => {
    const s = make(hazard, [530, 1800], false)
    run(s, 960)
    expect(s.players[0].health).toBe(100)
  })

  it('can knock somebody out, credited to nobody', () => {
    const s = make(hazard)
    s.players[0].health = 5
    expect(run(s, 480).find((e) => e.type === 'eliminated')).toMatchObject({ playerId: 'a', by: null, cause: 'hazard' })
    expect(s.winnerId).toBe('b')
  })

  it('is avoided by a bot that has seen it coming', () => {
    const s = make(hazard)
    const bot = createBot('a', 'hard', 1)
    s.players.forEach((p) => { p.ammo = 0 })
    bot.wanderUntil = Infinity
    let inTheWay = 0
    for (let t = 0; t < 480; t++) {
      if (hazardNow(hazard, s.tick).phase === 'idle') bot.heeded = {}
      else bot.heeded = { 0: 1 }
      step(s, { a: botInput(bot, s) })
      const { phase } = hazardNow(hazard, s.tick)
      if (phase === 'on' && Math.abs(s.players[0].x - 530) < 40) inTheWay++
    }
    expect(inTheWay).toBe(0)
    expect(s.players[0].health).toBe(100)
  })
})

it('a jet can be crossed as soon as it is over', () => {
  const s = make(vent, [440, 1800])
  while (hazardNow(vent, s.tick + 1).phase !== 'idle' || s.tick < 400) run(s, 1)
  run(s, 60, { a: press('right') })
  expect(s.players[0]).toMatchObject({ health: 100 })
  expect(s.players[0].x).toBeGreaterThan(570)
})

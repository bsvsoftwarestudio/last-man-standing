import { describe, expect, it } from 'vitest'
import { botInput, createBot } from '../src/bots/bot.js'
import { CONFIG } from '../src/config.js'
import { loadBuiltInLevel } from '../src/level/levels/index.js'
import { findRoute, getNavGraph, reachableFrom } from '../src/level/navgraph.js'
import { getGeometry } from '../src/sim/collision.js'
import { createState, step } from '../src/sim/index.js'
import { ITEM_KINDS } from '../src/sim/items.js'
import { testRounds } from './rounds.js'

// Everything a built-in arena must satisfy. One test file per arena, so they run in parallel.
export function testArena(id) {
  const level = loadBuiltInLevel(id)
  const graph = getNavGraph(level)
  const floors = graph.nodes.filter((n) => n.block === 'platform')

  it('is the arena asked for, with room for every item', () => {
    expect(level.id).toBe(id)
    expect(level.theme).toBe(id)
    expect(getGeometry(level).itemPoints.length).toBeGreaterThanOrEqual(ITEM_KINDS.reduce((n, kind) => n + CONFIG.items[kind].max, 0))
  })

  it('never walls off the badly hurt, so every round can be finished', () => {
    for (const reverse of [false, true]) {
      const reached = reachableFrom(graph, floors[0].id, reverse, CONFIG.health.crippled)
      expect(floors.filter((n) => !reached.has(n.id))).toEqual([])
    }
  })

  // Walks a character to every floor in turn, in the real simulation.
  describe.each([['badly hurt', 20], ['healthy', 100]])('a %s player', (_, health) => {
    it('really gets to every floor', () => {
      const state = createState({ level, players: [{ id: 'a' }, { id: 'b' }], seed: 3, countdown: 0 })
      const me = state.players[0]
      me.health = health
      me.ammo = state.players[1].ammo = 0
      state.pickups = []
      for (const kind of Object.keys(state.itemTimers)) state.itemTimers[kind] = Infinity
      const bot = createBot('a', 'easy', 5)
      const missed = []
      for (const floor of floors) {
        const x = (floor.x0 + floor.x1) / 2
        bot.goal = { kind: 'wander', nodeId: floor.id, x }
        bot.route = []
        bot.wanderUntil = Infinity // go where the test says, not hunting
        const deadline = state.tick + 60 * 90
        let there = false
        while (!there && state.tick < deadline) {
          const input = botInput(bot, state)
          if (!bot.route.length && !bot.leaving && me.grounded && bot.nodeId >= 0 && bot.nodeId !== floor.id) {
            bot.goal = { kind: 'wander', nodeId: floor.id, x }
            bot.route = findRoute(graph, bot.nodeId, me.x, floor.id, x, [], health)?.links ?? []
          }
          if (bot.wanderUntil !== Infinity) Object.assign(bot, { wanderUntil: Infinity, route: [] }) // gave up on something: try again
          step(state, { a: input })
          there = me.grounded && bot.nodeId === floor.id && Math.abs(me.y - floor.y) < 1
        }
        if (!there) missed.push(floor)
      }
      expect(missed).toEqual([])
    })
  })
}

// The Foundry's rounds have files of their own, with more of them.
export function testNewArena(id) {
  testArena(id)
  for (const difficulty of ['easy', 'normal', 'hard']) testRounds(difficulty, id, [2, 5, 10])
}

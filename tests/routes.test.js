import { describe, expect, it } from 'vitest'
import { botInput, createBot } from '../src/bots/bot.js'
import { loadBuiltInLevel } from '../src/level/levels/index.js'
import { findRoute, getNavGraph } from '../src/level/navgraph.js'
import { createState, step } from '../src/sim/index.js'

const level = loadBuiltInLevel()
const graph = getNavGraph(level)
const floors = graph.nodes.filter((n) => n.block === 'platform')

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
    bot.wanderUntil = Infinity // go where the test says, not hunting
    const missed = []
    for (const floor of floors) {
      const x = (floor.x0 + floor.x1) / 2
      bot.goal = { kind: 'wander', nodeId: floor.id, x }
      bot.route = []
      const deadline = state.tick + 60 * 60
      let there = false
      while (!there && state.tick < deadline) {
        const input = botInput(bot, state)
        if (!bot.route.length && !bot.leaving && me.grounded && bot.nodeId >= 0 && bot.nodeId !== floor.id) {
          bot.goal = { kind: 'wander', nodeId: floor.id, x }
          bot.route = findRoute(graph, bot.nodeId, me.x, floor.id, x, [], health)?.links ?? []
        }
        step(state, { a: input })
        there = me.grounded && bot.nodeId === floor.id && Math.abs(me.y - floor.y) < 1
      }
      if (!there) missed.push(floor)
    }
    expect(missed).toEqual([])
  })
})

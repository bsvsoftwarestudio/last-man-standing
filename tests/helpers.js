import { CONFIG } from '../src/config.js'
import { createState, step } from '../src/sim/index.js'
import { emptyInput } from '../src/sim/input.js'

export const FLOOR = 1000

// A flat arena with whatever extra blocks a test needs.
export function makeLevel(blocks = [], { spawns = 10 } = {}) {
  return {
    formatVersion: 1,
    id: 'test',
    name: 'Test',
    author: 'Tests',
    blocks: [
      { type: 'platform', x: 0, y: FLOOR, w: CONFIG.world.width, h: 80 },
      { type: 'ammo', x: 1900, y: FLOOR },
      ...Array.from({ length: spawns }, (_, i) => ({ type: 'spawn', x: 100 + i * 150, y: FLOOR })),
      ...blocks,
    ],
  }
}

export const AMMO = 20

// Players a, b, c... standing at the given x positions, with no countdown. Each has a pistol with 20 bullets in hand.
export function makeState(xs, blocks, options = {}) {
  const players = xs.map((_, i) => ({ id: 'abcdefghij'[i], name: `P${i}`, color: '#fff' }))
  const state = createState({ level: makeLevel(blocks), players, seed: 1, countdown: 0, ...options })
  state.pickups = [] // tests put items where they need them
  state.players.forEach((p, i) => { p.x = xs[i]; p.y = FLOOR; p.facing = 1; p.ammo = AMMO; p.gun = 'gun' })
  return state
}

export const press = (...keys) => ({ ...emptyInput(), ...Object.fromEntries(keys.map((k) => [k, true])) })

// Runs steps with the same inputs held down; returns all the events.
export function run(state, steps, inputs = {}, each = () => {}) {
  const events = []
  for (let i = 0; i < steps; i++) {
    events.push(...step(state, inputs))
    each(state)
  }
  return events
}

export const typesOf = (events) => events.map((e) => e.type)

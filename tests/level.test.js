import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import foundry from '../src/level/levels/foundry.json'
import { findRoute, floorAt, getNavGraph } from '../src/level/navgraph.js'
import { parseLevel, validateLevel } from '../src/level/validate.js'
import { FLOOR, makeLevel } from './helpers.js'

const messages = (level) => validateLevel(level).errors.map((e) => e.message).join('\n')
const withBlock = (block) => makeLevel([block])

describe('valid levels', () => {
  it('accepts the built-in arena and a simple one', () => {
    expect(messages(foundry)).toBe('')
    expect(messages(makeLevel())).toBe('')
  })

  it('fills in optional properties', () => {
    const { level } = validateLevel(withBlock({ type: 'lift', x: 160, y: FLOOR - 200, w: 80, travel: 200 }))
    expect(level.blocks.at(-1)).toMatchObject({ speed: 1.5, pause: 90, direction: 'up' })
  })

  it.each([
    ['stairs', { type: 'stairs', x: 400, y: 700, w: 300, h: 300, direction: 'right' }],
    ['an escalator', { type: 'escalator', x: 400, y: 700, w: 300, h: 300, direction: 'right', travel: 'up' }],
    ['a lift', { type: 'lift', x: 620, y: 700, w: 80, travel: 300 }],
    ['platform steps within reach', [1480, 1780].map((x) => ({ type: 'platform', x, y: 980, w: 60, h: 20 }))],
  ])('accepts an upper floor reached by %s', (name, block) => {
    const [x, y] = name.includes('platform') ? [1540, 960] : [700, 700]
    expect(messages(makeLevel([{ type: 'platform', x, y, w: 240, h: 20 }].concat(block)))).toBe('')
  })

  it('knows only a fitter player can climb a down escalator', () => {
    const escalator = { type: 'escalator', x: 400, y: 700, w: 300, h: 300, direction: 'right', travel: 'down' }
    const { ok, level } = validateLevel(makeLevel([{ type: 'platform', x: 700, y: 700, w: 300, h: 20 }, escalator]))
    expect(ok).toBe(true)
    const graph = getNavGraph(level)
    const route = (fitness) => findRoute(graph, floorAt(graph, 100, FLOOR).id, 100, floorAt(graph, 800, 700).id, 800, [], fitness)
    expect(route(CONFIG.health.start)).not.toBeNull()
    expect(route(CONFIG.health.crippled)).toBeNull()
  })
})

describe('unreachable floors and traps', () => {
  it('accepts a floor only a healthy player can jump to', () => {
    const height = CONFIG.player.jumpHeight - 2 // high enough to walk under
    expect(messages(withBlock({ type: 'platform', x: 700, y: FLOOR - height, w: 200, h: 20 }))).toBe('')
  })

  it('rejects a floor beyond even a healthy player\'s jump', () => {
    const height = CONFIG.player.jumpHeight + 10
    const result = validateLevel(withBlock({ type: 'platform', x: 700, y: FLOOR - height, w: 200, h: 20 }))
    expect(result.ok).toBe(false)
    expect(result.errors[0].message).toMatch(/cannot be reached/)
    expect(result.errors[0].block).toBe(12)
  })

  it('rejects a pit with no way out', () => {
    const wall = (x) => ({ type: 'platform', x, y: FLOOR - 300, w: 20, h: 300 })
    const steps = [
      { type: 'stairs', x: 400, y: FLOOR - 300, w: 400, h: 300, direction: 'right' },
      { type: 'platform', x: 800, y: FLOOR - 300, w: 100, h: 20 },
    ]
    expect(messages(makeLevel([...steps, wall(900), wall(1050)]))).toMatch(/get stuck|cut off/)
  })

  it('rejects blocked stairs and lifts', () => {
    const roof = { type: 'platform', x: 300, y: 880, w: 500, h: 20 }
    expect(messages(makeLevel([roof, { type: 'stairs', x: 400, y: 700, w: 300, h: 300, direction: 'right' }]))).toMatch(/stairs .* blocked/)
    expect(messages(makeLevel([roof, { type: 'lift', x: 500, y: 700, w: 80, travel: 300 }]))).toMatch(/lift .* blocked/)
  })

  it('rejects spawns and ammo in mid-air or inside things', () => {
    expect(messages(withBlock({ type: 'spawn', x: 500, y: 600 }))).toMatch(/spawn .* on top of/)
    expect(messages(withBlock({ type: 'ammo', x: 500, y: 600 }))).toMatch(/ammo point .* on top of/)
    expect(messages(withBlock({ type: 'box', x: 80, y: FLOOR - 50, w: 50, h: 50 }))).toMatch(/spawn .* on top of/)
    expect(messages(withBlock({ type: 'door', x: 95, y: FLOOR - 160, h: 160 }))).toMatch(/inside a door/)
  })
})

describe('portals', () => {
  const ledge = { type: 'platform', x: 1000, y: FLOOR - 400, w: 300, h: 20 }
  const pair = [{ type: 'portal', x: 24, y: FLOOR, pair: 1 }, { type: 'portal', x: 1286, y: FLOOR - 400, pair: 1 }]

  it('make a floor reachable that nothing else leads to', () => {
    expect(messages(makeLevel([ledge]))).toMatch(/cannot be reached/)
    expect(messages(makeLevel([ledge, ...pair]))).toBe('')
  })

  it('must come in twos, at the end of a floor', () => {
    expect(messages(makeLevel([ledge, pair[0]]))).toMatch(/exactly one other/)
    expect(messages(makeLevel([ledge, ...pair, { ...pair[0], x: 1896 }]))).toMatch(/exactly one other/)
    expect(messages(makeLevel([ledge, pair[0], { ...pair[1], x: 1150 }]))).toMatch(/very end of a floor/)
    expect(messages(makeLevel([ledge, pair[0], { ...pair[1], y: FLOOR - 300 }]))).toMatch(/very end of a floor/)
  })
})

describe('broken or hostile data', () => {
  it.each([
    ['null', null], ['a list', []], ['text', 'level'], ['no blocks', { ...makeLevel(), blocks: undefined }],
    ['blocks of the wrong kind', { ...makeLevel(), blocks: [null, 5, 'x', []] }],
    ['an old or missing version', { ...makeLevel(), formatVersion: undefined }],
    ['an unknown level field', { ...makeLevel(), script: 'alert(1)' }],
    ['a name that is not text', { ...makeLevel(), name: { toString: 1 } }],
    ['a very long name', { ...makeLevel(), name: 'x'.repeat(500) }],
    ['a strange id', { ...makeLevel(), id: '../../etc' }],
    ['an unknown block', withBlock({ type: 'cannon', x: 1, y: 1 })],
    ['a block named after an object method', withBlock({ type: 'constructor', x: 1, y: 1 })],
    ['an unknown property', withBlock({ type: 'spawn', x: 500, y: FLOOR, onclick: 'x' })],
    ['a missing property', withBlock({ type: 'box', x: 500, y: 900, w: 50 })],
    ['a number as text', withBlock({ type: 'box', x: '500', y: 900, w: 50, h: 50 })],
    ['NaN', withBlock({ type: 'box', x: NaN, y: 900, w: 50, h: 50 })],
    ['a fraction', withBlock({ type: 'box', x: 1.5, y: 900, w: 50, h: 50 })],
    ['a negative size', withBlock({ type: 'box', x: 500, y: 900, w: -50, h: 50 })],
    ['platforms of a lift too close together', withBlock({ type: 'lift', x: 500, y: 700, w: 80, travel: 300, cars: 6 })],
    ['a lift with several platforms going down', withBlock({ type: 'lift', x: 500, y: 700, w: 80, travel: 300, cars: 2, direction: 'down' })],
    ['a hazard in mid-air', withBlock({ type: 'hazard', x: 500, y: 700, w: 60, h: 90, kind: 'jet' })],
    ['an unknown kind of hazard', withBlock({ type: 'hazard', x: 500, y: 910, w: 60, h: 90, kind: 'laser' })],
    ['a zero lift speed', withBlock({ type: 'lift', x: 500, y: 700, w: 80, travel: 300, speed: 0 })],
    ['a bad direction', withBlock({ type: 'stairs', x: 500, y: 700, w: 300, h: 300, direction: 'up' })],
    ['a block outside the arena', withBlock({ type: 'platform', x: 1900, y: 500, w: 100, h: 20 })],
    ['stairs that are too steep', withBlock({ type: 'stairs', x: 500, y: 700, w: 100, h: 300, direction: 'left' })],
    ['an unknown theme', { ...makeLevel(), theme: 'constructor' }],
    ['too few spawns', makeLevel([], { spawns: 9 })],
    ['too many blocks', makeLevel(Array(300).fill({ type: 'spawn', x: 500, y: FLOOR }))],
    ['too many stairs', makeLevel(Array(40).fill({ type: 'stairs', x: 500, y: 700, w: 300, h: 300, direction: 'left' }))],
  ])('rejects %s with a message', (_, level) => {
    const result = validateLevel(level)
    expect(result.ok).toBe(false)
    expect(result.level).toBeNull()
    expect(result.errors.length).toBeGreaterThan(0)
    for (const e of result.errors) expect(e.message.length).toBeGreaterThan(10)
  })

  it('handles level files', () => {
    expect(parseLevel(JSON.stringify(foundry)).ok).toBe(true)
    expect(parseLevel('{oops').errors[0].message).toMatch(/not JSON/)
    expect(parseLevel(' '.repeat(CONFIG.level.maxBytes + 1)).errors[0].message).toMatch(/too large/)
    expect(parseLevel(undefined).ok).toBe(false)
    const hostile = JSON.stringify(makeLevel()).replace('{', '{"__proto__":{"x":1},')
    expect(parseLevel(hostile).ok).toBe(false)
  })
})

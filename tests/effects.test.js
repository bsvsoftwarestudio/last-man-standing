import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEffects } from '../src/game/effects.js'
import { getGeometry } from '../src/sim/collision.js'
import { DEFAULT_SETTINGS } from '../src/ui/store.js'

const FLOOR = 1030
const geom = getGeometry({ blocks: [{ type: 'platform', x: 0, y: FLOOR, w: 1920, h: 50 }] })

// Just enough of a Phaser scene to see which images are there.
function pretendScene() {
  const images = new Set()
  const image = (x, y, key) => {
    const it = { x, y, key, width: 24, height: 24, destroy: () => images.delete(it), setPosition: (nx, ny) => Object.assign(it, { x: nx, y: ny }) }
    const chained = new Proxy(it, { get: (o, name) => (name in o ? (typeof o[name] === 'function' ? (...a) => { o[name](...a); return chained } : o[name]) : typeof name === 'string' && name.startsWith('set') ? () => chained : undefined) })
    images.add(it)
    return chained
  }
  const emitter = { setDepth: () => emitter, explode() {}, setParticleTint() {} }
  return {
    count: (start) => [...images].filter((i) => i.key.startsWith(start)).length,
    scene: {
      add: { image, sprite: image, particles: () => emitter },
      textures: { getFrame: () => ({ width: 18 }) },
      tweens: { add() {} },
      time: { delayedCall: (_, run) => run() },
    },
  }
}

const run = (effects, ms) => { for (let t = 0; t < ms; t += 16) effects.update(16) }

describe('blood', () => {
  beforeEach(() => vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) }))
  afterEach(() => vi.unstubAllGlobals())

  const hit = (blood) => {
    const { scene, count } = pretendScene()
    const effects = createEffects(scene, geom, { blood, depth: {} })
    effects.hit(500, FLOOR - 30, 6, 1)
    effects.out({ x: 600, y: FLOOR, facing: 1, prone: false, texture: 'player', color: 0 })
    return { effects, count }
  }

  it('is some at first, and can be switched off', () => {
    expect(DEFAULT_SETTINGS.blood).toBe('some')
    const { effects, count } = hit('none')
    run(effects, 1000)
    expect(count('drop') + count('stain')).toBe(0)
  })

  it.each(['some', 'lots'])('sprays, stays on the ground for a while, then disappears (%s)', (blood) => {
    const { effects, count } = hit(blood)
    expect(count('drop')).toBeGreaterThan(10)
    run(effects, 3000)
    expect(count('drop')).toBe(0)
    expect(count('stain')).toBeGreaterThan(5)
    run(effects, 13000)
    expect(count('stain')).toBe(0)
  })

  it('never leaves more than a set number of stains', () => {
    const { effects, count } = hit('lots')
    for (let i = 0; i < 40; i++) effects.hit(100 + i * 40, FLOOR - 30, 40, 1)
    run(effects, 3000)
    expect(count('stain')).toBe(240)
  })
})

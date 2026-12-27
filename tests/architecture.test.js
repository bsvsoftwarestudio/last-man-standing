import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadBuiltInLevel } from '../src/level/levels/index.js'
import { Host } from '../src/net/host.js'
import { packInput, unpackInput } from '../src/sim/input.js'
import { createState, step } from '../src/sim/index.js'
import { randomInt } from '../src/sim/rng.js'

const players = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#fff' }))

function randomInputs(source) {
  return Object.fromEntries(players.map((p) => [p.id, unpackInput(randomInt(source, 256))]))
}

describe('determinism', () => {
  it('gives identical results for the same seed and inputs, even after saving and loading', () => {
    const make = () => createState({ level: loadBuiltInLevel(), players, seed: 42, countdown: 0 })
    let a = make()
    const b = make()
    const source = { rng: 7 }
    let inputs = {}
    for (let i = 0; i < 1500; i++) {
      if (i % 12 === 0) inputs = randomInputs(source)
      if (i % 250 === 0) a = JSON.parse(JSON.stringify(a))
      expect(step(a, inputs)).toEqual(step(b, inputs))
    }
    expect(a).toEqual(b)
  })

  it('includes the bots, whose memory is plain data too', () => {
    const make = () => new Host({ level: loadBuiltInLevel(), players: players.map((p) => ({ ...p, bot: 'hard' })), seed: 9, countdown: 0 })
    const a = make()
    const b = make()
    for (let i = 0; i < 900; i++) {
      if (i % 200 === 0) a.bots = JSON.parse(JSON.stringify(a.bots))
      a.step()
      b.step()
    }
    expect(a.state).toEqual(b.state)
  })

  it('packs an input into one byte', () => {
    for (let bits = 0; bits < 256; bits++) expect(packInput(unpackInput(bits))).toBe(bits)
  })
})

describe('boundaries', () => {
  const src = resolve(import.meta.dirname, '../src')
  const pure = ['sim', 'level', 'bots', 'net', 'score']
  const files = pure.flatMap((dir) => readdirSync(join(src, dir), { recursive: true })
    .filter((f) => f.endsWith('.js')).map((f) => join(src, dir, f)))

  it.each(files.map((f) => [f.slice(src.length + 1), f]))('%s uses no Phaser, React or browser code', (_, file) => {
    const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    for (const [, path] of code.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      expect(path.startsWith('.'), `imports ${path}`).toBe(true)
      const target = resolve(dirname(file), path).slice(src.length + 1).split(/[\\/]/)[0]
      expect([...pure, 'config.js']).toContain(target)
    }
    expect(code).not.toMatch(/\b(window|document|navigator|localStorage|performance|requestAnimationFrame)\b/)
    // These may differ between computers or runs.
    expect(code).not.toMatch(/Math\.(random|sin|cos|tan|atan2?|pow|exp|log|hypot)\b|Date\b|setTimeout/)
  })
})

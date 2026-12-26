import { expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { loadBuiltInLevel } from '../src/level/levels/index.js'
import { Host } from '../src/net/host.js'
import { bodyHeight, bodyOverlaps, getGeometry } from '../src/sim/collision.js'

// Plays whole rounds between bots. One test file per difficulty, so they run in parallel.
export function testRounds(difficulty, id = 'foundry', sizes = [2, 2, 2, 5, 5, 10, 10, 10, 10]) {
  const level = loadBuiltInLevel(id)
  const { solids } = getGeometry(level)
  it.each(sizes.map((n, i) => [n, i + 1]))(`${difficulty}: %i bots, seed %i, finish within five minutes, with fall damage and hazards in every other round`, (n, seed) => {
    const players = Array.from({ length: n }, (_, i) => ({ id: `b${i}`, name: `B${i}`, bot: difficulty }))
    const host = new Host({ level, players, seed, fallDamage: seed % 2 === 0, hazards: seed % 2 === 0 })
    let bad = null
    while (host.state.phase === 'playing' && host.state.tick < 60 * 300) {
      host.step()
      for (const p of host.state.players) {
        const { width, height } = CONFIG.world
        if (!(p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height) || solids.some((s) => bodyOverlaps(s, p.x, p.y, bodyHeight(p)))) bad ??= { ...p }
      }
    }
    expect(bad, 'nobody leaves the arena or ends up inside something').toBeNull()
    expect(host.state.phase).toBe('over')
    expect(host.state.players.filter((p) => p.alive)).toHaveLength(1)
  })
}

import { expect, it } from 'vitest'
import { loadBuiltInLevel } from '../src/level/levels/index.js'
import { testNewArena } from './arena.js'

testNewArena('retro')

it('has short lifts, escalators and portals, and no stairs', () => {
  const { blocks } = loadBuiltInLevel('retro')
  const count = (type) => blocks.filter((b) => b.type === type).length
  expect(count('stairs')).toBe(0)
  expect(count('escalator')).toBeGreaterThanOrEqual(8)
  expect(count('portal')).toBe(8)
  expect(count('lift')).toBeGreaterThanOrEqual(12)
  for (const lift of blocks.filter((b) => b.type === 'lift')) expect(lift.travel).toBeLessThanOrEqual(180)
})

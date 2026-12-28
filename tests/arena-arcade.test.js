import { expect, it } from 'vitest'
import { loadBuiltInLevel } from '../src/level/levels/index.js'
import { testNewArena } from './arena.js'

testNewArena('arcade')

it('has many short lifts, escalators and portals, and no stairs', () => {
  const { blocks } = loadBuiltInLevel('arcade')
  const count = (type) => blocks.filter((b) => b.type === type).length
  expect(count('stairs')).toBe(0)
  expect(count('escalator')).toBeGreaterThanOrEqual(12)
  expect(count('portal')).toBe(14)
  expect(count('lift')).toBeGreaterThanOrEqual(18)
  for (const lift of blocks.filter((b) => b.type === 'lift')) expect(lift.travel).toBeLessThanOrEqual(150)
})

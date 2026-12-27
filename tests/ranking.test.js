import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BUILT_IN } from '../src/level/levels/index.js'
import { createOutbox } from '../src/score/outbox.js'
import { MOST_POINTS, roundPoints } from '../src/score/points.js'

const PER_ROUND = 20_000

describe('points for a round', () => {
  const others = (count, bot) => Array.from({ length: count }, (_, i) => ({ id: `o${i}`, ...(bot && { bot }) }))
  const play = (against, changes = {}) => roundPoints({
    players: [{ id: 'me' }, ...against], you: 'me', beaten: against.map((p) => p.id), kills: 3, shots: 20, hits: 8, ...changes,
  })

  it('depend on who was outlasted', () => {
    expect(['easy', 'normal', 'hard', undefined].map((bot) => play(others(5, bot)))).toEqual([16, 47, 78, 156])
    expect(play(others(5, 'normal'), { beaten: ['o0', 'o1'] })).toBe(25)
    expect(play([...others(1), { id: 'b', bot: 'easy' }], { kills: 0, hits: 0 })).toBe(22)
    expect(play(others(5), { beaten: [], kills: 0 })).toBe(0)
  })

  it('do not take one lucky shot for perfect accuracy', () => {
    expect(play(others(1), { kills: 0, shots: 1, hits: 1 })).toBe(22)
    expect(play(others(1), { kills: 0, shots: 5, hits: 5 })).toBe(30)
    expect(play(others(1), { kills: 0, shots: 0, hits: 0 })).toBe(20)
  })

  it('have a most, which the database knows too, and are nothing when alone', () => {
    expect(play(others(9), { kills: 99, shots: 10, hits: 30 })).toBe(MOST_POINTS)
    expect(readFileSync('firestore.rules', 'utf8')).toContain(`was.points + ${MOST_POINTS} * n`)
    expect(play([])).toBe(0)
  })
})

describe('rounds waiting to be sent', () => {
  const round = { points: 10, wins: 1, kills: 2, shots: 9, hits: 3 }
  // A pretend server with the same limits as firestore.rules.
  function setUp() {
    const world = { time: 1_000_000_000, saved: null, entry: null, lose: '', ids: 0 }
    const server = {
      mine: async () => {
        if (world.lose === 'all') throw new Error('offline')
        return world.entry && { ...world.entry }
      },
      add: async ({ id, rounds, points }) => {
        if (world.lose === 'message') throw new Error('offline')
        const { entry } = world
        if (rounds > 50 || (entry && world.time < entry.time + rounds * PER_ROUND)) throw Object.assign(new Error('refused'), { refused: true })
        world.entry = { time: world.time, last: id, rounds: (entry?.rounds ?? 0) + rounds, points: (entry?.points ?? 0) + points }
        if (world.lose === 'reply') throw new Error('offline')
      },
    }
    // Saved as text, as the browser does.
    const make = () => createOutbox({ load: () => JSON.parse(world.saved), save: (v) => { world.saved = JSON.stringify(v) }, now: () => world.time + (world.wrong ?? 0), newId: () => `id${world.ids++}` })
    return { world, server, make, box: make() }
  }

  it('are sent together, also those from before there was a handle', async () => {
    const { world, server, box } = setUp()
    for (let i = 0; i < 7; i++) box.add(round)
    expect(await box.send(server)).toBe(true)
    expect(world.entry).toMatchObject({ rounds: 7, points: 70 })
    expect(box.waiting).toBe(0)
  })

  it('wait while offline, and outlive the page', async () => {
    const { world, server, box, make } = setUp()
    world.lose = 'all'
    box.add(round)
    await expect(box.send(server)).rejects.toThrow()
    world.lose = 'message'
    await expect(box.send(server)).rejects.toThrow()
    world.lose = ''
    expect(await make().send(server)).toBe(true)
    expect(world.entry.rounds).toBe(1)
  })

  it('are not counted twice when only the reply was lost', async () => {
    const { world, server, box } = setUp()
    box.add(round)
    box.add(round)
    world.lose = 'reply'
    await expect(box.send(server)).rejects.toThrow()
    box.add(round)
    world.lose = ''
    world.time += PER_ROUND * 2
    expect(await box.send(server)).toBe(true)
    expect(world.entry.rounds).toBe(3)
  })

  it('go in parts when there are many, no faster than allowed', async () => {
    const { world, server, box } = setUp()
    for (let i = 0; i < 120; i++) box.add(round)
    expect(await box.send(server)).toBe(false)
    expect(world.entry.rounds).toBe(50)
    expect(await box.send(server)).toBe(false)
    expect(world.entry.rounds).toBe(50)
    world.time += PER_ROUND * 11
    await box.send(server)
    expect(world.entry.rounds).toBe(60)
    world.time += PER_ROUND * 1000
    await box.send(server)
    world.time += PER_ROUND * 1000
    expect(await box.send(server)).toBe(true)
    expect(world.entry.rounds).toBe(120)
  })

  it.each([['slow', -9e6], ['fast', 9e6]])('get through when this device has a %s clock', async (_, wrong) => {
    const { world, server, box } = setUp()
    world.wrong = wrong
    for (let i = 0; i < 4; i++) {
      box.add(round)
      await box.send(server).catch(() => {})
      world.time += PER_ROUND * 3
    }
    await box.send(server)
    expect(world.entry).toMatchObject({ rounds: 4, points: 40 })
  })

  it('played during sending are kept, and asking twice sends once', async () => {
    const { world, server, box } = setUp()
    box.add(round)
    const both = [box.send(server), box.send(server)]
    box.add(round)
    await Promise.all(both)
    expect(world.entry.rounds + box.waiting).toBe(2)
  })

  it('survive nonsense in the storage, and have a limit', () => {
    const { world, box } = setUp()
    world.saved = JSON.stringify({ waiting: [round, null, { points: -5 }, 7], pending: { id: 3 }, sentAt: 'x' })
    expect(box.waiting).toBe(1)
    for (let i = 0; i < 600; i++) box.add(round)
    expect(box.waiting).toBe(500)
  })
})

it('has a picture of every arena for the picker (npm run thumbnails)', () => {
  for (const { id } of BUILT_IN) expect(existsSync(`public/arenas/${id}.webp`), id).toBe(true)
})

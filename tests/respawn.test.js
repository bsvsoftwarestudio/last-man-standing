import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { loadBuiltInLevel } from '../src/level/levels/index.js'
import { Host } from '../src/net/host.js'
import { asRounds, hasWon, MOST_POINTS, roundPoints } from '../src/score/points.js'
import { bodyHeight, bodyOverlaps, getGeometry } from '../src/sim/collision.js'
import { damage } from '../src/sim/combat.js'
import { createState, removePlayer, step } from '../src/sim/index.js'
import { countKnockout, endRound, newTally, secondsLeft } from '../src/sim/respawn.js'
import { makeState, press, run } from './helpers.js'

const { wait, shield } = CONFIG.respawn
const start = (xs = [300, 340, 1500]) => makeState(xs, [], { respawn: true })
const knockOut = (s, victim, by, events = []) => {
  damage(s, s.players[victim], by, 999, { part: 'body', x: 0, y: 0 }, events)
  return events
}

describe('respawning', () => {
  it('brings somebody back as new, far from the others, and goes on', () => {
    const s = start()
    const [a, b, c] = s.players
    Object.assign(b, { grenades: 2, legWounds: 3 })
    knockOut(s, 1, 'a')
    expect(b).toMatchObject({ alive: false, deaths: 1, place: 0 })
    expect(a).toMatchObject({ kills: 1, credit: 1 })
    expect(run(s, wait - 1).some((e) => e.type === 'respawn')).toBe(false)
    const events = run(s, 1)
    expect(events.filter((e) => e.type === 'respawn')).toMatchObject([{ playerId: 'b' }])
    expect(b).toMatchObject({ alive: true, health: 100, legWounds: 0, grenades: 0, ammo: 0, gun: 'knife', deaths: 1 })
    for (const other of [a, c]) expect(Math.abs(other.x - b.x)).toBeGreaterThan(250)
    expect(s.phase).toBe('playing')
  })

  it('protects them until the time is up or they shoot', () => {
    const s = start()
    const [, b] = s.players
    knockOut(s, 1, 'a')
    run(s, wait)
    expect(knockOut(s, 1, 'a')).toEqual([])
    expect(b.health).toBe(100)
    run(s, shield)
    knockOut(s, 1, 'a')
    expect(b.alive).toBe(false)
    run(s, wait)
    run(s, 1, { b: press('shoot') })
    knockOut(s, 1, 'a')
    expect(b.alive).toBe(false)
  })

  it('lets bullets through somebody who has just come back', () => {
    const s = start([300, 400])
    s.players[1].safe = 1000
    const events = run(s, 60, { a: press('shoot') })
    expect(events.some((e) => e.type === 'shot')).toBe(true)
    expect(events.some((e) => e.type === 'hit')).toBe(false)
  })

  it('does not throw a grenade because the key was still held', () => {
    const s = start()
    const [, b] = s.players
    knockOut(s, 1, 'a')
    run(s, wait, { b: press('throw') })
    b.grenades = 2
    run(s, 30, { b: press('throw') })
    expect(b.grenades).toBe(2)
    run(s, 1)
    run(s, 1, { b: press('throw') })
    expect(b.grenades).toBe(1)
  })

  it('clears away what people leave behind', () => {
    const s = start()
    for (let i = 0; i < 60; i++) {
      knockOut(s, 1, 'a')
      Object.assign(s.players[1], { alive: true, health: 100, ammo: 5, grenades: 1 })
    }
    expect(s.pickups.length).toBeLessThanOrEqual(CONFIG.respawn.maxDrops)
    for (const p of s.players) p.x = 1000
    run(s, CONFIG.respawn.dropsLast + 1)
    expect(s.pickups.filter((p) => p.point < 0)).toEqual([])
  })

  it('ends when somebody ends it, with the best first', () => {
    const s = start()
    knockOut(s, 1, 'a')
    knockOut(s, 2, 'a')
    const events = []
    endRound(s, events)
    endRound(s, events)
    expect(events).toEqual([{ type: 'over', winnerId: 'a' }])
    expect(s.players.map((p) => p.place)).toEqual([1, 2, 2])
    const t = start()
    endRound(t, events)
    expect(t.winnerId).toBeNull()
  })

  it('ends when everybody else has left, also somebody waiting to come back', () => {
    const s = start()
    knockOut(s, 1, 'a')
    removePlayer(s, 'b')
    expect(run(s, wait + 10).some((e) => e.type === 'respawn')).toBe(false)
    expect(s.phase).toBe('playing')
    removePlayer(s, 'c')
    expect(s).toMatchObject({ phase: 'over', winnerId: 'a' })
  })

  it('ends when its time is up, counted from the start of the round', () => {
    const level = loadBuiltInLevel()
    const players = ['a', 'b'].map((id) => ({ id, name: id }))
    const make = (rules) => createState({ level, players, countdown: 180, ...rules })
    const s = make({ respawn: true, minutes: 1 })
    expect(secondsLeft(s)).toBe(60)
    run(s, 180)
    expect(secondsLeft(s)).toBe(60)
    s.players[0].credit = 1
    run(s, 3599)
    expect(s.phase).toBe('playing')
    expect(secondsLeft(s)).toBe(1)
    expect(step(s, {}).at(-1)).toMatchObject({ type: 'over', winnerId: 'a' })
    expect(secondsLeft(s)).toBe(0)
    // No limit, or a round without respawning
    for (const rules of [{ respawn: true }, { respawn: false, minutes: 1 }]) {
      const t = make(rules)
      run(t, 3900)
      expect(t.phase).toBe('playing')
      expect(secondsLeft(t)).toBeNull()
    }
  })

  it('is off unless asked for', () => {
    const s = makeState([300, 340])
    knockOut(s, 1, 'a')
    expect(s.phase).toBe('over')
    expect(step(s, {})).toEqual([])
  })
})

describe('points with respawning', () => {
  const others = Array.from({ length: 5 }, (_, i) => ({ id: `o${i}` }))
  // Plays through a list: 'k' knocks somebody out, 'd' is knocked out.
  const play = (story) => {
    const players = ['me', 'o0'].map((id) => ({ id, ...newTally() }))
    for (const c of story) countKnockout(players, c === 'k' ? { playerId: 'o0', by: 'me' } : { playerId: 'me', by: 'o0' })
    const { kills, credit } = players[0]
    return roundPoints({ players: [{ id: 'me' }, ...others], you: 'me', beaten: [], kills, shots: 20, hits: 8, credit })
  }

  it('give less for the same knockouts to whoever was knocked out more', () => {
    expect(play('kkk')).toBe(45)
    expect(play('dddkkk')).toBeLessThan(play('dkkk'))
    expect(play('dkkk')).toBeLessThan(play('kkk'))
    expect(play('kdkdkd')).toBeLessThan(play('kkkddd'))
    expect(play('kdkdkdkkkkkk')).toBeLessThan(play('kkkkkkkkk'))
  })

  it('are never below nothing, and go up with every knockout', () => {
    expect(play('dddd')).toBe(0)
    for (let n = 1; n < 12; n++) expect(play('k'.repeat(n + 1))).toBeGreaterThan(play('k'.repeat(n)))
  })

  it('come with a win for whoever did best when the time is up', () => {
    const s = start()
    knockOut(s, 1, 'a')
    expect(hasWon(s, 'a')).toBe(false) // still going on
    endRound(s, [])
    expect(s.players.map((p) => hasWon(s, p.id))).toEqual([true, false, false])
    const draw = start()
    endRound(draw, [])
    expect(draw.players.some((p) => hasWon(draw, p.id))).toBe(false)
    const alone = start([300])
    endRound(alone, [])
    expect(hasWon(alone, 'a')).toBe(false)
    const parts = asRounds({ points: 2345, wins: 1, kills: 100, shots: 3210, hits: 3000 })
    expect(parts.reduce((n, r) => n + r.wins, 0)).toBe(1)
  })

  it('of a long round stay within what the ranking accepts for each', () => {
    const long = { points: 2345, wins: 0, kills: 100, shots: 3210, hits: 3000 }
    const parts = asRounds(long)
    const sum = (key) => parts.reduce((n, r) => n + r[key], 0)
    expect([sum('points'), sum('kills'), sum('shots')]).toEqual([2345, 100, 3210])
    for (const r of parts) {
      expect(r.points <= MOST_POINTS && r.kills <= 9 && r.shots <= 500 && r.hits <= r.shots).toBe(true)
    }
    expect(asRounds({ points: 47, wins: 1, kills: 3, shots: 20, hits: 8 })).toEqual([{ points: 47, wins: 1, kills: 3, shots: 20, hits: 8 }])
  })
})

it.each(['foundry', 'park'])('bots go on fighting after coming back, for three minutes (%s)', (id) => {
  const level = loadBuiltInLevel(id)
  const { solids } = getGeometry(level)
  const players = Array.from({ length: 6 }, (_, i) => ({ id: `b${i}`, name: `B${i}`, bot: 'hard' }))
  const host = new Host({ level, players, seed: 3, fallDamage: true, hazards: true, respawn: true })
  const outs = [0, 0, 0]
  let bad = null
  while (host.state.tick < 60 * 180) {
    for (const e of host.step()) if (e.type === 'eliminated') outs[Math.min(2, Math.floor(host.state.tick / 3600))]++
    for (const p of host.state.players) if (p.alive && solids.some((s) => bodyOverlaps(s, p.x, p.y, bodyHeight(p)))) bad ??= { ...p }
  }
  expect(bad).toBeNull()
  for (const n of outs.slice(1)) expect(n).toBeGreaterThan(2) // the first minute is always quiet
  expect(host.state.pickups.length).toBeLessThan(60)
  host.end()
  expect(host.step().map((e) => e.type)).toContain('over') // somebody may land on the same step
})

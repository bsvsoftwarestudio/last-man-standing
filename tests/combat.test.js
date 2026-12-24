import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { removePlayer } from '../src/sim/index.js'
import { FLOOR, makeState, press, run, typesOf } from './helpers.js'

const { gun, health, ammo } = CONFIG

describe('shooting', () => {
  it('hits for the configured damage and uses one bullet', () => {
    const s = makeState([200, 500])
    run(s, 1, { a: press('shoot') })
    const events = run(s, 60)
    expect(s.players[1].health).toBe(health.start - health.hitDamage)
    expect(s.players[0].ammo).toBe(gun.startAmmo - 1)
    expect(s.bullets).toHaveLength(0)
    expect(events.find((e) => e.type === 'hit')).toMatchObject({ playerId: 'b', by: 'a' })
  })

  it('fires at the configured rate while held', () => {
    const s = makeState([200, 1800])
    const events = run(s, gun.cooldown * 3, { a: press('shoot') })
    expect(typesOf(events).filter((t) => t === 'shot')).toHaveLength(3)
  })

  it('does nothing without ammo', () => {
    const s = makeState([200, 500])
    s.players[0].ammo = 0
    const events = run(s, 60, { a: press('shoot') })
    expect(typesOf(events)).toEqual(['empty'])
  })

  it('is blocked by boxes', () => {
    const s = makeState([200, 500], [{ type: 'box', x: 300, y: FLOOR - 50, w: 50, h: 50 }])
    expect(typesOf(run(s, 60, { a: press('shoot') }))).toContain('impact')
    expect(s.players[1].health).toBe(100)
  })

  it('cannot pass through a thin wall the shooter is touching', () => {
    const s = makeState([290, 330], [{ type: 'door', x: 300, y: FLOOR - 160, h: 160, open: false }])
    run(s, 40, { a: press('shoot') })
    expect(s.players[1].health).toBe(100)
  })

  it('hits only the nearest player in line', () => {
    const s = makeState([200, 600, 400])
    run(s, 1, { a: press('shoot') })
    run(s, 80)
    expect(s.players.map((p) => p.health)).toEqual([100, 100, 80])
  })

  it('can be jumped over', () => {
    const s = makeState([200, 500])
    run(s, 1, { a: press('shoot') })
    run(s, 18)
    run(s, 50, { b: press('jump') })
    expect(s.players[1].health).toBe(100)
  })
})

describe('ammo', () => {
  it('appears periodically at an ammo point and is picked up', () => {
    const s = makeState([200, 400])
    expect(typesOf(run(s, ammo.interval - 1))).not.toContain('ammoSpawned')
    expect(typesOf(run(s, 1))).toContain('ammoSpawned')
    s.players[0].x = 1900
    run(s, 1)
    expect(s.pickups).toHaveLength(0)
    expect(s.players[0].ammo).toBe(gun.startAmmo + ammo.amount)
  })

  it('never stacks on one point or passes the limits', () => {
    const points = [600, 700, 800, 900, 1000, 1100].map((x) => ({ type: 'ammo', x, y: FLOOR }))
    const s = makeState([200, 400], points)
    run(s, ammo.interval * 10)
    expect(s.pickups).toHaveLength(ammo.maxOnMap)
    expect(new Set(s.pickups.map((p) => p.point)).size).toBe(ammo.maxOnMap)

    s.players[0].ammo = gun.maxAmmo - 1
    s.pickups = [{ id: 999, point: 0 }]
    s.players[0].x = 1900
    run(s, 2)
    expect(s.players[0].ammo).toBe(gun.maxAmmo)
  })
})

describe('winning', () => {
  it('ends with the last player standing', () => {
    const s = makeState([200, 500, 700])
    s.players[1].health = s.players[2].health = health.hitDamage
    const events = run(s, 150, { a: press('shoot') })
    expect(s.phase).toBe('over')
    expect(s.winnerId).toBe('a')
    expect(s.players.map((p) => p.place)).toEqual([1, 3, 2])
    expect(s.players[0].kills).toBe(2)
    expect(typesOf(events).filter((t) => t === 'over')).toHaveLength(1)
  })

  it('always has one winner, even when the last two would fall together', () => {
    const s = makeState([200, 500])
    s.players[1].facing = -1
    s.players[0].health = s.players[1].health = health.hitDamage
    run(s, 60, { a: press('shoot'), b: press('shoot') })
    expect(s.phase).toBe('over')
    expect(s.players.filter((p) => p.alive)).toHaveLength(1)
  })

  it('eliminated players no longer act', () => {
    const s = makeState([200, 500, 900])
    s.players[1].health = health.hitDamage
    run(s, 40, { a: press('shoot') })
    const { x } = s.players[1]
    const events = run(s, 40, { b: press('left', 'shoot') })
    expect(s.players[1].x).toBe(x)
    expect(events.filter((e) => e.type === 'shot' && e.playerId === 'b')).toHaveLength(0)
  })

  it('never ends for somebody practising alone', () => {
    const s = makeState([200])
    run(s, 3000, { a: press('shoot') })
    expect(s.phase).toBe('playing')
    expect(s.players[0].alive).toBe(true)
  })

  it('counts leaving as elimination', () => {
    const s = makeState([200, 500])
    removePlayer(s, 'a')
    expect(s.winnerId).toBe('b')
  })

  it('ignores input during the countdown', () => {
    const s = makeState([200, 500], [], { countdown: 60 })
    run(s, 60, { a: press('right', 'shoot') })
    expect(s.players[0]).toMatchObject({ x: 200, ammo: gun.startAmmo })
    run(s, 10, { a: press('right') })
    expect(s.players[0].x).toBeGreaterThan(200)
  })
})

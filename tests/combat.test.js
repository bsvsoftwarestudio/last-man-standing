import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { botInput, createBot } from '../src/bots/bot.js'
import { createState, removePlayer, step } from '../src/sim/index.js'
import { FLOOR, makeLevel, makeState, press, run, typesOf } from './helpers.js'

const { gun, machineGun, grenade, health, items } = CONFIG
const never = (s) => { for (const kind of Object.keys(s.itemTimers)) s.itemTimers[kind] = Infinity }

describe('shooting', () => {
  it('hits for the configured damage and uses one bullet', () => {
    const s = makeState([200, 500])
    run(s, 1, { a: press('shoot') })
    const events = run(s, 60)
    expect(s.players[1].health).toBe(health.start - gun.bodyDamage)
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
    expect(s.players.map((p) => p.health)).toEqual([100, 100, 100 - gun.bodyDamage])
  })

  it('does less damage to the legs, and wounds them', () => {
    const s = makeState([200, 500])
    run(s, 2, { a: press('down') })
    run(s, 1, { a: press('down', 'shoot') })
    const events = run(s, 60, { a: press('down') })
    expect(events.find((e) => e.type === 'hit')).toMatchObject({ part: 'legs', damage: gun.legDamage })
    expect(s.players[1]).toMatchObject({ health: health.start - gun.legDamage, legWounds: 1 })
  })

  it('passes over anybody lying down, unless the shooter lies down too', () => {
    const s = makeState([200, 500])
    run(s, 40, { a: press('shoot'), b: press('down') })
    expect(s.players[1].health).toBe(100)
    run(s, 40)
    s.players[1].facing = -1
    run(s, 2, { a: press('down'), b: press('down') })
    const events = run(s, 40, { a: press('down', 'shoot'), b: press('down') })
    expect(events.find((e) => e.type === 'hit')).toMatchObject({ playerId: 'b', part: 'body' })
  })

  it('from standing clears a half-height box, but from lying down does not', () => {
    const box = { type: 'box', x: 300, y: FLOOR - 22, w: 50, h: 22 }
    const s = makeState([200, 500], [box])
    run(s, 40, { a: press('shoot') })
    expect(s.players[1].health).toBeLessThan(100)
    const t = makeState([200, 500], [box])
    run(t, 2, { a: press('down') })
    run(t, 40, { a: press('down', 'shoot') })
    expect(t.players[1].health).toBe(100)
  })

  it('can be jumped over', () => {
    const s = makeState([200, 500])
    run(s, 1, { a: press('shoot') })
    run(s, 18)
    run(s, 50, { b: press('jump') })
    expect(s.players[1].health).toBe(100)
  })
})

describe('items', () => {
  const points = [600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600].map((x) => ({ type: 'ammo', x, y: FLOOR }))
  const at = (kind) => [{ id: 999, kind, point: 0 }] // point 0 is at x 1900

  it('start with a few, never stack and never pass their limits', () => {
    const s = createState({ level: makeLevel(points), players: [{ id: 'a' }], seed: 3, countdown: 0 })
    const count = (kind) => s.pickups.filter((p) => p.kind === kind).length
    for (const kind of ['ammo', 'health', 'grenade', 'machineGun']) {
      expect(count(kind)).toBe(items[kind].atStart)
      expect(count(kind)).toBeGreaterThan(0)
    }
    s.players[0].x = 300
    run(s, 12000)
    for (const kind of ['ammo', 'health', 'grenade', 'machineGun']) expect(count(kind)).toBe(items[kind].max)
    expect(new Set(s.pickups.map((p) => p.point)).size).toBe(s.pickups.length)
  })

  it('come back after being used up', () => {
    const s = makeState([200, 400], points)
    const spawned = run(s, 6000, {}, () => { s.pickups = [] }).filter((e) => e.type === 'itemSpawned')
    for (const kind of ['ammo', 'health', 'grenade', 'machineGun']) {
      expect(spawned.filter((e) => e.pickup.kind === kind).length).toBeGreaterThan(1)
    }
  })

  it('a health pack gives back a quarter, never more than full, and is left alone at full health', () => {
    for (const [before, after] of [[40, 65], [90, 100]]) {
      const s = makeState([1900, 400])
      s.pickups = at('health')
      s.players[0].health = before
      run(s, 1)
      expect(s.players[0].health).toBe(after)
    }
    const s = makeState([1900, 400])
    s.pickups = at('health')
    run(s, 1)
    expect(s.pickups).toHaveLength(1)
  })

  it('an ammo pack holds 20, up to the limit', () => {
    const s = makeState([1900, 400])
    s.pickups = at('ammo')
    run(s, 1)
    expect(s.players[0].ammo).toBe(gun.startAmmo + 20)
    s.players[0].ammo = gun.maxAmmo - 1
    s.pickups = at('ammo')
    run(s, 1)
    expect(s.players[0].ammo).toBe(gun.maxAmmo)
  })
})

describe('machine gun', () => {
  it('fires fast, uses its own rounds first, then hands back to the pistol', () => {
    const s = makeState([200, 1800])
    s.players[0].machineGunRounds = 5
    const shots = run(s, machineGun.cooldown * 5 + 1, { a: press('shoot') }).filter((e) => e.type === 'shot')
    expect(shots.map((e) => e.bullet.gun)).toEqual([...Array(5).fill('machineGun'), 'gun'])
    expect(s.players[0]).toMatchObject({ machineGunRounds: 0, ammo: gun.startAmmo - 1 })
  })
})

describe('grenades', () => {
  const armed = (xs, blocks) => {
    const s = makeState(xs, blocks)
    never(s)
    s.players[0].grenades = 2
    return s
  }
  const boom = (events) => events.find((e) => e.type === 'explosion')

  it('are thrown once per key press, land ahead and hurt whoever is near', () => {
    const s = armed([200, 440, 1500])
    const events = run(s, grenade.fuse + 5, { a: press('throw') })
    expect(s.players[0].grenades).toBe(1)
    expect(boom(events).x).toBeGreaterThan(330)
    expect(s.players[1].health).toBeLessThan(100 - grenade.minDamage)
    expect(s.players[2].health).toBe(100)
    expect(s.grenades).toHaveLength(0)
  })

  const drop = (s, x, y) => s.grenades.push({ id: 5000, owner: 'a', x, y, vx: 0, vy: 0, fuse: 2 })

  it('kill outright within a body length, and only hurt further out', () => {
    const edge = CONFIG.player.width / 2 + grenade.killRange
    const s = armed([200, 500, 500 + 2 * edge + 4, 1500])
    drop(s, 500 + edge - 1, FLOOR)
    const events = run(s, 3)
    expect(s.players[1].alive).toBe(false)
    expect(s.players[0].kills).toBe(1)
    expect(events.find((e) => e.type === 'hit' && e.playerId === 'b').damage).toBe(100)
    expect(s.players[2].alive).toBe(true)
    expect(s.players[2].health).toBeLessThan(100)
  })

  it('do not hurt through a closed door or a floor', () => {
    const s = armed([200, 330], [{ type: 'door', x: 300, y: FLOOR - 160, h: 160, open: false }])
    drop(s, 280, FLOOR)
    run(s, 3)
    expect(s.players[0].health).toBeLessThan(100)
    expect(s.players[1].health).toBe(100)

    const t = armed([200, 500], [{ type: 'platform', x: 400, y: FLOOR - 70, w: 200, h: 20 }])
    drop(t, 500, FLOOR - 70)
    run(t, 3)
    expect(t.players[1].health).toBe(100)
  })

  it('always leave one winner, and count no knockout for blowing yourself up', () => {
    const s = armed([480, 505])
    s.players[0].health = s.players[1].health = 5
    drop(s, 485, FLOOR)
    run(s, 3)
    expect(s.phase).toBe('over')
    expect(s.winnerId).toBe('b')
    expect(s.players[0].kills).toBe(0)
  })

  it('never end a practice round', () => {
    const s = armed([480])
    s.players[0].health = CONFIG.health.crippled
    drop(s, 480, FLOOR)
    run(s, 3)
    expect(s.players[0].alive).toBe(true)
    expect(s.players[0].health).toBe(CONFIG.health.crippled)
  })
})

describe('bots', () => {
  // How close a bot comes to somebody standing still, with low boxes splitting up the floor.
  it.each(['easy', 'normal', 'hard'])('on %s keep their distance from somebody they can shoot', (difficulty) => {
    const boxes = [700, 900].map((x) => ({ type: 'box', x, y: FLOOR - 22, w: 50, h: 22 }))
    const s = makeState([500, 1300], boxes)
    never(s)
    const bot = createBot('b', difficulty, 7)
    let nearest = Infinity
    let hits = 0
    for (let i = 0; i < 2400; i++) {
      s.players[0].health = 100
      s.players[1].ammo = 60
      hits += step(s, { b: botInput(bot, s) }).filter((e) => e.type === 'hit').length
      nearest = Math.min(nearest, Math.abs(s.players[0].x - s.players[1].x))
    }
    expect(nearest).toBeGreaterThan(CONFIG.bots.minDistance)
    expect(hits).toBeGreaterThan(5)
  })

  it('run from some grenades and miss others, noticing more on harder settings', () => {
    const start = makeState([640, 900, 1800])
    never(start)
    const killed = (difficulty) => {
      let count = 0
      for (let seed = 1; seed <= 60; seed++) {
        const s = { ...structuredClone(start), level: start.level } // the same arena, so its routes are worked out once
        s.grenades.push({ id: 5000, owner: 'a', x: 905, y: FLOOR, vx: 0, vy: 0, fuse: grenade.fuse })
        const bot = createBot('b', difficulty, seed)
        for (let i = 0; i < grenade.fuse + 2; i++) step(s, { b: botInput(bot, s) })
        if (!s.players[1].alive) count++
      }
      return count
    }
    const [easy, normal, hard] = ['easy', 'normal', 'hard'].map(killed)
    expect(easy).toBeGreaterThan(normal)
    expect(normal).toBeGreaterThan(hard)
    expect(hard).toBeGreaterThan(0)
  })

  it('back away from somebody who walks right up to them', () => {
    const s = makeState([900, 960])
    never(s)
    const bot = createBot('b', 'normal', 7)
    for (let i = 0; i < 400; i++) {
      s.players[1].health = 100
      s.players[0].health = 100
      step(s, { b: botInput(bot, s) })
    }
    expect(s.players[1].x - s.players[0].x).toBeGreaterThan(150)
  })

  it('shoot each other even when one is lying down right next to the other', () => {
    const s = makeState([500, 504])
    never(s)
    s.players[0].prone = true
    for (const p of s.players) p.ammo = 60
    const bots = s.players.map((p, i) => createBot(p.id, 'normal', i + 1))
    for (let i = 0; i < 3600 && s.phase === 'playing'; i++) step(s, Object.fromEntries(bots.map((b) => [b.id, botInput(b, s)])))
    expect(s.phase).toBe('over')
  })
})

// Somebody playing over the internet, who sees everything 20 steps late.
describe('a player who sees things late', () => {
  const late = (xs, blocks) => {
    const s = makeState(xs, blocks)
    never(s)
    s.players[1].delay = 20
    return s
  }

  it('is hit when the bullet they see arrives, once', () => {
    const [soon, later] = [makeState([200, 500]), late([200, 500])].map((s) => {
      let at = null
      const events = [...run(s, 1, { a: press('shoot') }), ...run(s, 120, {}, () => { if (s.players[1].health < 100) at ??= s.tick })]
      expect(events.filter((e) => e.type === 'hit')).toHaveLength(1)
      expect(s.bullets).toHaveLength(0)
      return at
    })
    expect(later - soon).toBe(20)
  })

  it('is still hit just in front of a wall, and never behind one', () => {
    const wall = [{ type: 'box', x: 520, y: FLOOR - 100, w: 40, h: 100 }]
    for (const [x, hits] of [[500, 1], [600, 0]]) {
      const s = late([200, x], wall)
      const events = [...run(s, 1, { a: press('shoot') }), ...run(s, 120)]
      expect(events.filter((e) => e.type === 'hit')).toHaveLength(hits)
      expect(events.filter((e) => e.type === 'impact')).toHaveLength(1)
      expect(s.bullets).toHaveLength(0)
    }
  })

  it('is caught by the explosion they see, but by their own at once', () => {
    for (const [owner, wait] of [['a', 20], ['b', 0]]) {
      const s = late([200, 900])
      s.grenades.push({ id: 5000, owner, x: 900, y: FLOOR, vx: 0, vy: 0, fuse: 1 })
      run(s, 1 + wait - (wait ? 1 : 0))
      expect(s.players[1].alive).toBe(wait > 0)
      run(s, 1)
      expect(s.players[1].alive).toBe(false)
      expect(s.blasts).toHaveLength(0)
    }
  })
})

describe('winning', () => {
  it('ends with the last player standing', () => {
    const s = makeState([200, 500, 700])
    s.players[1].health = s.players[2].health = gun.bodyDamage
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
    s.players[0].health = s.players[1].health = gun.bodyDamage
    run(s, 60, { a: press('shoot'), b: press('shoot') })
    expect(s.phase).toBe('over')
    expect(s.players.filter((p) => p.alive)).toHaveLength(1)
  })

  it('eliminated players no longer act', () => {
    const s = makeState([200, 500, 900])
    s.players[1].health = gun.bodyDamage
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

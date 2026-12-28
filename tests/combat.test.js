import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { botInput, createBot } from '../src/bots/bot.js'
import { createState, removePlayer, step } from '../src/sim/index.js'
import { ITEM_KINDS } from '../src/sim/items.js'
import { ROUNDS, weapon, WEAPONS } from '../src/sim/weapons.js'
import { AMMO, FLOOR, makeLevel, makeState, press, run, typesOf } from './helpers.js'

const { knife, gun, machineGun, sniper, shotgun, bazooka, grenade, health, items } = CONFIG
const never = (s) => { for (const kind of Object.keys(s.itemTimers)) s.itemTimers[kind] = Infinity }

describe('shooting', () => {
  it('hits for the configured damage and uses one bullet', () => {
    const s = makeState([200, 500])
    run(s, 1, { a: press('shoot') })
    const events = run(s, 60)
    expect(s.players[1].health).toBe(health.start - gun.bodyDamage)
    expect(s.players[0].ammo).toBe(AMMO - 1)
    expect(s.bullets).toHaveLength(0)
    expect(events.find((e) => e.type === 'hit')).toMatchObject({ playerId: 'b', by: 'a' })
  })

  it('fires at the configured rate while held', () => {
    const s = makeState([200, 1800])
    const events = run(s, gun.cooldown * 3, { a: press('shoot') })
    expect(typesOf(events).filter((t) => t === 'shot')).toHaveLength(3)
  })

  it('is left to the knife without any rounds', () => {
    const s = makeState([200, 500])
    s.players[0].ammo = 0
    const events = run(s, knife.cooldown * 2, { a: press('shoot') })
    expect(typesOf(events)).toEqual(['stab', 'stab'])
    expect(s.players[1].health).toBe(100)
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
  const points = Array.from({ length: 21 }, (_, i) => ({ type: 'ammo', x: 600 + i * 55, y: FLOOR }))
  const at = (kind) => [{ id: 999, kind, point: 0, x: 1900, y: FLOOR, amount: items[kind].amount }]

  it('start with a few, never stack and never pass their limits', () => {
    const s = createState({ level: makeLevel(points), players: [{ id: 'a' }], seed: 3, countdown: 0 })
    const count = (kind) => s.pickups.filter((p) => p.kind === kind).length
    for (const kind of ITEM_KINDS) {
      expect(count(kind)).toBe(items[kind].atStart)
      expect(count(kind)).toBeGreaterThan(0)
    }
    s.players[0].x = 300
    run(s, 12000)
    for (const kind of ITEM_KINDS) expect(count(kind)).toBe(items[kind].max)
    expect(new Set(s.pickups.map((p) => p.point)).size).toBe(s.pickups.length)
  })

  it('come back after being used up', () => {
    const s = makeState([200, 400], points)
    const spawned = run(s, 6000, {}, () => { s.pickups = [] }).filter((e) => e.type === 'itemSpawned')
    for (const kind of ITEM_KINDS) {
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

  it('a pistol comes with 20 bullets, up to the limit', () => {
    const s = makeState([1900, 400])
    s.pickups = at('gun')
    run(s, 1)
    expect(s.players[0].ammo).toBe(AMMO + 20)
    s.players[0].ammo = gun.maxRounds - 1
    s.pickups = at('gun')
    run(s, 1)
    expect(s.players[0].ammo).toBe(gun.maxRounds)
  })
})

describe('machine gun', () => {
  it('fires fast from its own rounds, then hands back to the pistol', () => {
    const s = makeState([200, 1800])
    Object.assign(s.players[0], { machineGunRounds: 5, gun: 'machineGun' })
    const shots = run(s, machineGun.cooldown * 5 + 1, { a: press('shoot') }).filter((e) => e.type === 'shot')
    expect(shots.map((e) => e.bullet.gun)).toEqual([...Array(5).fill('machineGun'), 'gun'])
    expect(s.players[0]).toMatchObject({ machineGunRounds: 0, ammo: AMMO - 1 })
  })
})

describe('shotgun', () => {
  const shootFrom = (distance) => {
    const s = makeState([200, 200 + distance])
    Object.assign(s.players[0], { shotgunRounds: 2, gun: 'shotgun' })
    run(s, 1, { a: press('shoot') })
    run(s, 160)
    return s
  }

  it('hurts badly close up and little far away', () => {
    const taken = [40, 150, 300, 600].map((distance) => 100 - shootFrom(distance).players[1].health)
    expect(taken[0]).toBe(shotgun.bodyDamage[0])
    expect(taken[3]).toBe(shotgun.bodyDamage[1])
    expect(taken).toEqual([...taken].sort((a, b) => b - a))
    expect(new Set(taken).size).toBe(4)
  })

  it('gathers rounds from every one picked up, to a maximum of six', () => {
    const s = makeState([200, 1800])
    const take = () => {
      s.pickups = [{ id: 999, kind: 'shotgun', point: 0, x: 200, y: FLOOR, amount: items.shotgun.amount }]
      run(s, 1)
      return [s.players[0].shotgunRounds, s.pickups.length]
    }
    expect([take(), take(), take()]).toEqual([[2, 0], [4, 0], [6, 0]])
    expect(take()).toEqual([6, 1]) // left for somebody else
    s.players[0].shotgunRounds = 5
    run(s, 1)
    expect(s.players[0].shotgunRounds).toBe(6)
  })

  it('hands over to the next one down when it is empty', () => {
    const s = makeState([200, 1800])
    s.pickups = [{ id: 999, kind: 'shotgun', point: 0, x: 200, y: FLOOR, amount: items.shotgun.amount }]
    run(s, 1)
    expect(s.players[0]).toMatchObject({ shotgunRounds: 2, gun: 'gun' })
    s.players[0].gun = 'shotgun'
    const shots = run(s, shotgun.cooldown * 2 + 1, { a: press('shoot') }).filter((e) => e.type === 'shot')
    expect(shots.map((e) => e.bullet.gun)).toEqual(['shotgun', 'shotgun', 'gun'])
  })
})

describe('the order of the weapons', () => {
  const take = (s, kind) => {
    s.pickups = [{ id: 999, kind, point: 0, x: s.players[0].x, y: FLOOR, amount: items[kind].amount }]
    run(s, 1)
    return weapon(s.players[0])
  }
  const bare = (xs = [200, 1800]) => {
    const s = createState({ level: makeLevel([{ type: 'box', x: 900, y: FLOOR - 100, w: 50, h: 100 }]), players: xs.map((_, i) => ({ id: 'ab'[i] })), countdown: 0 })
    s.players.forEach((p, i) => Object.assign(p, { x: xs[i], y: FLOOR, facing: 1 }))
    never(s)
    s.pickups = []
    return s
  }

  it('is knife, pistol, machine gun, sniper rifle, shotgun, bazooka, and everybody starts with the knife alone', () => {
    expect(WEAPONS).toEqual(['knife', 'gun', 'machineGun', 'sniper', 'shotgun', 'bazooka'])
    const [p] = bare().players
    expect(weapon(p)).toBe('knife')
    for (const field of Object.values(ROUNDS)) expect(p[field]).toBe(0)
  })

  it('leaves what is in hand there when something is picked up, whatever its rank', () => {
    const s = bare()
    expect(['gun', 'sniper', 'machineGun', 'bazooka', 'shotgun'].map((kind) => take(s, kind))).toEqual(Array(5).fill('knife'))
    // Also when they have chosen another
    s.players[0].gun = 'gun'
    expect(take(s, 'bazooka')).toBe('gun')
    // Nor does the chosen one come back by itself after it ran out
    Object.assign(s.players[0], { gun: 'bazooka', bazookaRounds: 0, shotgunRounds: 0, sniperRounds: 0, machineGunRounds: 0 })
    expect(weapon(s.players[0])).toBe('gun')
    expect(take(s, 'bazooka')).toBe('gun')
  })

  it('hands over to the next one down, and to the knife last of all', () => {
    const s = bare()
    const [p] = s.players
    p.gun = 'bazooka'
    for (const field of Object.values(ROUNDS)) p[field] = 1
    const used = []
    for (let i = 0; i < 7; i++) {
      used.push(weapon(p))
      run(s, 1, { a: press('shoot') })
      run(s, 70)
    }
    expect(used).toEqual(['bazooka', 'shotgun', 'sniper', 'machineGun', 'gun', 'knife', 'knife'])
  })

  it('goes up only when there is nothing below but the knife', () => {
    const s = bare()
    Object.assign(s.players[0], { ammo: 1, shotgunRounds: 2, gun: 'gun' })
    run(s, 1, { a: press('shoot') })
    expect(weapon(s.players[0])).toBe('shotgun')
  })
})

describe('the knife', () => {
  const unarmed = (xs, blocks) => {
    const s = makeState(xs, blocks)
    s.players.forEach((p) => { p.ammo = 0 })
    return s
  }

  it('takes five stabs to knock somebody out, and does not count as a shot', () => {
    const s = unarmed([200, 230])
    const events = run(s, knife.cooldown * 5, { a: press('shoot') })
    expect(events.filter((e) => e.type === 'hit').map((e) => [e.part, e.damage])).toEqual(Array(5).fill(['knife', knife.damage]))
    expect(s.players[1].alive).toBe(false)
    expect(s.players[0]).toMatchObject({ kills: 1, shots: 0, hits: 0 })
  })

  it('reaches only whoever is close, in front, and not behind a door', () => {
    const health = (s) => { run(s, 1, { a: press('shoot') }); return s.players[1].health }
    expect(health(unarmed([200, 235]))).toBe(80)
    expect(health(unarmed([200, 245]))).toBe(100)
    expect(health(unarmed([200, 170]))).toBe(100)
    expect(health(unarmed([288, 324], [{ type: 'door', x: 300, y: FLOOR - 160, h: 160, open: true }]))).toBe(80)
    expect(health(unarmed([288, 324], [{ type: 'door', x: 300, y: FLOOR - 160, h: 160, open: false }]))).toBe(100)
  })

  it('reaches where somebody with a slow connection sees the other', () => {
    const s = unarmed([200, 230])
    s.players[0].delay = 20
    run(s, 25)
    run(s, 20, { b: press('right') })
    expect(s.players[1].x).toBeGreaterThan(260)
    run(s, 1, { a: press('shoot') })
    expect(s.players[1].health).toBe(80)
  })
})

describe('the sniper rifle', () => {
  it('knocks out from across the arena, hitting legs or body, faster than any other bullet', () => {
    for (const keys of [[], ['down']]) {
      const s = makeState([60, 1860])
      never(s)
      Object.assign(s.players[0], { sniperRounds: 1, gun: 'sniper' })
      run(s, 2, { a: press(...keys) })
      run(s, 1, { a: press(...keys, 'shoot') })
      const events = run(s, 90, { a: press(...keys) })
      expect(events.find((e) => e.type === 'hit')).toMatchObject({ playerId: 'b', part: keys.length ? 'legs' : 'body', health: 0 })
      expect(s.winnerId).toBe('a')
    }
    expect(sniper.bulletSpeed).toBeGreaterThan(gun.bulletSpeed * 2)
  })

  it('fires once for each press, and three can be carried', () => {
    const s = makeState([200, 1800], [{ type: 'box', x: 300, y: FLOOR - 100, w: 50, h: 100 }])
    s.pickups = Array.from({ length: 4 }, (_, i) => ({ id: 990 + i, kind: 'sniper', point: -1, x: 200, y: FLOOR, amount: items.sniper.amount }))
    run(s, 1)
    expect(s.players[0]).toMatchObject({ sniperRounds: 3 })
    expect(s.pickups).toHaveLength(1)
    s.pickups = []
    s.players[0].gun = 'sniper'
    const events = run(s, 300, { a: press('shoot') })
    expect(events.filter((e) => e.type === 'shot')).toHaveLength(1)
  })
})

describe('the bazooka', () => {
  const fire = (xs, blocks, steps = 200, change = () => {}) => {
    const s = makeState(xs, blocks)
    never(s)
    Object.assign(s.players[0], { bazookaRounds: 1, gun: 'bazooka' })
    change(s)
    const events = [...run(s, 1, { a: press('shoot') }), ...run(s, steps)]
    return { s, events, booms: events.filter((e) => e.type === 'explosion') }
  }

  it('goes off on whoever it hits, and hurts those further away less', () => {
    const { s, booms } = fire([200, 600, 670, 1000])
    expect(booms).toHaveLength(1)
    expect(booms[0].x).toBeCloseTo(600 - CONFIG.player.width / 2 - 1)
    expect(s.players[1].alive).toBe(false)
    expect(s.players[2].health).toBeLessThan(100)
    expect(s.players[2].health).toBeGreaterThan(50)
    expect(s.players[3].health).toBe(100)
    expect(s.players[0]).toMatchObject({ kills: 1, shots: 1, hits: 1, health: 100 })
    expect(s.bullets).toHaveLength(0)
    expect(s.blasts).toHaveLength(0)
  })

  it('goes off on boxes, doors and the side walls, but flies through stairs and escalators', () => {
    const at = (blocks, xs = [200, 1500]) => fire(xs, blocks, 300).booms.map((e) => Math.round(e.x))
    expect(at([{ type: 'box', x: 500, y: FLOOR - 44, w: 50, h: 44 }])).toEqual([499])
    expect(at([{ type: 'door', x: 500, y: FLOOR - 160, h: 160, open: false }])).toEqual([499])
    expect(at([{ type: 'stairs', x: 500, y: FLOOR - 180, w: 190, h: 180, direction: 'right' }, { type: 'escalator', x: 900, y: FLOOR - 180, w: 190, h: 180, direction: 'left', travel: 'up' }])).toEqual([1489])
    expect(at([], [900, 100])).toEqual([1919])
  })

  it('does not spare whoever fires it too close', () => {
    const { s } = fire([200, 1500], [{ type: 'box', x: 230, y: FLOOR - 100, w: 50, h: 100 }])
    expect(s.players[0].alive).toBe(false)
    expect(s.players[1].kills).toBe(0)
  })

  it('goes off once, and hurts somebody with a slow connection when they see it', () => {
    const { s, booms } = fire([200, 600, 1500], [], 56 + 18, (state) => { state.players[1].delay = 20 })
    expect(booms).toHaveLength(1)
    expect(s.players[1].alive).toBe(true)
    run(s, 4)
    expect(s.players[1].alive).toBe(false)
    expect(bazooka.bulletSpeed).toBeLessThan(gun.bulletSpeed)
  })
})

describe('switching weapons', () => {
  it('goes round the loaded ones, once per press', () => {
    const s = makeState([200, 1800])
    const [p] = s.players
    const next = () => {
      run(s, 5, { a: press('swap') })
      run(s, 1)
      return weapon(p)
    }
    expect([next(), next()]).toEqual(['knife', 'gun'])
    Object.assign(p, { machineGunRounds: 5, shotgunRounds: 1 })
    expect([next(), next(), next(), next()]).toEqual(['machineGun', 'shotgun', 'knife', 'gun'])
    p.shotgunRounds = 0
    expect([next(), next()]).toEqual(['machineGun', 'knife'])
    p.ammo = p.machineGunRounds = 0
    expect(next()).toBe('knife')
  })
})

describe('what a knocked out player leaves behind', () => {
  const knockOut = (s) => {
    s.players[1].health = 1
    s.bullets.push({ id: 900, owner: 'a', gun: 'gun', x: s.players[1].x - 20, y: s.players[1].y - 26, vx: 9, from: 0, age: 0, end: null, spent: false, unsure: 0 })
    s.bullets[0].from = s.bullets[0].x
    run(s, 4)
    expect(s.players[1].alive).toBe(false)
  }

  it('is everything they had, on the ground, for the next to take', () => {
    const s = makeState([200, 800, 1700])
    never(s)
    Object.assign(s.players[1], { ammo: 7, grenades: 3, machineGunRounds: 12, shotgunRounds: 1 })
    knockOut(s)
    expect(s.pickups.map((p) => [p.kind, p.amount, p.y])).toEqual([['grenade', 3, FLOOR], ['gun', 7, FLOOR], ['machineGun', 12, FLOOR], ['shotgun', 1, FLOOR]])
    expect(new Set(s.pickups.map((p) => p.x)).size).toBe(4)
    s.players[2].x = 740
    run(s, 60, { c: press('right') })
    expect(s.players[2]).toMatchObject({ ammo: AMMO + 7, grenades: 3, machineGunRounds: 12, shotgunRounds: 1 })
    expect(s.pickups).toHaveLength(0)
  })

  it('falls to the floor below, and stays on a narrow ledge', () => {
    const s = makeState([200, 800, 1700], [{ type: 'platform', x: 790, y: FLOOR - 200, w: 24, h: 20 }])
    never(s)
    Object.assign(s.players[1], { y: FLOOR - 200, grenades: 1, machineGunRounds: 9 })
    knockOut(s)
    expect(s.pickups).toHaveLength(3)
    for (const p of s.pickups) expect(p).toMatchObject({ x: 800, y: FLOOR - 200 })
    const t = makeState([200, 800, 1700])
    never(t)
    Object.assign(t.players[1], { y: FLOOR - 120, grounded: false })
    knockOut(t)
    expect(t.pickups).toHaveLength(1)
    expect(t.pickups[0].y).toBe(FLOOR)
  })

  it('does not stop new items from appearing', () => {
    const s = makeState([200, 400], Array.from({ length: 14 }, (_, i) => ({ type: 'ammo', x: 200 + i * 80, y: FLOOR })))
    s.players[0].x = s.players[1].x = 1800
    s.pickups = Array.from({ length: 5 }, (_, i) => ({ id: 800 + i, kind: 'machineGun', point: -1, x: 50, y: FLOOR, amount: 5 }))
    run(s, 6000)
    expect(s.pickups.some((p) => p.kind === 'machineGun' && p.point >= 0)).toBe(true)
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

  it('take out the shotgun close by, the machine gun further away and the sniper rifle across the arena', () => {
    for (const [distance, gunUsed] of [[150, 'shotgun'], [310, 'machineGun'], [1000, 'sniper']]) {
      const s = makeState([500, 500 + distance])
      never(s)
      Object.assign(s.players[1], { shotgunRounds: 2, machineGunRounds: 40, sniperRounds: gunUsed === 'sniper' ? 1 : 0, facing: -1 })
      const bot = createBot('b', 'hard', 3)
      let first = null
      for (let i = 0; i < 200 && !first; i++) first = step(s, { b: botInput(bot, s) }).find((e) => e.type === 'shot')
      expect(first.bullet.gun).toBe(gunUsed)
    }
  })

  it('without a gun go and find one, and stab whoever is within reach', () => {
    const s = makeState([200, 700])
    never(s)
    s.players[1].ammo = 0
    s.pickups = [{ id: 999, kind: 'gun', point: 0, x: 1300, y: FLOOR, amount: 20 }]
    const bot = createBot('b', 'normal', 3)
    for (let i = 0; i < 600 && !s.players[1].ammo; i++) step(s, { b: botInput(bot, s) })
    expect(s.players[1].ammo).toBe(20)

    const t = makeState([500, 530])
    never(t)
    t.players[1].ammo = 0
    const other = createBot('b', 'normal', 3)
    for (let i = 0; i < 1200 && t.phase === 'playing'; i++) step(t, { b: botInput(other, t) })
    expect(t.winnerId).toBe('b')
  })

  it('keep away from a crowd, and go for somebody on their own', () => {
    const s = makeState([900, 960, 1010, 1060, 300], [{ type: 'platform', x: 0, y: FLOOR - 180, w: 500, h: 20 }, { type: 'stairs', x: 500, y: FLOOR - 180, w: 190, h: 180, direction: 'left' }])
    never(s)
    Object.assign(s.players[4], { y: FLOOR - 180 })
    const around = () => s.players.slice(1, 4).filter((p) => Math.abs(p.x - s.players[0].x) < CONFIG.bots.crowd.across && Math.abs(p.y - s.players[0].y) < CONFIG.bots.crowd.up).length
    expect(around()).toBe(3)
    const bot = createBot('a', 'normal', 3)
    let left = false
    for (let i = 0; i < 600 && !left; i++) {
      s.players.forEach((p) => { p.health = 100 })
      step(s, { a: botInput(bot, s) })
      left = around() < 2
    }
    expect(left).toBe(true)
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
    expect(s.players[0]).toMatchObject({ x: 200, ammo: AMMO })
    run(s, 10, { a: press('right') })
    expect(s.players[0].x).toBeGreaterThan(200)
  })
})

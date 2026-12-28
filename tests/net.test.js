import { describe, expect, it } from 'vitest'
import { CONFIG } from '../src/config.js'
import { loadBuiltInLevel } from '../src/level/levels/index.js'
import { parseLevel } from '../src/level/validate.js'
import { createHostRoom, joinHostRoom } from '../src/net/room.js'
import { cleanEvents, readInputs, readSnapshot, writeInputs, writeSnapshot } from '../src/net/wire.js'
import { bodyHeight, bodyOverlaps, getGeometry } from '../src/sim/collision.js'
import { emptyInput } from '../src/sim/input.js'
import { createState, step } from '../src/sim/index.js'
import { random, randomInt } from '../src/sim/rng.js'
import { secondsLeft } from '../src/sim/respawn.js'
import { chooseWeapon, readChoice } from '../src/game/touch.js'
import { ROUNDS, weapon } from '../src/sim/weapons.js'
import { AMMO, FLOOR, makeLevel, press } from './helpers.js'

// Two ends of a connection. Time is counted in steps; `deliver` moves it on.
// hold, every: now and then, about `every` steps apart, each direction holds everything back for about
// `hold` steps and then lets it all go at once, as mobile data does. few: of the fast messages only the
// first three of those are sent at all, as in peer.js.
function createNetwork({ delay = 0, jitter = 0, loss = 0, hold = 0, every = 0, few = false, seed = 5 } = {}) {
  const dice = { rng: seed }
  const queue = []
  const net = { now: 0, loss, delay, jitter }
  const arrive = (from = net.now) => from + net.delay + randomInt(dice, net.jitter + 1)
  const about = (steps) => Math.round(steps * (0.5 + random(dice)))
  net.connect = () => {
    const ends = [{}, {}]
    ends.forEach((end, i) => {
      const other = ends[1 - i]
      let last = 0
      let open = true
      let next = hold ? about(every) : Infinity
      let until = -1
      let waiting = 0
      // When what is sent now sets off.
      const leaves = () => {
        if (net.now >= next) {
          until = net.now + about(hold)
          next = until + about(every)
          waiting = 0
        }
        return Math.max(net.now, until)
      }
      Object.assign(end, {
        send: (text) => {
          last = Math.max(last, arrive(leaves()) + (random(dice) < net.loss ? net.delay * 2 + 3 : 0)) // a lost one is sent again
          if (open) queue.push({ at: last, to: () => other.onText?.(text) })
        },
        sendFast: (bytes) => {
          const from = leaves()
          if (from > net.now && ++waiting > 3 && few) return
          if (open && random(dice) >= net.loss) queue.push({ at: arrive(from), to: () => other.onFast?.(bytes) })
        },
        close: () => {
          if (open) queue.push({ at: arrive(), to: () => other.onClose?.() })
          open = false
        },
      })
    })
    return ends
  }
  net.deliver = () => {
    const due = queue.filter((m) => m.at <= net.now)
    queue.splice(0, queue.length, ...queue.filter((m) => m.at > net.now))
    due.sort((a, b) => a.at - b.at).forEach((m) => m.to())
    net.now++
  }
  return net
}

const settle = (net, steps = 200) => { for (let i = 0; i < steps; i++) net.deliver() }

function openRoom(net, guests, level = makeLevel(), changes = {}) {
  const room = createHostRoom({ version: '1', name: 'Ann', level, onChange: () => {} })
  const joined = Array.from({ length: guests }, (_, i) => {
    const [near, far] = net.connect()
    const guest = { link: near, rounds: [], members: null, end: null }
    room.connect(far)
    guest.room = joinHostRoom(near, {
      version: '1', name: `Guest${i}`, ...changes,
      onRoom: (members, id) => Object.assign(guest, { members, id }),
      onStart: (round) => { guest.rounds.push(round); guest.transport = round.transport },
      onEnd: (reason) => { guest.end = reason },
    })
    return guest
  })
  settle(net)
  return { room, guests: joined }
}

// Runs a round. Guests run at the rate their transport asks for, as the session does.
function play(net, host, guests, steps, { hostKeys = () => emptyInput(), keys = () => emptyInput(), each = () => {} } = {}) {
  const seen = { host: [], guests: guests.map(() => []) }
  const spare = guests.map(() => 0)
  for (let i = 0; i < steps; i++) {
    host.sendInput(hostKeys(i))
    seen.host.push(...host.advance())
    net.deliver()
    guests.forEach((g, k) => {
      if (!g.transport) return
      spare[k] += g.transport.rate
      while (spare[k] >= 1) {
        spare[k]--
        g.transport.sendInput(keys(i, k))
        seen.guests[k].push(...g.transport.advance())
      }
    })
    each(i)
  }
  return seen
}

const HOME = { delay: 3, jitter: 2, loss: 0.02 }
const FAR = { delay: 8, jitter: 4, loss: 0.05 }

describe('messages', () => {
  const level = loadBuiltInLevel()
  const geom = getGeometry(level)
  const players = Array.from({ length: 10 }, (_, i) => ({ id: `p${i + 1}`, name: 'x', color: '#fff' }))

  it('carry inputs and a full round', () => {
    expect(readInputs(writeInputs(3, 70000, 19.6, [1, 2, 127]))).toEqual({ round: 3, tick: 70000, delay: 20, inputs: [1, 2, 127] })
    const s = createState({ level, players, countdown: 0 })
    const source = { rng: 3 }
    let largest = 0
    for (let i = 0; i < 1200; i++) {
      if (i === 300) for (const p of s.players) Object.assign(p, { grenades: 4, ammo: 20, machineGunRounds: 40, sniperRounds: 1, shotgunRounds: 2, bazookaRounds: 1 })
      step(s, Object.fromEntries(s.players.map((p) => [p.id, { ...emptyInput(), right: i % 200 < 100, left: i % 200 >= 100, jump: randomInt(source, 20) === 0, throw: i % 40 === 0, interact: i % 30 === 0 }])))
      if (i % 10) continue
      const bytes = writeSnapshot(1, s, 'p4', 5)
      largest = Math.max(largest, bytes.length)
      const back = readSnapshot(bytes, geom, 10)
      const me = s.players[3]
      expect(back).toMatchObject({ round: 1, tick: s.tick, lead: 5, doors: s.doors, pickups: s.pickups.map(({ id, kind, x, y }) => ({ id, kind, x, y })) })
      expect(back.me).toMatchObject({ x: me.x, y: me.y, vx: me.vx, vy: me.vy, cooldown: me.cooldown, jumpHeld: me.jumpHeld })
      expect(back.grenades.map((g) => g.id)).toEqual(s.grenades.map((g) => g.id))
      s.players.forEach((p, k) => {
        expect(Math.abs(back.players[k].x - p.x)).toBeLessThan(0.1)
        for (const field of Object.values(ROUNDS)) expect(back.players[k][field]).toBe(p[field])
        expect(back.players[k].gun).toBe(weapon(p))
      })
    }
    expect(largest).toBeLessThan(1150) // fits in one network packet
  })

  it('are refused, never half used, when cut short or scrambled', () => {
    const bytes = writeSnapshot(1, createState({ level, players }), 'p2', 0)
    for (let n = 0; n < bytes.length; n++) expect(readSnapshot(bytes.slice(0, n), geom, 10)).toBeNull()
    expect(readSnapshot(bytes, geom, 9).players).toHaveLength(9) // one more than this computer has been told of
    expect(readSnapshot(bytes, geom, 11).players[10]).toMatchObject({ alive: false }) // from before the last one came
    const source = { rng: 11 }
    for (let i = 0; i < 3000; i++) {
      const bad = bytes.slice()
      for (let k = 0; k < 4; k++) bad[randomInt(source, bad.length)] = randomInt(source, 256)
      const s = readSnapshot(bad, geom, 10)
      if (s) for (const p of [s.me, ...s.players]) expect(p.x >= 0 && p.x <= 1920 && p.y >= 0 && p.y <= 1080).toBe(true)
    }
    expect(readInputs(new Uint8Array([2, 1, 0, 0, 0, 1, 0, 200]))).toBeNull()
  })

  it('drop events that are not what they should be', () => {
    const state = createState({ level, players })
    const good = { type: 'eliminated', playerId: 'p1', by: null, cause: null, x: 1, y: 2 }
    expect(cleanEvents([
      good, null, 7, { type: 'constructor' }, { type: 'toString' }, { ...good, playerId: 'nobody' }, { ...good, x: '1' },
      { type: 'door', door: 99, open: true }, { type: 'shot', playerId: 'p1', bullet: null }, { type: 'pickup', kind: '__proto__', amount: 1, playerId: 'p1', x: 1, y: 1 },
      { type: 'over', winnerId: 'p1', table: [] },
    ], state)).toEqual([good])
    expect(cleanEvents('nonsense', state)).toEqual([])
  })
})

describe('a room', () => {
  it('lets people in, gives everybody a different name and colour, and says who leaves', () => {
    const net = createNetwork(HOME)
    const { room, guests } = openRoom(net, 3, makeLevel(), { name: 'You' })
    expect(room.members().map((m) => m.name)).toEqual(['Ann', 'Player 2', 'Player 3', 'Player 4'])
    expect(new Set(room.members().map((m) => m.color)).size).toBe(4)
    expect(guests[2].members).toEqual(room.members())
    guests[0].room.leave()
    settle(net)
    expect(room.members()).toHaveLength(3)
    expect(guests[2].members).toHaveLength(3)
    room.close()
    settle(net)
    expect(guests.map((g) => g.end)).toEqual([null, 'gone', 'gone'])
  })

  it('takes at most ten, all on the same version', () => {
    const net = createNetwork()
    const { room, guests } = openRoom(net, 10)
    expect(room.members()).toHaveLength(10)
    expect(guests.map((g) => g.end).filter(Boolean)).toEqual(['full'])
    expect(openRoom(createNetwork(), 1, makeLevel(), { version: '2' }).guests[0].end).toBe('version')
  })

  it('does not take the same handle twice, until it has left', () => {
    const net = createNetwork()
    const room = createHostRoom({ version: '1', name: 'Ann', handle: 'Ann_1', level: makeLevel(), onChange: () => {} })
    const join = (handle) => {
      const [near, far] = net.connect()
      const g = { end: null }
      room.connect(far)
      g.room = joinHostRoom(near, { version: '1', name: 'Same', handle, onRoom() {}, onStart() {}, onEnd: (reason) => { g.end = reason } })
      settle(net)
      return g
    }
    const first = join('Ben_2')
    // Capitals make no difference, and neither does being the host. Without a handle, or with nonsense, a name may be shared.
    expect(['BEN_2', 'ann_1', null, null, 7, 'no spaces'].map((handle) => join(handle).end)).toEqual(['twice', 'twice', null, null, null, null])
    expect(first.end).toBe(null)
    expect(room.members()).toHaveLength(6)
    first.room.leave()
    settle(net)
    expect(join('ben_2').end).toBe(null)
    expect(room.members()).toHaveLength(6)
  })

  it('tidies names, and fills up with bots only as far as ten', () => {
    const net = createNetwork()
    const { room } = openRoom(net, 2, makeLevel(), { name: '  a\u0000\u202eb   c-far-too-long-name' })
    expect(room.members()[1].name).toBe('a b c-far-to')
    expect(room.members()[2].name).not.toBe(room.members()[1].name)
    expect(room.start({ bots: 9, difficulty: 'easy', seed: 1 }).players).toHaveLength(10)
  })

  it('needs two to start, and refuses a broken level', () => {
    expect(openRoom(createNetwork(), 0).room.start({ bots: 0, difficulty: 'easy', seed: 1 })).toBeNull()
    expect(openRoom(createNetwork(), 1, { nonsense: true }).guests[0].end).toBe('level')
  })

  it('does not miss a round that starts while the level is still being checked', () => {
    const net = createNetwork(HOME)
    let finish = null
    const { room, guests } = openRoom(net, 1, makeLevel(), { checkLevel: (text, done) => { finish = () => done(parseLevel(text)) } })
    const { transport } = room.start({ bots: 0, difficulty: 'easy', seed: 1 })
    play(net, transport, guests, 30)
    expect(guests[0].rounds).toHaveLength(0)
    finish()
    play(net, transport, guests, 30)
    expect(guests[0].rounds).toHaveLength(1)
    expect(guests[0].members).toHaveLength(2)
  })

  it('says how good the bots are, for the points, and takes nonsense for easy ones', () => {
    const net = createNetwork(HOME)
    const { room, guests } = openRoom(net, 1)
    const { transport } = room.start({ bots: 2, difficulty: 'hard', seed: 1 })
    play(net, transport, guests, 30)
    expect(guests[0].rounds[0].players.map((p) => p.bot)).toEqual([undefined, undefined, 'hard', 'hard'])
    const again = room.start({ bots: 1, difficulty: { toString: 'x' }, seed: 1 })
    play(net, again.transport, guests, 30)
    expect(guests[0].rounds[1].players[2].bot).toBe('easy')
  })

  it('can change arenas between rounds, even while the new one is being checked', () => {
    const net = createNetwork(HOME)
    const names = []
    const waiting = []
    const { room, guests } = openRoom(net, 1, makeLevel(), {
      onLevel: (level) => names.push(level.name),
      checkLevel: (text, done) => waiting.push(() => done(parseLevel(text))),
    })
    waiting.shift()()
    room.setLevel({ ...makeLevel(), name: 'Second' })
    room.setLevel({ ...makeLevel(), name: 'Third' })
    const { transport } = room.start({ bots: 0, difficulty: 'easy', seed: 1 })
    play(net, transport, guests, 30)
    expect(guests[0].rounds).toHaveLength(0)
    waiting.shift()()
    waiting.shift()()
    play(net, transport, guests, 30)
    expect(names).toEqual(['Test', 'Second', 'Third'])
    expect(guests[0].transport.state.level.name).toBe('Third')
    room.setLevel({ nonsense: true })
    settle(net)
    waiting.shift()()
    expect(guests[0].end).toBe('level')
  })

  it('ignores nonsense from a connection', () => {
    const net = createNetwork()
    const { room } = openRoom(net, 0)
    const [near, far] = net.connect()
    room.connect(far)
    for (const text of ['', '{', 'null', '[]', '{"t":"start"}', 5, 'x'.repeat(5000)]) near.send(text)
    near.sendFast(new Uint8Array(3))
    settle(net)
    expect(room.members()).toHaveLength(1)
  })
})

describe('joining while a round goes on', () => {
  const guest = (net, room, changes = {}) => {
    const [near, far] = net.connect()
    const g = { rounds: [], playing: null, end: null }
    room.connect(far)
    g.room = joinHostRoom(near, {
      version: '1', name: 'Late',
      onRoom: (members, id, rules, playing) => Object.assign(g, { members, id, playing }),
      onStart: (round) => {
        g.rounds.push(round)
        g.transport = round.transport
        const { alive, x, y } = g.transport.state.players.find((p) => p.id === g.id)
        g.first = { alive, x, y }
      },
      onEnd: (reason) => { g.end = reason },
      ...changes,
    })
    return g
  }
  const begin = (conditions, { guests = 1, bots = 0, rules = { respawn: true, minutes: 3 } } = {}) => {
    const net = createNetwork(conditions)
    const opened = openRoom(net, guests)
    opened.room.setRules(rules)
    const { transport: host } = opened.room.start({ bots, difficulty: 'normal', seed: 4 })
    return { net, ...opened, host }
  }
  const tallies = ({ state }) => state.players.map(({ id, kills, deaths, credit, left }) => ({ id, kills, deaths, credit, left }))

  it.each([['near', HOME], ['far', FAR], ['held up', { delay: 5, jitter: 2, loss: 0.02, hold: 24, every: 300 }]])('lets somebody into a timed game, the same for everybody (%s)', (_, conditions) => {
    const { net, room, guests, host } = begin(conditions, { bots: 2 })
    play(net, host, guests, 1200)
    const late = guest(net, room)
    const all = [...guests, late]
    const seen = play(net, host, all, 900)
    expect(late.rounds).toHaveLength(1)
    expect(late.first).toMatchObject({ alive: true }) // no waiting, and seen from where they start
    const arrived = seen.host.find((e) => e.type === 'respawn' && e.playerId === 'p3')
    expect(Math.abs(late.first.x - arrived.x) + Math.abs(late.first.y - arrived.y)).toBeLessThan(2)
    const ids = ['p1', 'p2', 'bot1', 'bot2', 'p3']
    for (const t of [host, guests[0].transport, late.transport]) expect(t.state.players.map((p) => p.id)).toEqual(ids)
    expect(seen.host.filter((e) => e.type === 'enter')).toMatchObject([{ player: { id: 'p3', name: 'Late' } }])
    expect(seen.guests[0].filter((e) => e.type === 'enter')).toHaveLength(1)
    expect(seen.guests[0].filter((e) => e.type === 'respawn' && e.playerId === 'p3').length).toBeGreaterThan(0)
    expect(new Set(host.state.players.map((p) => p.color)).size).toBe(5)
    expect(late.transport.state.endTick).toBe(host.state.endTick)
    // They can play: keys have an effect.
    const me = host.state.players[4]
    Object.assign(me, { alive: true, health: 100, x: 600, y: FLOOR, safe: 500 })
    play(net, host, all, 60, { keys: () => press('right') })
    expect(me.x).toBeGreaterThan(650)
    // And the sums are the same everywhere when the time is up.
    play(net, host, all, host.state.endTick - host.state.tick + 200)
    expect(host.state.phase).toBe('over')
    for (const g of all) {
      expect(g.transport.state.phase).toBe('over')
      expect(tallies(g.transport)).toEqual(tallies(host))
      expect(g.transport.state.players.map((p) => p.place)).toEqual(host.state.players.map((p) => p.place))
    }
    expect(late.playing).toBe(false)
  })

  it('makes a bot give up its place when the round is full, and never goes over ten', () => {
    const { net, room, guests, host } = begin(HOME, { bots: 8 })
    play(net, host, guests, 200)
    const late = guest(net, room)
    play(net, host, [...guests, late], 300)
    const here = () => host.state.players.filter((p) => !p.left)
    expect(here()).toHaveLength(10)
    expect(here().map((p) => p.id)).toContain('p3')
    expect(new Set(here().map((p) => p.color)).size).toBe(10)
    expect(late.transport.state.players.filter((p) => p.left)).toHaveLength(1)
  })

  it('goes on when only the host is left, and can begin with the host alone', () => {
    const { net, room, host } = begin(HOME, { guests: 0 })
    play(net, host, [], 300)
    const late = guest(net, room)
    play(net, host, [late], 400)
    expect(late.transport.state.players).toHaveLength(2)
    late.room.leave()
    play(net, host, [], 400)
    expect(host.state).toMatchObject({ phase: 'playing' })
    const another = guest(net, room)
    play(net, host, [another], 400)
    expect(another.transport.state.players.map((p) => p.left)).toEqual([false, true, false])
  })

  it('makes them wait for the next round when the last one standing wins', () => {
    const { net, room, guests, host } = begin(HOME, { rules: { respawn: false } })
    play(net, host, guests, 200)
    const late = guest(net, room)
    play(net, host, [...guests, late], 200)
    expect(late).toMatchObject({ rounds: [], playing: true })
    expect(host.state.players).toHaveLength(2)
    guests[0].room.leave()
    play(net, host, [late], 100)
    expect(host.state.phase).toBe('over')
    expect(late.playing).toBe(false)
    const next = room.start({ bots: 0, difficulty: 'easy', seed: 5 })
    play(net, next.transport, [late], 200)
    expect(late.rounds).toHaveLength(1)
  })

  it('waits until their arena is ready, and lets nobody in twice', () => {
    const { net, room, guests, host } = begin(HOME)
    let ready = null
    const late = guest(net, room, { onLevel: () => ({ then: (done) => { ready = done } }) })
    play(net, host, [...guests, late], 300)
    expect(host.state.players).toHaveLength(2)
    ready()
    ready()
    play(net, host, [...guests, late], 300)
    expect(host.state.players).toHaveLength(3)
    expect(late.rounds).toHaveLength(1)
  })
})

describe('a round over the internet', () => {
  const setUp = (conditions, guests = 1, bots = 0, level = undefined) => {
    const net = createNetwork(conditions)
    const { room, guests: list } = openRoom(net, guests, level)
    const { transport: host } = room.start({ bots, difficulty: 'normal', seed: 4 })
    for (const kind of Object.keys(host.state.itemTimers)) host.state.itemTimers[kind] = Infinity
    for (const p of host.state.players) Object.assign(p, { ammo: AMMO, gun: 'gun' })
    return { net, room, host, guests: list, me: () => list[0].transport.state.players.find((p) => p.id === list[0].id) }
  }

  it.each([['near', HOME], ['far', FAR]])('acts on your keys at once and agrees with the referee (%s)', (_, conditions) => {
    const { net, host, guests, me } = setUp(conditions, 1, 0, loadBuiltInLevel())
    const truth = new Map()
    const wrong = []
    const source = { rng: 21 }
    let now = emptyInput()
    play(net, host, guests, 2400, {
      keys: (i) => {
        if (i % 15 === 0) now = { ...emptyInput(), left: randomInt(source, 2) === 0, right: randomInt(source, 2) === 0, jump: randomInt(source, 4) === 0, down: randomInt(source, 6) === 0 }
        return now
      },
      each: (i) => {
        const p = host.state.players[1]
        truth.set(host.state.tick, { x: p.x, y: p.y })
        const { state } = guests[0].transport ?? {}
        if (i > 500) wrong.push({ tick: state.tick, x: me().x, y: me().y })
        if (i > 500) expect(state.tick).toBeGreaterThan(host.state.tick)
      },
    })
    const off = wrong.filter((w) => truth.has(w.tick)).map((w) => Math.abs(w.x - truth.get(w.tick).x) + Math.abs(w.y - truth.get(w.tick).y)).sort((a, b) => a - b)
    expect(off.length).toBeGreaterThan(1500)
    expect(off[Math.floor(off.length / 2)]).toBeLessThan(0.01)
    expect(off[Math.floor(off.length * 0.9)]).toBeLessThan(6)
  })

  it('takes you through a portal at once, and shows others go through without gliding', () => {
    const { net, host, guests, me } = setUp(FAR, 1, 0, makeLevel([{ type: 'platform', x: 1620, y: FLOOR - 400, w: 300, h: 20 }, { type: 'portal', x: 0, y: FLOOR, pair: 1 }, { type: 'portal', x: 1920, y: FLOOR - 400, pair: 1 }]))
    const [other, you] = host.state.players
    const start = () => { Object.assign(you, { x: 300, y: FLOOR }); Object.assign(other, { x: 200, y: FLOOR }) }
    start()
    let arrived = 0
    const between = []
    const seen = play(net, host, guests, 900, {
      hostKeys: (i) => press(...(i > 300 && other.y === FLOOR ? ['left'] : [])),
      keys: (i) => press(...(i > 300 && you.y === FLOOR ? ['left'] : [])),
      each: () => {
        if (!guests[0].transport) return
        const p = guests[0].transport.state.players[0]
        if (p.y < FLOOR - 1 && p.y > FLOOR - 399) between.push(p.y)
        if (!arrived && me().y < FLOOR - 300) arrived = guests[0].transport.state.tick
      },
    })
    const portals = (events, id) => events.filter((e) => e.type === 'portal' && e.playerId === id)
    expect(arrived).toBeGreaterThan(0)
    expect(between).toEqual([])
    for (const { id } of [other, you]) {
      expect(portals(seen.host, id).length).toBeGreaterThan(0)
      expect(portals(seen.guests[0], id)).toHaveLength(portals(seen.host, id).length)
    }
    expect(me().y).toBeCloseTo(you.y, 1)
  })

  it('shows other players moving smoothly, about 100 ms behind', () => {
    const { net, host, guests } = setUp(HOME)
    const xs = []
    play(net, host, guests, 900, {
      hostKeys: (i) => press(i % 300 < 150 ? 'right' : 'left'),
      each: (i) => { if (i > 400) xs.push(guests[0].transport.state.players[0].x) },
    })
    const jumps = xs.slice(1).map((x, i) => Math.abs(x - xs[i]))
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(200)
    expect(Math.max(...jumps)).toBeLessThan(8) // two steps' worth, when catching up
  })

  const MOBILE = { delay: 5, jitter: 2, loss: 0.02 }
  it.each([
    ['home', HOME], ['far', FAR],
    ['mobile, held up 0.2 s', { ...MOBILE, hold: 12, every: 120 }],
    ['mobile, held up 0.4 s', { ...MOBILE, hold: 24, every: 300 }],
    ['mobile, held up 0.4 s, old updates left out', { ...MOBILE, hold: 24, every: 300, few: true }],
    ['far relay, held up 0.2 s', { ...MOBILE, delay: 9, jitter: 3, hold: 12, every: 120 }],
  ])('has no jerks on an uneven connection (%s)', (_, conditions) => {
    const { net, host, guests } = setUp(conditions)
    const source = { rng: 8 }
    const walk = () => press(...[['left'], ['left', 'jump'], [], ['right'], ['right', 'jump']][randomInt(source, 5)])
    let [theirs, mine] = [walk(), walk()]
    const jerks = [0, 0]
    let [clockJumps, steps] = [0, 0]
    let before = null
    play(net, host, guests, 5400, {
      hostKeys: (i) => { if (i % 30 === 0) theirs = walk(); return theirs },
      keys: (i) => { if (i % 30 === 11) mine = walk(); return mine },
      each: (i) => {
        const { state } = guests[0].transport ?? {}
        if (!state) return
        const now = { tick: state.tick, xs: state.players.map((p) => p.x) }
        // Several steps may have been played since; more than two is a jump.
        const played = now.tick - before?.tick
        if (i > 600) {
          steps++
          if (played < 0 || played > 2) clockJumps++
          else now.xs.forEach((x, k) => { if (Math.abs(x - before.xs[k]) > CONFIG.player.speed * (played + 1)) jerks[k]++ })
        }
        before = now
      },
    })
    const seconds = steps / CONFIG.stepsPerSecond
    expect(jerks[0] / seconds, 'others').toBeLessThan(0.05)
    expect(jerks[1] / seconds, 'you').toBeLessThan(0.05)
    expect(clockJumps / (seconds / 60), 'clock').toBeLessThan(1)
    const { uneven, late } = guests[0].transport.connection
    if (conditions.hold) expect(uneven).toBeGreaterThan(conditions.hold / 3)
    else expect(uneven).toBeLessThan(6)
    expect(late).toBeLessThan(0.1)
  })

  it('keeps shots, hits, knockouts and the result the same for everybody', () => {
    const { net, host, guests, me } = setUp(FAR)
    const [a, b] = host.state.players
    Object.assign(a, { x: 900, y: FLOOR, facing: -1, health: 100 })
    Object.assign(b, { x: 600, y: FLOOR, facing: 1 })
    let instant = true
    const seen = play(net, host, guests, 1300, {
      keys: (i) => press(...(i > 260 ? ['shoot'] : [])),
      each: (i) => { if (i === 265) instant = guests[0].transport.state.bullets.length > 0 || me().ammo < 20 },
    })
    expect(instant, 'your own shot shows at once').toBe(true)
    const [mine] = seen.guests
    expect(host.state.phase).toBe('over')
    expect(host.state.winnerId).toBe('p2')
    const count = (events, type) => events.filter((e) => e.type === type).length
    expect(count(mine, 'hit')).toBe(count(seen.host, 'hit'))
    expect(Math.abs(count(mine, 'shot') - count(seen.host, 'shot'))).toBeLessThanOrEqual(1)
    const { state } = guests[0].transport
    expect(state).toMatchObject({ phase: 'over', winnerId: 'p2', bullets: [] })
    for (const key of ['place', 'kills', 'shots', 'hits', 'alive']) {
      expect(state.players.map((p) => p[key])).toEqual(host.state.players.map((p) => p[key]))
    }
  })

  // A joiner far away, facing the host's gun or grenade.
  const faceToFace = (conditions, apart = 400) => {
    const game = setUp(conditions)
    const [a, b] = game.host.state.players
    Object.assign(a, { x: 300, y: FLOOR, facing: 1, grenades: 4 })
    Object.assign(b, { x: 300 + apart, y: FLOOR, facing: -1, grenades: 4 })
    return game
  }

  it.each([['near', HOME], ['far', FAR], ['very far', { delay: 11, jitter: 3, loss: 0.02 }]])('lets you jump over the bullets you see, which fly at their real speed (%s)', (_, conditions) => {
    const { net, host, guests } = faceToFace(conditions)
    const speeds = []
    const last = new Map()
    const run = (jumping) => play(net, host, guests, 1200, {
      hostKeys: (i) => press(...(i > 260 && i % 60 < 2 ? ['shoot'] : [])),
      keys: () => {
        const { state } = guests[0].transport
        const you = state.players[1]
        for (const b of state.bullets) {
          if (last.has(b.id)) speeds.push((b.x - last.get(b.id).x) / Math.max(1, state.tick - last.get(b.id).tick))
          last.set(b.id, { x: b.x, tick: state.tick })
        }
        return press(...(jumping && state.bullets.some((s) => s.vx > 0 && you.x - s.x > 0 && you.x - s.x < 100) ? ['jump'] : []))
      },
    })
    const seen = run(true)
    expect(seen.host.filter((e) => e.type === 'shot').length).toBeGreaterThan(10)
    expect(seen.host.filter((e) => e.type === 'hit')).toHaveLength(0)
    speeds.sort((x, y) => x - y)
    expect(speeds.length).toBeGreaterThan(300)
    expect(speeds[Math.floor(speeds.length * 0.05)]).toBeGreaterThan(CONFIG.gun.bulletSpeed * 0.85)
    expect(speeds[Math.floor(speeds.length * 0.95)]).toBeLessThan(CONFIG.gun.bulletSpeed * 1.15)
    // Standing still, the same shots hit.
    host.state.players[0].ammo = 60
    expect(run(false).host.filter((e) => e.type === 'hit').length).toBeGreaterThan(10)
  })

  it.each([['near', HOME], ['far', FAR]])('shows grenades, yours and theirs, for their whole flight (%s)', (_, conditions) => {
    for (const thrower of [0, 1]) {
      const { net, host, guests } = faceToFace(conditions, 1200)
      let flying = 0
      let first = null
      let pressed = null
      const hold = (i) => press(...(i > 300 ? ['throw'] : []))
      const seen = play(net, host, guests, 600, {
        hostKeys: thrower ? undefined : hold,
        keys: thrower ? hold : undefined,
        each: (i) => {
          if (i === 301) pressed = guests[0].transport.state.tick
          if (!guests[0].transport?.state.grenades.length) return
          flying++
          first ??= guests[0].transport.state.tick
        },
      })
      expect(flying).toBeGreaterThan(CONFIG.grenade.fuse * 0.9)
      expect(flying).toBeLessThan(CONFIG.grenade.fuse * 1.1)
      if (thrower) expect(first - pressed, 'your own shows at once').toBeLessThan(3)
      expect(seen.guests[0].filter((e) => e.type === 'explosion')).toHaveLength(1)
      expect(seen.guests[0].filter((e) => e.type === 'throw')).toHaveLength(1)
      expect(guests[0].transport.state.players[1].grenades).toBe(host.state.players[1].grenades)
    }
  })

  it('lets you run from the grenade you see', () => {
    const { net, host, guests } = faceToFace(FAR, 330)
    const seen = play(net, host, guests, 700, {
      hostKeys: (i) => press(...(i > 300 ? ['throw'] : [])),
      keys: () => {
        const { state } = guests[0].transport
        // Starts with just enough time to get clear of the blast it sees.
        return press(...(state.grenades.some((g) => g.fuse < 60) ? ['right'] : []))
      },
    })
    expect(seen.host.filter((e) => e.type === 'explosion')).toHaveLength(1)
    expect(host.state.players[1].health).toBe(100)
  })

  it.each([['near', HOME], ['far', FAR]])('shows your own rocket at once, and one explosion for each, where the referee has it (%s)', (_, conditions) => {
    for (const [shooter, wall] of [[0, false], [1, false], [0, true], [1, true]]) {
      const { net, host, guests } = setUp(conditions, 1, 0, makeLevel(wall ? [{ type: 'door', x: 900, y: FLOOR - 160, h: 160, open: false }] : []))
      host.state.players.forEach((p, i) => Object.assign(p, { x: i === shooter ? 300 : wall ? 1300 : 800, y: FLOOR, facing: 1, bazookaRounds: 1, gun: 'bazooka' }))
      let pressed = null
      let first = null
      const hold = (i) => press(...(i > 300 ? ['shoot'] : []))
      const seen = play(net, host, guests, 520, {
        hostKeys: shooter ? undefined : hold,
        keys: shooter ? hold : undefined,
        each: (i) => {
          const { state } = guests[0].transport ?? {}
          if (!state) return
          if (i === 301) pressed = state.tick
          if (state.bullets.some((b) => b.gun === 'bazooka')) first ??= state.tick
        },
      })
      if (shooter) expect(first - pressed).toBeLessThan(3)
      const [there, here] = [seen.host, seen.guests[0]].map((events) => events.filter((e) => e.type === 'explosion'))
      expect(there).toHaveLength(1)
      expect(here).toHaveLength(1)
      expect(Math.abs(here[0].x - there[0].x)).toBeLessThan(3)
      expect(host.state.players[1 - shooter].alive).toBe(wall)
      expect(guests[0].transport.state.players[1 - shooter].alive).toBe(wall)
    }
  })

  it('shows your own stab at once, and only once', () => {
    const { net, host, guests } = setUp(FAR)
    host.state.players.forEach((p, i) => Object.assign(p, { x: 600 - i * 32, y: FLOOR, facing: 1, ammo: 0, gun: 'knife' }))
    let pressed = null
    let first = null
    const seen = play(net, host, guests, 420, {
      keys: (i) => press(...(i > 300 && i < 306 ? ['shoot'] : [])),
      each: (i) => { if (i === 301) pressed = guests[0].transport.state.tick },
    })
    first = seen.guests[0].filter((e) => e.type === 'stab')
    expect(pressed).not.toBeNull()
    expect(first).toHaveLength(1)
    expect(host.state.players[0].health).toBe(80)
    expect(guests[0].transport.state.players[0].health).toBe(80)
  })

  it('switches guns at once, and agrees with the referee about what is fired and left', () => {
    const { net, host, guests, me } = setUp(FAR)
    Object.assign(host.state.players[0], { x: 1500, y: FLOOR })
    Object.assign(host.state.players[1], { x: 300, y: FLOOR, facing: 1, shotgunRounds: 2, machineGunRounds: 10 })
    let shown = null
    const seen = play(net, host, guests, 900, {
      keys: (i) => press(...(i >= 300 && i < 310 ? ['swap'] : []), ...(i >= 320 && i < 400 ? ['shoot'] : []), ...(i >= 500 && i < 510 ? ['swap'] : []), ...(i >= 520 && i < 620 ? ['shoot'] : [])),
      each: (i) => { if (i === 302) shown = me().gun },
    })
    expect(shown).toBe('machineGun')
    const fired = (events) => events.filter((e) => e.type === 'shot').map((e) => e.bullet.gun)
    expect(fired(seen.guests[0])).toEqual(fired(seen.host))
    expect(fired(seen.host).filter((g) => g === 'machineGun')).toHaveLength(10)
    for (const key of ['ammo', 'machineGunRounds', 'shotgunRounds', 'gun']) expect(me()[key]).toBe(host.state.players[1][key])
  })

  it('takes a weapon tapped in the display in hand, on both sides', () => {
    const { net, host, guests, me } = setUp(FAR)
    Object.assign(host.state.players[1], { machineGunRounds: 5, sniperRounds: 1, shotgunRounds: 2, bazookaRounds: 1 })
    const picks = { 300: 'bazooka', 420: 'machineGun', 540: 'knife', 660: 'shotgun' }
    const seen = []
    play(net, host, guests, 780, {
      keys: (i) => {
        if (picks[i]) chooseWeapon(picks[i])
        return me() ? readChoice(press(), me()) : press()
      },
      each: (i) => { if (picks[i - 110]) seen.push([picks[i - 110], weapon(me()), weapon(host.state.players[1])]) },
    })
    expect(seen).toEqual(Object.values(picks).map((name) => [name, name, name]))
  })

  it('opens a door for you at once, with one sound', () => {
    const { net, host, guests } = setUp(FAR, 1, 0, makeLevel([{ type: 'door', x: 600, y: FLOOR - 160, h: 160, open: false }]))
    Object.assign(host.state.players[1], { x: 580, y: FLOOR })
    let pressed = null
    let opened = null
    let furthest = 0
    const seen = play(net, host, guests, 500, {
      keys: (i) => press('right', ...(i >= 300 ? ['interact'] : [])),
      each: (i) => {
        const state = guests[0].transport?.state
        if (i === 300) pressed = state.tick
        if (state?.doors[0]) opened ??= state.tick
        if (opened) furthest = Math.max(furthest, Math.abs(state.players[1].x - host.state.players[1].x))
      },
    })
    expect(opened - pressed).toBeLessThan(3)
    expect(seen.guests[0].filter((e) => e.type === 'door' && e.open)).toHaveLength(1)
    expect(host.state.players[1].x).toBeGreaterThan(700)
    expect(furthest).toBeLessThan(80) // running ahead, never thrown back to the door
  })

  it('does not fall behind for long when the referee stutters or the connection hiccups', () => {
    const { net, host, guests } = setUp(HOME)
    const ahead = []
    const spare = { n: 0 }
    for (let i = 0; i < 3600; i++) {
      net.delay = i % 200 < 12 ? 20 : HOME.delay
      if (i < 300 || i % 300 >= 30) host.advance() // half a second lost every five
      net.deliver()
      const { transport } = guests[0]
      if (!transport) continue
      for (spare.n += transport.rate; spare.n >= 1; spare.n--) transport.advance()
      if (i > 600) ahead.push(transport.state.tick - host.state.tick)
    }
    ahead.sort((a, b) => a - b)
    expect(ahead[Math.floor(ahead.length / 2)]).toBeLessThan(18)
    expect(ahead[Math.floor(ahead.length * 0.8)]).toBeLessThan(30)
  })

  it('goes on when somebody leaves, and ends when one is left', () => {
    const { net, host, guests } = setUp(HOME, 2)
    play(net, host, guests, 300)
    guests[1].room.leave()
    play(net, host, [guests[0]], 60)
    expect(guests[0].transport.state.players.find((p) => p.id === guests[1].id).alive).toBe(false)
    expect(host.state.phase).toBe('playing')
    guests[0].room.leave()
    play(net, host, [], 60)
    expect(host.state).toMatchObject({ phase: 'over', winnerId: 'p1' })
  })

  it('waits through a break in the connection, lets go of the keys and then catches up', () => {
    const { net, host, guests, me } = setUp(HOME)
    play(net, host, guests, 400, { keys: () => press('right') })
    net.loss = 1
    play(net, host, guests, 60, { keys: () => press('right') })
    expect(host.state.players[1].vx).toBe(0)
    play(net, host, guests, 140, { keys: () => press('right') })
    expect(guests[0].transport.stalled).toBe(true)
    net.loss = 0.02
    play(net, host, guests, 300)
    expect(guests[0].transport.stalled).toBe(false)
    expect(guests[0].transport.state.tick - host.state.tick).toBeLessThan(25)
    expect(Math.abs(me().x - host.state.players[1].x)).toBeLessThan(1)
  })

  it.each([['near', HOME], ['far', FAR], ['held up', { ...FAR, hold: 24, every: 200 }]])('brings people back, and everybody agrees on the score (%s)', (_, conditions) => {
    const net = createNetwork(conditions)
    const { room, guests } = openRoom(net, 2)
    room.setRules({ respawn: true })
    settle(net)
    const { transport: host } = room.start({ bots: 3, difficulty: 'hard', seed: 4 })
    const mine = () => guests[0].transport.state.players.find((p) => p.id === guests[0].id)
    let glides = 0
    let recent = 0
    let last = null
    let [apart, longest, comebacks] = [0, 0, 0]
    const seen = play(net, host, guests, 5400, {
      keys: (i) => press(...(i % 240 < 120 ? ['left'] : ['right']), ...(i % 40 < 3 ? ['shoot'] : [])),
      each: () => {
        if (!guests[0].transport) return
        const { x, y, alive } = mine()
        // Never drawn on the way from where they were knocked out to where they come back. At other times a long
        // break in the connection may put them right at once.
        const p = host.state.players.find((other) => other.id === guests[0].id)
        recent = p.safe || !p.alive ? 90 : recent - 1
        if (recent > 0 && last?.alive && alive && Math.abs(x - last.x) + Math.abs(y - last.y) > 40) glides++
        if (last && !last.alive && alive) comebacks++
        last = { x, y, alive }
        // Knocked out and back in the game at nearly the same time as the referee says
        apart = alive === host.state.players.find((p) => p.id === guests[0].id).alive ? 0 : apart + 1
        longest = Math.max(longest, apart)
      },
    })
    expect(comebacks).toBeGreaterThan(0)
    expect(longest).toBeLessThan(40)
    expect(seen.host.filter((e) => e.type === 'respawn').length).toBeGreaterThan(5)
    expect(glides).toBe(0)
    play(net, host, guests, 200)
    const tally = (state) => state.players.map(({ id, kills, deaths, credit }) => ({ id, kills, deaths, credit }))
    host.end()
    play(net, host, guests, 200)
    for (const g of guests) {
      expect(g.transport.state).toMatchObject({ phase: 'over', winnerId: host.state.winnerId })
      expect(tally(g.transport.state)).toEqual(tally(host.state))
    }
    // The same without the final table, from the events alone
    const counted = seen.host.filter((e) => e.type === 'eliminated').length
    for (const list of seen.guests) expect(Math.abs(list.filter((e) => e.type === 'eliminated').length - counted)).toBeLessThan(3)
  })

  it.each([['near', HOME], ['far', FAR]])('ends for everybody when the time is up (%s)', (_, conditions) => {
    const net = createNetwork(conditions)
    const { room, guests } = openRoom(net, 2)
    room.setRules({ respawn: true, minutes: 1 })
    settle(net)
    const { transport: host } = room.start({ bots: 2, difficulty: 'easy', seed: 4 })
    play(net, host, guests, 1200)
    for (const g of guests) expect(Math.abs(secondsLeft(g.transport.state) - secondsLeft(host.state))).toBeLessThan(2)
    play(net, host, guests, 3600 + 180 - 1200 - 10)
    expect(host.state.phase).toBe('playing')
    play(net, host, guests, 120)
    for (const { state } of [host, ...guests.map((g) => g.transport)]) expect(state).toMatchObject({ phase: 'over', winnerId: host.state.winnerId })
  })

  // Every grenade comes from a press of the player's own, however bad the connection.
  it.each([
    ['held all the time', () => true],
    ['tapped', (i) => i % 97 === 0],
    ['pressed for a while', (i) => i % 110 < 25],
  ])('never throws a grenade by itself after a break (%s)', (_, pressed) => {
    for (const conditions of [HOME, FAR, { ...FAR, hold: 45, every: 150 }, { ...FAR, hold: 110, every: 300 }]) {
      for (const seed of [1, 2, 3]) {
        const { net, host, guests } = setUp({ ...conditions, seed })
        let presses = 0
        let was = false
        let throws = 0
        const you = host.state.players[1]
        you.grenades = 3
        play(net, host, guests, 1500, {
          keys: (i) => {
            const now = i > 200 && pressed(i)
            if (now && !was) presses++
            was = now
            return press(...(now ? ['throw'] : []))
          },
          each: () => {
            throws += 3 - you.grenades
            you.grenades = 3
            for (const p of host.state.players) Object.assign(p, { health: 100 })
            host.state.grenades = []
            // Never more than there were presses, and none left over for later.
            expect(throws).toBeLessThanOrEqual(presses)
          },
        })
        expect(presses).toBeGreaterThan(0)
        if (!conditions.hold) expect(throws).toBe(presses)
      }
    }
  })

  it('plays a full round with bots, with nobody drawn inside a wall, and then another', () => {
    const { net, room, host, guests, me } = setUp(HOME, 1, 8, loadBuiltInLevel())
    const { solids } = getGeometry(host.state.level)
    let inside = 0
    play(net, host, guests, 3600, {
      keys: (i) => press(i % 400 < 200 ? 'right' : 'left', ...(i % 90 < 5 ? ['jump'] : []), 'shoot'),
      each: () => {
        if (!guests[0].transport) return
        const p = me()
        if (p.alive && solids.some((s) => p.x > s.x && p.x < s.x + s.w && p.y - 5 > s.y + 3 && p.y - 5 < s.y + s.h && bodyOverlaps(s, p.x, p.y, bodyHeight(p)))) inside++
      },
    })
    expect(inside).toBeLessThan(10)
    expect(guests[0].transport.state.players.map((p) => p.alive)).toEqual(host.state.players.map((p) => p.alive))
    const again = room.start({ bots: 2, difficulty: 'easy', seed: 9 }).transport
    play(net, again, guests, 60)
    expect(guests[0].rounds).toHaveLength(2)
    expect(guests[0].transport.state.players).toHaveLength(4)
  })
})

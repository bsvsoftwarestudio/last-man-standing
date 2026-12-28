// What travels between computers, and the checks on what arrives. Nothing received is trusted:
// the read functions return a clean copy, or null.
import { CONFIG } from '../config.js'
import { getGeometry } from '../sim/collision.js'
import { SUPPORT } from '../sim/movement.js'
import { ITEM_KINDS } from '../sim/items.js'
import { GUNS, noRounds, ROUNDS, weapon, WEAPONS } from '../sim/weapons.js'

export const INPUTS_PER_MESSAGE = 20 // each message repeats recent inputs, in case one is lost
export const SNAPSHOT_EVERY = 2 // steps: 30 a second
export const NO_LEAD = -128
const SNAPSHOT = 1
const INPUTS = 2
const EVENT_LIST = 3
const MAX_EVENT_BYTES = 1100 // what fits in one network packet
const NONE = 255
const MAX_PICKUPS = 70 // 18 at the item points, and what up to 9 players leave behind
const { mostInRound } = CONFIG.match
const MAX_GRENADES = 40 // 10 players carrying 4 each
const buffer = new DataView(new ArrayBuffer(2048))

const clamp = (v, min, max) => Math.min(max, Math.max(min, Math.round(v)))

function writer() {
  let at = 0
  const put = (method, size) => (v) => {
    buffer[method](at, v)
    at += size
  }
  return {
    u8: put('setUint8', 1), i8: put('setInt8', 1), u16: put('setUint16', 2), u32: put('setUint32', 4),
    f32: put('setFloat32', 4), f64: put('setFloat64', 8),
    bits(list) {
      for (let i = 0; i < list.length; i += 8) {
        this.u8(list.slice(i, i + 8).reduce((byte, on, k) => byte | (on ? 1 << k : 0), 0))
      }
    },
    done: () => new Uint8Array(buffer.buffer.slice(0, at)),
  }
}

// Reading past the end throws, which the read functions below turn into null.
function reader(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let at = 0
  const get = (method, size) => () => {
    const v = view[method](at)
    at += size
    if (!Number.isFinite(v)) throw new RangeError('not a number')
    return v
  }
  return {
    u8: get('getUint8', 1), i8: get('getInt8', 1), u16: get('getUint16', 2), u32: get('getUint32', 4),
    f32: get('getFloat32', 4), f64: get('getFloat64', 8),
    bits(count) {
      const list = []
      for (let i = 0; i < count; i += 8) {
        const byte = this.u8()
        for (let k = 0; k < 8 && i + k < count; k++) list.push((byte & (1 << k)) !== 0)
      }
      return list
    },
    atEnd: () => at === view.byteLength,
  }
}

function attempt(read) {
  try {
    return read()
  } catch {
    return null
  }
}

// inputs: packed bytes, the last one being for step `tick`. delay: how many steps behind that this
// player sees the others.
export function writeInputs(round, tick, delay, inputs) {
  const w = writer()
  w.u8(INPUTS)
  w.u8(round)
  w.u32(tick)
  w.u8(clamp(delay, 0, 255))
  w.u8(inputs.length)
  for (const bits of inputs) w.u8(bits)
  return w.done()
}

export function readInputs(bytes) {
  return attempt(() => {
    const r = reader(bytes)
    if (r.u8() !== INPUTS) return null
    const message = { round: r.u8(), tick: r.u32(), delay: r.u8(), inputs: [] }
    const count = r.u8()
    if (count > INPUTS_PER_MESSAGE) return null
    for (let i = 0; i < count; i++) message.inputs.push(r.u8())
    return r.atEnd() ? message : null
  })
}

// Everything needed to draw the round, plus the exact movement state of the player it is for.
// lead: how many steps early that player's newest input arrived.
export function writeSnapshot(round, state, playerId, lead) {
  const w = writer()
  w.u8(SNAPSHOT)
  w.u8(round)
  w.u32(state.tick)
  w.i8(lead === NO_LEAD ? NO_LEAD : clamp(lead, -127, 127))
  w.u8(state.players.length)
  for (const p of state.players) {
    w.bits([p.alive, p.prone, p.grounded, p.facing > 0, p.safe > 0, p.left])
    if (p.left) continue
    w.u16(clamp(p.x * 16, 0, 65535))
    w.u16(clamp(p.y * 16, 0, 65535))
    w.i8(clamp(p.vx * 16, -127, 127))
    w.i8(clamp(p.vy * 8, -127, 127))
    w.u8(clamp(p.health, 0, 255))
    w.u8(clamp(p.legWounds * 2, 0, 255))
    for (const field of Object.values(ROUNDS)) w.u8(p[field])
    w.u8(WEAPONS.indexOf(weapon(p)))
    w.u8(p.support === SUPPORT.LIFT ? p.supportIndex : NONE)
  }
  w.bits(state.doors)
  w.bits(state.doorLocks.map((left) => left > 0))
  const pickups = state.pickups.slice(-MAX_PICKUPS)
  w.u8(pickups.length)
  for (const p of pickups) {
    w.u32(p.id)
    w.u8(ITEM_KINDS.indexOf(p.kind))
    w.u16(p.x)
    w.u16(p.y)
  }
  const grenades = state.grenades.slice(0, MAX_GRENADES)
  w.u8(grenades.length)
  for (const g of grenades) {
    w.u32(g.id)
    for (const key of ['x', 'y', 'vx', 'vy']) w.f32(g[key])
    w.u8(g.fuse)
  }
  const me = state.players.find((p) => p.id === playerId)
  for (const key of ['x', 'y', 'vx', 'vy']) w.f64(me[key])
  w.bits([me.jumpHeld, me.shootHeld, me.throwHeld, me.interactHeld, me.swapHeld])
  w.u8(WEAPONS.indexOf(me.gun))
  w.u8(me.support)
  w.u8(me.support === SUPPORT.LIFT || me.support === SUPPORT.SLOPE ? me.supportIndex : 0)
  w.u8(me.portal < 0 ? NONE : me.portal)
  w.u16(Math.min(65535, me.airTime))
  w.u8(me.jumpBuffer)
  w.u8(me.cooldown)
  w.u8(me.grenades)
  w.u16(Math.min(65535, me.shots))
  w.u16(Math.min(65535, me.hits))
  return w.done()
}

// What is known of somebody who is not there: gone, or not yet in this snapshot.
const absent = (left) => ({
  alive: false, prone: false, grounded: true, left, safe: 0, facing: 1, x: 0, y: 0, vx: 0, vy: 0, health: 0, legWounds: 0, ...noRounds(), gun: 'knife', lift: -1,
})

// People can join a round while it goes on, always at the end of the list. A snapshot may be from before the last
// of them came, or from before this computer has been told of them. This makes it fit the `count` known here.
export function fitPlayers(snapshot, count) {
  while (snapshot.players.length < count) snapshot.players.push(absent(false))
  snapshot.players.length = count
}

export function readSnapshot(bytes, geom, playerCount) {
  return attempt(() => {
    const r = reader(bytes)
    if (r.u8() !== SNAPSHOT) return null
    const s = { round: r.u8(), tick: r.u32(), lead: r.i8(), players: [], pickups: [], grenades: [] }
    const sent = r.u8()
    if (!sent || sent > mostInRound) return null
    const inside = (body) => {
      if (body.x < 0 || body.x > CONFIG.world.width || body.y < 0 || body.y > CONFIG.world.height) throw new RangeError('outside')
      return body
    }
    for (let i = 0; i < sent; i++) {
      const [alive, prone, grounded, right, safe, left] = r.bits(6)
      if (left) {
        s.players.push(absent(true))
        continue
      }
      s.players.push(inside({
        alive, prone, grounded, left, safe: Number(safe), facing: right ? 1 : -1,
        x: r.u16() / 16, y: r.u16() / 16, vx: r.i8() / 16, vy: r.i8() / 8,
        health: r.u8(), legWounds: r.u8() / 2, ...Object.fromEntries(Object.values(ROUNDS).map((field) => [field, r.u8()])), gun: WEAPONS[r.u8()] ?? 'knife', lift: r.u8(),
      }))
      if (!geom.lifts[s.players[i].lift]) s.players[i].lift = -1
    }
    s.doors = r.bits(geom.doors.length)
    s.doorLocks = r.bits(geom.doors.length).map(Number)
    for (let n = r.u8(); n > 0; n--) {
      const pickup = inside({ id: r.u32(), kind: ITEM_KINDS[r.u8()], x: r.u16(), y: r.u16() })
      if (!pickup.kind) return null
      s.pickups.push(pickup)
    }
    const grenades = r.u8()
    if (grenades > MAX_GRENADES) return null
    for (let i = 0; i < grenades; i++) {
      s.grenades.push(inside({ id: r.u32(), x: r.f32(), y: r.f32(), vx: r.f32(), vy: r.f32(), fuse: r.u8() }))
    }
    const me = inside({ x: r.f64(), y: r.f64(), vx: r.f64(), vy: r.f64() })
    ;[me.jumpHeld, me.shootHeld, me.throwHeld, me.interactHeld, me.swapHeld] = r.bits(5)
    me.gun = WEAPONS[r.u8()] ?? 'knife'
    me.support = r.u8()
    me.supportIndex = r.u8()
    if (me.support === SUPPORT.LIFT ? !geom.lifts[me.supportIndex] : me.support === SUPPORT.SLOPE ? !geom.slopes[me.supportIndex] : false) return null
    if (me.support !== SUPPORT.LIFT && me.support !== SUPPORT.SLOPE) me.supportIndex = -1
    me.portal = r.u8()
    if (!geom.portals[me.portal]) me.portal = -1
    Object.assign(me, { airTime: r.u16(), jumpBuffer: r.u8(), cooldown: r.u8(), grenades: r.u8(), shots: r.u16(), hits: r.u16() })
    s.me = me
    if (!r.atEnd()) return null
    fitPlayers(s, playerCount)
    return s
  })
}

// Events also go out on the fast channel, so that one lost message does not hold up the next.
// Returns null when there are too many for one packet.
export function writeEvents(text) {
  const words = new TextEncoder().encode(text)
  if (words.length >= MAX_EVENT_BYTES) return null
  const bytes = new Uint8Array(words.length + 1)
  bytes[0] = EVENT_LIST
  bytes.set(words, 1)
  return bytes
}

export function readEvents(bytes) {
  if (bytes[0] !== EVENT_LIST || bytes.length > MAX_EVENT_BYTES) return null
  const message = attempt(() => JSON.parse(new TextDecoder().decode(bytes.subarray(1))))
  return typeof message === 'object' ? message : null
}

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v)

// Events a player needs to be told of. Their own footsteps they work out themselves, a bullet's
// flight follows from the shot, and items are in the snapshots.
export function eventsFor(playerId, events) {
  return events.filter((e) => e.type in EVENTS && (e.type !== 'locked' || e.playerId === playerId))
}

// For each kind of event: the fields it must have, and what they may be.
const EVENTS = {
  shot: { playerId: 'player', bullet: 'bullet' },
  stab: { playerId: 'player' },
  throw: { playerId: 'player', grenadeId: 'number' },
  explosion: { playerId: 'player', x: 'number', y: 'number', grenadeId: 'number' },
  hit: { playerId: 'player', by: 'player?', damage: 'number', health: 'number', part: 'part', x: 'number', y: 'number', bulletId: 'number?' },
  pickup: { kind: 'item', amount: 'number', playerId: 'player', x: 'number', y: 'number' },
  eliminated: { playerId: 'player', by: 'player?', cause: 'cause', x: 'number', y: 'number' },
  respawn: { playerId: 'player', x: 'number', y: 'number' },
  door: { door: 'door', open: 'boolean', playerId: 'player?' },
  locked: { door: 'door', playerId: 'player' },
  portal: { playerId: 'player', portal: 'portal' },
  over: { winnerId: 'player?', table: 'table' },
}

const cleanRow = ({ id, place, kills, deaths, credit, shots, hits }) => ({ id, place, kills, deaths, credit, shots, hits })

export function cleanEvents(list, state) {
  if (!Array.isArray(list)) return []
  const isPlayer = (v) => state.players.some((p) => p.id === v)
  const checks = {
    player: isPlayer,
    'player?': (v) => v === null || isPlayer(v),
    number: isNumber,
    'number?': (v) => v === undefined || isNumber(v),
    boolean: (v) => typeof v === 'boolean',
    part: (v) => ['legs', 'body', 'knife', 'blast', 'fall', 'hazard'].includes(v),
    cause: (v) => [null, 'fall', 'hazard'].includes(v),
    item: (v) => ITEM_KINDS.includes(v),
    door: (v) => Number.isInteger(v) && v >= 0 && v < state.doors.length,
    portal: (v) => Number.isInteger(v) && v >= 0 && v < getGeometry(state.level).portals.length,
    bullet: (b) => b && [b.id, b.x, b.y, b.vx].every(isNumber) && b.vx !== 0 && GUNS.includes(b.gun),
    table: (t) => Array.isArray(t) && t.length === state.players.length &&
      t.every((row) => row && isPlayer(row.id) && [row.place, row.kills, row.deaths, row.credit, row.shots, row.hits].every(isNumber)),
  }
  return list.slice(0, 200).filter((e) => {
    const fields = e && typeof e.type === 'string' && Object.hasOwn(EVENTS, e.type) ? EVENTS[e.type] : null
    return fields && Object.entries(fields).every(([key, rule]) => checks[rule](e[key]))
  }).map((e) => Object.fromEntries(['type', ...Object.keys(EVENTS[e.type])].map((key) => [key, key === 'table' ? e.table.map(cleanRow) : e[key]])))
}

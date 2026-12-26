// A round refereed somewhere else. What is shown is put together from two times:
// - This player, and what they fire or throw, is ahead: their keys act at once, on a guess at the
//   step the referee will be at when they arrive. Every snapshot corrects the guess by replaying the
//   keys pressed since.
// - Everybody and everything else is shown as it was a moment ago, between two snapshots, so it moves
//   smoothly and at its real speed. The referee is told how long ago, and judges hits on this player by it.
import { CONFIG } from '../config.js'
import { activeSolids, bodyHeight, getGeometry, lineDistance, reachHalf } from '../sim/collision.js'
import { shoot, swapGun } from '../sim/combat.js'
import { fly, throwGrenade } from '../sim/grenades.js'
import { createState, moveEvent } from '../sim/index.js'
import { emptyInput, packInput, unpackInput } from '../sim/input.js'
import { createBody, moveBody } from '../sim/movement.js'
import { doorInReach, liftY } from '../sim/movers.js'
import { cleanEvents, INPUTS_PER_MESSAGE, NO_LEAD, readEvents, readSnapshot, writeInputs } from './wire.js'

const FIRST_LEAD = 8 // steps ahead of the first snapshot
const WANTED_LEAD = 1 // steps early that nearly all inputs should arrive
const MARGIN = 3 // steps: others are shown this far behind the newest snapshot, plus what the connection needs
const GAPS = 45 // how many snapshots to judge the connection by
const STALL = 90 // steps without a snapshot before everything waits
const HISTORY = 256 // inputs remembered; more than STALL plus the longest message
const SNAP = 64 // px: a correction larger than this is shown at once
const HOLD = 48 // steps to wait for the referee once a bullet seems to have hit somebody
const LEADS = 20 // how many snapshots to judge the timing by: one second
const LATE = 3 // of those may be late: a hiccup is no reason to slow everything down
const DOOR_WAIT = 60 // steps to wait for the referee to agree about a door

const NOTHING = Object.freeze(emptyInput())
const lerp = (a, b, t) => a + (b - a) * t

/** @returns {import('./transport.js').Transport} */
export function createClientTransport({ playerId, players, level, round, countdown, link, fallDamage, hazards }) {
  const geom = getGeometry(level)
  const state = createState({ level, players, countdown, fallDamage, hazards })
  state.pickups = []
  const index = players.findIndex((p) => p.id === playerId)
  const me = state.players[index]
  let body = createBody(me.x, me.y) // this player as predicted, without the smoothing

  const history = new Uint8Array(HISTORY)
  let input = 0
  let snapshots = []
  let news = [] // events not yet acted on
  const told = new Set() // steps whose events have arrived: they are sent twice
  const stopped = new Set() // bullets that have hit somebody
  let fresh = false
  let closed = false
  const gone = new Set() // players known to be out
  const exploded = new Set() // grenades
  let bullets = []
  let thrown = [] // this player's own grenades
  let doors = [] // this player's own use of doors, until a snapshot includes it: { door, open, tick }
  let lastDoor = { door: -1, tick: 0 }
  const slip = { x: 0, y: 0 } // correction still to be blended in

  // Keeping in time with the referee
  let leads = []
  let leadsFrom = 0 // only inputs from this step on say anything about the current timing
  let shift = 0 // steps still to gain or lose by running faster or slower
  let gap = 0 // how far ahead of the newest snapshot this player usually is
  let gaps = [] // the same for each of the last few
  let behind = 0 // how far behind this player the others are shown

  const newest = () => snapshots[snapshots.length - 1]
  const othersAt = () => state.tick - behind

  function receive(bytes) {
    if (closed) return
    const early = readEvents(bytes)
    if (early) {
      receiveEvents(early)
      return
    }
    const s = readSnapshot(bytes, geom, players.length)
    if (!s || s.round !== round || (snapshots.length && s.tick <= newest().tick)) return
    // At the start, and after this computer has been asleep.
    if (s.tick + 1 > state.tick) setClock(s.tick + (Math.round(gap) || FIRST_LEAD))
    if (!snapshots.length) state.players.forEach((p, i) => Object.assign(p, { x: s.players[i].x, y: s.players[i].y, facing: s.players[i].facing }))
    snapshots.push(s)
    if (snapshots.length > 60) snapshots.shift()
    fresh = true
    gap = gap ? lerp(gap, state.tick - s.tick, 0.1) : state.tick - s.tick
    gaps.push(state.tick - s.tick)
    if (gaps.length > GAPS) gaps.shift()
    if (!behind) behind = gap + MARGIN
    const arrived = s.tick + s.lead
    if (s.lead !== NO_LEAD && arrived >= leadsFrom && arrived <= state.tick && !shift && state.phase === 'playing') keepTime(s.lead)
  }

  function receiveEvents(message) {
    if (closed || message.round !== round || !Number.isInteger(message.tick) || told.has(message.tick)) return
    told.add(message.tick)
    for (const e of cleanEvents(message.events, state)) news.push({ tick: message.tick, e })
    news.sort((a, b) => a.tick - b.tick)
  }

  // On a steady connection the others are shown very little late, on an unsteady one later but smoothly.
  function wantedBehind() {
    const sorted = [...gaps].sort((a, b) => a - b)
    return sorted[Math.floor((sorted.length - 1) * 0.9)] + MARGIN
  }

  // Moves this player's time at once. The others are not affected: they stay where they were shown.
  function setClock(tick) {
    const held = history[state.tick % HISTORY]
    for (let t = Math.max(state.tick, tick - HISTORY) + 1; t <= tick; t++) history[t % HISTORY] = held
    if (gap) {
      const by = Math.min(STALL, tick - state.tick)
      gap = Math.max(1, gap + by)
      behind = Math.max(MARGIN, behind + by)
      gaps = gaps.map((g) => Math.max(1, g + by))
    }
    state.tick = tick
    leads = []
    leadsFrom = tick + 1
  }

  function keepTime(lead) {
    leads.push(lead)
    // The first look is quick; after that, over a second.
    const settled = leads.length >= LEADS
    if (!settled && leads.length !== 4) return
    const spare = [...leads].sort((a, b) => a - b)[settled ? LATE : 1] - WANTED_LEAD
    if (settled) leads = []
    // Far out, as after the referee's computer has stuttered: put it right at once.
    if (spare < -6) setClock(Math.min(state.tick - spare, newest().tick + STALL - 1))
    else if (spare > 8) setClock(Math.max(state.tick - spare, newest().tick + 1))
    else if (settled && (spare < 0 || spare > 1)) shift = -spare
  }

  const pace = () => Math.sign(shift) * Math.min(0.08, Math.abs(shift))

  const doorsAt = (tick) => {
    const open = [...newest().doors]
    for (const d of doors) if (d.tick <= tick) open[d.door] = d.open
    return open
  }

  // One step of this player. `out` gets the events the first time a step is played, not in replays.
  function predict(tick, bits, out) {
    const keys = tick > state.startTick && state.phase === 'playing' ? unpackInput(bits) : NOTHING
    if (body.cooldown > 0) body.cooldown--
    if (keys.interact && !body.interactHeld && out) workDoor(tick, out)
    body.interactHeld = keys.interact
    const move = moveBody(body, keys, geom, activeSolids(geom, doorsAt(tick)), tick)
    if (move) out?.push(moveEvent(move, playerId, body))
    swapGun(body, keys.swap)
    if (keys.shoot) {
      const shots = []
      shoot({ nextId: `mine${tick}`, bullets: [] }, body, !body.shootHeld, shots)
      for (const e of out ? shots : []) {
        out.push(e)
        if (e.type === 'shot') addBullet(e.bullet, tick, true)
      }
    }
    body.shootHeld = keys.shoot
    if (keys.throw && !body.throwHeld) {
      const flying = []
      throwGrenade({ nextId: `mine${tick}`, grenades: flying }, body, out ?? [])
      if (out) thrown.push(...flying.map((g) => ({ ...g, tick, sure: false })))
    }
    body.throwHeld = keys.throw
  }

  // Opens or shuts a door at once, unless it looks locked. The referee has the last word.
  function workDoor(tick, out) {
    const door = doorInReach(geom, body)
    if (door < 0 || newest().doorLocks[door]) return
    const open = !doorsAt(tick)[door]
    // Not while somebody is in the doorway.
    const { x, w } = geom.doors[door]
    if (!open && Math.abs(body.x - x - w / 2) < reachHalf(body) + w) return
    lastDoor = { door, tick }
    doors.push({ door, open, tick })
    out.push({ type: 'door', door, open, playerId })
  }

  function correct() {
    const s = newest()
    doors = doors.filter((d) => d.tick > s.tick && state.tick - d.tick < DOOR_WAIT)
    const shared = s.players[index]
    const was = body
    body = {
      ...me, ...s.me, facing: shared.facing, prone: shared.prone, grounded: shared.grounded,
      health: shared.health, legWounds: shared.legWounds, machineGunRounds: shared.machineGunRounds, shotgunRounds: shared.shotgunRounds,
    }
    for (let t = s.tick + 1; t < state.tick; t++) predict(t, history[t % HISTORY], null)
    slip.x += was.x - body.x
    slip.y += was.y - body.y
    if (Math.abs(slip.x) > SNAP || Math.abs(slip.y) > SNAP) slip.x = slip.y = 0

    state.pickups = s.pickups
    // Own grenades follow the referee's, brought forward to this player's time.
    const solids = activeSolids(geom, s.doors)
    for (const g of thrown) {
      const real = s.grenades.find((r) => r.id === g.id)
      if (!real) continue
      Object.assign(g, real)
      for (let t = s.tick + 1; t < state.tick && g.fuse > 1; t++) {
        fly(g, geom, solids, t)
        g.fuse--
      }
    }
  }

  function showMe() {
    slip.x *= 0.85
    slip.y *= 0.85
    Object.assign(me, body, { x: body.x + slip.x, y: body.y + slip.y })
  }

  function showOthers() {
    const time = othersAt()
    let i = snapshots.length - 1
    while (i > 0 && snapshots[i].tick > time) i--
    const a = snapshots[i]
    const b = snapshots[i + 1] ?? a
    // When snapshots go missing, carry on for a moment in the same direction.
    const beyond = b === a ? Math.max(0, Math.min(6, time - a.tick)) : 0
    const t = b === a ? 0 : Math.max(0, Math.min(1, (time - a.tick) / (b.tick - a.tick)))
    state.players.forEach((p, k) => {
      if (p === me) {
        me.alive = newest().players[k].alive && !gone.has(p.id)
        return
      }
      const { lift, ...shown } = a.players[k]
      // Nobody glides across the arena after going through a portal.
      const far = Math.abs(b.players[k].x - shown.x) > SNAP || Math.abs(b.players[k].y - shown.y) > SNAP
      const to = far ? shown : b.players[k]
      Object.assign(p, shown, {
        alive: shown.alive && !gone.has(p.id), x: lerp(shown.x, to.x, t) + shown.vx * beyond, y: lerp(shown.y, to.y, t),
      })
      // Lifts are drawn ahead, so whoever stands on one goes with it.
      if (lift >= 0 && shown.grounded) {
        const y = liftY(geom.lifts[lift], state.tick)
        if (Math.abs(y - p.y) < SNAP) p.y = y // unless it has gone back to its start since
      }
    })
    const others = a.grenades.filter((g) => !exploded.has(g.id) && !thrown.some((own) => own.id === g.id)).map((g) => {
      const to = b.grenades.find((later) => later.id === g.id) ?? g
      return { ...g, x: lerp(g.x, to.x, t), y: lerp(g.y, to.y, t), fuse: Math.max(1, Math.round(g.fuse - (time - a.tick))) }
    })
    state.grenades = [...others, ...thrown]
  }

  function moveThrown(solids, out) {
    thrown = thrown.filter((g) => {
      fly(g, geom, solids, state.tick)
      if (--g.fuse > 0) return true
      // Without the referee's word for it, it never existed.
      if (!g.sure) return false
      exploded.add(g.id)
      out.push({ type: 'explosion', x: g.x, y: g.y, grenadeId: g.id })
      return false
    })
  }

  // fired: the step it was fired in.
  function addBullet(bullet, fired, own) {
    bullets.push({ ...bullet, fired, own, sure: !own, from: bullet.x, gone: 0, waitUntil: 0, passed: [] })
  }

  function moveBullets(solids, out) {
    bullets = bullets.filter((b) => {
      const way = Math.sign(b.vx)
      const now = b.own ? state.tick : othersAt()
      const along = Math.max(b.gone, (now - b.fired + 1) * Math.abs(b.vx))
      if (!b.sure && now - b.fired > STALL) return false // the referee never saw this shot
      const x = b.from + way * b.gone
      const wall = lineDistance(solids, x, b.from + way * along, b.y)
      if (wall <= along - b.gone) {
        if (now >= b.waitUntil) out.push({ type: 'impact', x: x + way * wall, y: b.y })
        return false
      }
      b.gone = along
      b.x = b.from + way * along
      if (b.x < 0 || b.x > CONFIG.world.width) return false
      // Out of sight while the referee decides whether it hit.
      const met = state.players.find((p) => p.alive && p.id !== b.owner && !b.passed.includes(p.id) &&
        b.y < p.y && b.y > p.y - bodyHeight(p) &&
        Math.max(x, b.x) > p.x - reachHalf(p) && Math.min(x, b.x) < p.x + reachHalf(p))
      if (met) {
        b.passed.push(met.id)
        b.waitUntil = now + HOLD
      }
      return true
    })
    state.bullets = bullets.filter((b) => (b.own ? state.tick : othersAt()) >= b.waitUntil).map(({ id, owner, gun, x, y, vx }) => ({ id, owner, gun, x, y, vx }))
  }

  // What this player did is acted on at once, and so is what happens to them. The rest waits until
  // the others are shown at the moment it happened.
  const isDue = ({ tick, e }) => e.playerId === playerId || e.by === playerId || tick <= othersAt()

  function takeNews(out) {
    const due = news.filter(isDue)
    news = news.filter((n) => !due.includes(n))
    for (const { tick, e } of due) {
      const player = state.players.find((p) => p.id === e.playerId)
      const mine = e.playerId === playerId
      if (e.type === 'shot') {
        const bullet = { ...e.bullet, owner: e.playerId }
        const own = mine && bullets.find((b) => !b.sure && b.gun === bullet.gun && Math.abs(b.fired - tick) <= 4)
        if (own) {
          Object.assign(own, { id: bullet.id, sure: true })
          continue // already seen and heard
        }
        if (!stopped.has(bullet.id)) addBullet(bullet, tick, mine)
      } else if (e.type === 'throw') {
        const own = mine && thrown.find((g) => !g.sure && Math.abs(g.tick - tick) <= 4)
        if (own) {
          Object.assign(own, { id: e.grenadeId, sure: true })
          continue
        }
      } else if (e.type === 'door') {
        if (mine && lastDoor.door === e.door && Math.abs(lastDoor.tick - tick) <= 4) continue // already heard
      } else if (e.type === 'portal') {
        if (mine) continue // already seen and heard
      } else if (e.type === 'hit') {
        stopped.add(e.bulletId)
        bullets = bullets.filter((b) => b.id !== e.bulletId)
      } else if (e.type === 'explosion') {
        if (exploded.has(e.grenadeId)) continue
        exploded.add(e.grenadeId)
        thrown = thrown.filter((g) => g.id !== e.grenadeId)
      } else if (e.type === 'eliminated') {
        gone.add(e.playerId)
        player.alive = false
        player.eliminatedBy = e.by
      } else if (e.type === 'over') {
        for (const { id, place, kills, shots, hits } of e.table) Object.assign(state.players.find((p) => p.id === id), { place, kills, shots, hits })
        const { place, kills, shots, hits } = me
        Object.assign(body, { place, kills, shots, hits })
        state.phase = 'over'
        state.winnerId = e.winnerId
        bullets = []
        thrown = []
      }
      out.push(e)
    }
  }

  return {
    playerId,
    state,
    receive,
    receiveEvents,
    get started() { return snapshots.length > 0 },
    get stalled() { return snapshots.length > 0 && state.phase === 'playing' && state.tick - newest().tick >= STALL },
    get rate() { return 1 + pace() },
    sendInput(keys) { input = packInput(keys) },
    advance() {
      const out = []
      if (closed || !snapshots.length) return out
      if (state.tick - newest().tick >= STALL) return out
      state.tick++
      behind += Math.max(-0.1, Math.min(0.1, wantedBehind() - behind))
      takeNews(out)
      if (shift) {
        shift -= pace()
        if (Math.abs(shift) < 0.05) {
          shift = 0
          leadsFrom = state.tick
        }
      }
      history[state.tick % HISTORY] = input
      if (fresh) correct()
      fresh = false
      showOthers()
      if (me.alive) {
        predict(state.tick, input, out)
        showMe()
      }
      state.doors = doorsAt(state.tick)
      state.doorLocks = newest().doorLocks
      const solids = activeSolids(geom, state.doors)
      moveThrown(solids, out)
      state.grenades = state.grenades.filter((g) => !exploded.has(g.id))
      moveBullets(solids, out)
      if (state.phase === 'playing') {
        const recent = Array.from({ length: INPUTS_PER_MESSAGE }, (_, i) => history[(state.tick - INPUTS_PER_MESSAGE + 1 + i + HISTORY) % HISTORY])
        link.sendFast(writeInputs(round, state.tick, behind, recent))
      }
      return out
    },
    close() { closed = true },
  }
}

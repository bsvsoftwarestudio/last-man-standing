// A round refereed somewhere else. What is shown is put together from three times:
// - This player is ahead: their keys act at once, on a guess at the step the referee will be at
//   when they arrive. Every snapshot corrects the guess by replaying the keys pressed since.
// - Other players are drawn about 100 ms behind, between two snapshots, so they move smoothly.
// - Bullets and grenades are ahead too, so that jumping over what you see really does save you.
import { CONFIG } from '../config.js'
import { activeSolids, bodyHeight, getGeometry, lineDistance, reachHalf } from '../sim/collision.js'
import { shoot } from '../sim/combat.js'
import { fly } from '../sim/grenades.js'
import { createState } from '../sim/index.js'
import { emptyInput, packInput, unpackInput } from '../sim/input.js'
import { createBody, moveBody } from '../sim/movement.js'
import { liftY } from '../sim/movers.js'
import { cleanEvents, INPUTS_PER_MESSAGE, NO_LEAD, readSnapshot, writeInputs } from './wire.js'

const FIRST_LEAD = 8 // steps ahead of the first snapshot
const WANTED_LEAD = 2 // the least number of steps early that inputs should arrive
const BEHIND = 6 // steps: other players are drawn this far behind the newest snapshot
const STALL = 90 // steps without a snapshot before everything waits
const SEND_EVERY = 2
const HISTORY = 256 // inputs remembered; more than STALL plus the longest message
const SNAP = 64 // px: a correction larger than this is shown at once
const CATCH_UP = 15 // steps in which a bullet goes from its shooter's time to this player's
const HOLD = 24 // steps to wait for the referee once a bullet seems to have hit somebody

const NOTHING = Object.freeze(emptyInput())
const lerp = (a, b, t) => a + (b - a) * t

/** @returns {import('./transport.js').Transport} */
export function createClientTransport({ playerId, players, level, round, countdown, link }) {
  const geom = getGeometry(level)
  const state = createState({ level, players, countdown })
  state.pickups = []
  const index = players.findIndex((p) => p.id === playerId)
  const me = state.players[index]
  let body = createBody(me.x, me.y) // this player as predicted, without the smoothing

  const history = new Uint8Array(HISTORY)
  let input = 0
  let snapshots = []
  let news = [] // events not yet acted on
  let fresh = false
  let closed = false
  const gone = new Set() // players known to be out
  const exploded = new Set() // grenades
  let bullets = []
  const slip = { x: 0, y: 0 } // correction still to be blended in

  // Keeping in time with the referee
  let leads = []
  let leadsFrom = 0 // only inputs from this step on say anything about the current timing
  let needed = 3 // how many to look at
  let shift = 0 // steps still to gain or lose by running faster or slower
  let gap = 0 // how far ahead of the newest snapshot this player usually is
  let behind = 0

  const newest = () => snapshots[snapshots.length - 1]

  function receive(bytes) {
    if (closed) return
    const s = readSnapshot(bytes, geom, players.length)
    if (!s || s.round !== round || (snapshots.length && s.tick <= newest().tick)) return
    // At the start, and after this computer has been asleep.
    if (s.tick + 1 > state.tick) skipTo(s.tick + (Math.round(gap) || FIRST_LEAD))
    if (!snapshots.length) state.players.forEach((p, i) => Object.assign(p, { x: s.players[i].x, y: s.players[i].y, facing: s.players[i].facing }))
    snapshots.push(s)
    if (snapshots.length > 30) snapshots.shift()
    fresh = true
    gap = gap ? lerp(gap, state.tick - s.tick, 0.1) : state.tick - s.tick
    if (!behind) behind = gap + BEHIND
    if (s.lead !== NO_LEAD && s.tick + s.lead >= leadsFrom && !shift && state.phase === 'playing') keepTime(s.lead)
  }

  function skipTo(tick) {
    const held = history[state.tick % HISTORY]
    const from = Math.max(state.tick, tick - HISTORY)
    for (let t = from + 1; t <= tick; t++) history[t % HISTORY] = held
    if (gap) {
      gap += Math.min(STALL, tick - state.tick)
      behind += Math.min(STALL, tick - state.tick)
    }
    state.tick = tick
    leads = []
    needed = 3
    leadsFrom = tick + 1
  }

  function keepTime(lead) {
    leads.push(lead)
    if (leads.length < needed) return
    const spare = Math.min(...leads) - WANTED_LEAD
    leads = []
    needed = 15
    if (spare < -6) skipTo(Math.min(state.tick - spare, newest().tick + STALL - 1))
    else if (spare < 0 || spare > 1) shift = -spare
  }

  // One step of this player. `out` gets the events the first time a step is played, not in replays.
  function predict(tick, bits, solids, out) {
    const keys = tick > state.startTick && state.phase === 'playing' ? unpackInput(bits) : NOTHING
    if (body.cooldown > 0) body.cooldown--
    const move = moveBody(body, keys, geom, solids, tick)
    if (move) out?.push({ type: move, playerId, x: body.x, y: body.y })
    if (keys.shoot) {
      const shots = []
      shoot({ nextId: `mine${tick}`, bullets: [] }, body, !body.shootHeld, shots)
      for (const e of out ? shots : []) {
        out.push(e)
        if (e.type === 'shot') addBullet(e.bullet, tick, true)
      }
    }
    body.shootHeld = keys.shoot
  }

  function correct(solids) {
    const s = newest()
    const shared = s.players[index]
    const was = body
    // The predicted step count of shots goes on from the snapshot's, so ammo never flickers.
    body = {
      ...me, ...s.me, facing: shared.facing, prone: shared.prone, grounded: shared.grounded,
      health: shared.health, legWounds: shared.legWounds, machineGunRounds: shared.machineGunRounds,
    }
    for (let t = s.tick + 1; t < state.tick; t++) predict(t, history[t % HISTORY], solids, null)
    slip.x += was.x - body.x
    slip.y += was.y - body.y
    if (Math.abs(slip.x) > SNAP || Math.abs(slip.y) > SNAP) slip.x = slip.y = 0

    state.pickups = s.pickups
    state.grenades = s.grenades.filter((g) => !exploded.has(g.id)).map((g) => ({ ...g }))
    for (const g of state.grenades) for (let t = s.tick + 1; t < state.tick; t++) moveGrenade(g, solids, t)
  }

  // It waits on its last step until the referee says what the explosion did.
  function moveGrenade(g, solids, tick) {
    if (g.fuse <= 1) return
    fly(g, geom, solids, tick)
    g.fuse--
  }

  function showMe() {
    slip.x *= 0.85
    slip.y *= 0.85
    Object.assign(me, body, { x: body.x + slip.x, y: body.y + slip.y })
  }

  function showOthers() {
    const wanted = gap + BEHIND
    behind += Math.max(-0.1, Math.min(0.1, wanted - behind))
    const time = state.tick - behind
    let i = snapshots.length - 1
    while (i > 0 && snapshots[i].tick > time) i--
    const a = snapshots[i]
    const b = snapshots[i + 1] ?? a
    // When snapshots go missing, carry on for a moment in the same direction.
    const beyond = b === a ? Math.max(0, Math.min(6, time - a.tick)) : 0
    const t = b === a ? 0 : Math.max(0, Math.min(1, (time - a.tick) / (b.tick - a.tick)))
    state.players.forEach((p, k) => {
      const from = a.players[k]
      const to = b.players[k]
      const alive = newest().players[k].alive && !gone.has(p.id)
      if (p === me) {
        me.alive = alive
        return
      }
      const { lift, ...shown } = from
      Object.assign(p, shown, { alive, x: lerp(from.x, to.x, t) + from.vx * beyond, y: lerp(from.y, to.y, t) })
      // Lifts are drawn ahead, so whoever stands on one goes with it.
      if (lift >= 0 && from.grounded) p.y = liftY(geom.lifts[lift], state.tick)
    })
  }

  // fired: the step it was fired in. A bullet starts at the gun and catches up to where it really is.
  function addBullet(bullet, fired, own) {
    const done = state.tick - fired
    bullets.push({
      ...bullet, fired, own, from: bullet.x, gone: 0, end: Infinity, age: 0,
      late: own ? 0 : Math.max(0, done), waitUntil: 0, passed: [], shown: bullet.x,
    })
  }

  function moveBullets(solids, out) {
    bullets = bullets.filter((b) => {
      const speed = Math.abs(b.vx)
      const way = Math.sign(b.vx)
      const real = Math.max(0, state.tick - b.fired + 1) * speed
      if (b.end === Infinity) {
        const wall = lineDistance(solids, b.from + way * b.gone, b.from + way * real, b.y)
        if (wall <= real - b.gone) b.end = b.gone + wall
        b.gone = real
      }
      b.age++
      const along = Math.max(0, real - b.late * speed * Math.max(0, 1 - b.age / CATCH_UP))
      const before = b.shown
      b.shown = b.from + way * along
      if (b.own && state.tick - b.fired > STALL) return false // the referee never saw this shot
      if (along >= b.end) {
        out.push({ type: 'impact', x: b.from + way * b.end, y: b.y })
        return false
      }
      if (b.shown < 0 || b.shown > CONFIG.world.width) return false
      // Out of sight while the referee decides whether it hit.
      const met = state.players.find((p) => p.alive && p.id !== b.owner && !b.passed.includes(p.id) &&
        b.y < p.y && b.y > p.y - bodyHeight(p) &&
        Math.max(before, b.shown) > p.x - reachHalf(p) && Math.min(before, b.shown) < p.x + reachHalf(p))
      if (met) {
        b.passed.push(met.id)
        b.waitUntil = state.tick + HOLD
      }
      return true
    })
    state.bullets = bullets.filter((b) => state.tick >= b.waitUntil).map(({ id, owner, gun, shown, y, vx }) => ({ id, owner, gun, x: shown, y, vx }))
  }

  function takeNews(out) {
    for (const { tick, e } of news) {
      const player = state.players.find((p) => p.id === e.playerId)
      if (e.type === 'shot') {
        const bullet = { ...e.bullet, owner: e.playerId }
        const mine = e.playerId === playerId &&
          bullets.find((b) => b.own && b.gun === bullet.gun && Math.abs(b.fired - tick) <= 4)
        if (mine) {
          Object.assign(mine, { id: bullet.id, own: false })
          continue // already seen and heard
        }
        addBullet(bullet, tick, false)
      } else if (e.type === 'hit') bullets = bullets.filter((b) => b.id !== e.bulletId)
      else if (e.type === 'explosion') {
        exploded.add(e.grenadeId)
        state.grenades = state.grenades.filter((g) => g.id !== e.grenadeId)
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
      }
      out.push(e)
    }
    news = []
  }

  return {
    playerId,
    state,
    receive,
    receiveEvents(message) {
      if (closed || message.round !== round || !Number.isInteger(message.tick)) return
      for (const e of cleanEvents(message.events, state)) news.push({ tick: message.tick, e })
    },
    get started() { return snapshots.length > 0 },
    get stalled() { return snapshots.length > 0 && state.phase === 'playing' && state.tick - newest().tick >= STALL },
    get rate() { return 1 + Math.sign(shift) * 0.06 },
    sendInput(keys) { input = packInput(keys) },
    advance() {
      const out = []
      if (closed || !snapshots.length) return out
      takeNews(out)
      if (state.tick - newest().tick >= STALL) return out
      state.tick++
      if (shift) {
        shift = Math.abs(shift) <= 0.06 ? 0 : shift - Math.sign(shift) * 0.06
        if (!shift) leadsFrom = state.tick
      }
      history[state.tick % HISTORY] = input
      state.doors = newest().doors
      state.doorLocks = newest().doorLocks
      const solids = activeSolids(geom, state.doors)
      if (fresh) correct(solids)
      fresh = false
      showOthers()
      if (me.alive) {
        predict(state.tick, input, solids, out)
        showMe()
      }
      for (const g of state.grenades) moveGrenade(g, solids, state.tick)
      moveBullets(solids, out)
      if (state.tick % SEND_EVERY === 0 && state.phase === 'playing') {
        const recent = Array.from({ length: INPUTS_PER_MESSAGE }, (_, i) => history[(state.tick - INPUTS_PER_MESSAGE + 1 + i + HISTORY) % HISTORY])
        link.sendFast(writeInputs(round, state.tick, recent))
      }
      return out
    },
    close() { closed = true },
  }
}

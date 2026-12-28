// A round refereed somewhere else. What is shown is put together from two times:
// - This player, and what they fire or throw, is ahead: their keys act at once, on a guess at the
//   step the referee will be at when they arrive. Every snapshot corrects the guess by replaying the
//   keys pressed since.
// - Everybody and everything else is shown as it was a moment ago, between two snapshots, so it moves
//   smoothly and at its real speed. The referee is told how long ago, and judges hits on this player by it.
import { CONFIG } from '../config.js'
import { activeSolids, bodyHeight, bodyIsClear, getGeometry, lineDistance, reachHalf, slopeY } from '../sim/collision.js'
import { shoot } from '../sim/combat.js'
import { fly, throwGrenade } from '../sim/grenades.js'
import { addPlayer, createState, moveEvent } from '../sim/index.js'
import { emptyInput, ONCE, packInput, unpackInput } from '../sim/input.js'
import { createBody, moveBody } from '../sim/movement.js'
import { comeBackLater, countKnockout } from '../sim/respawn.js'
import { doorInReach, liftY } from '../sim/movers.js'
import { ROUNDS, swapGun } from '../sim/weapons.js'
import { cleanEvents, fitPlayers, INPUTS_PER_MESSAGE, NO_LEAD, readEvents, readSnapshot, SNAPSHOT_EVERY, writeInputs } from './wire.js'

const FIRST_LEAD = 8 // steps ahead of the first snapshot
const WANTED_LEAD = 1 // steps early that nearly all inputs should arrive
const MARGIN = 3 // steps: others are shown this far behind the newest snapshot, plus what the connection needs
const STALL = 90 // steps without a snapshot before everything waits
const HISTORY = 256 // inputs remembered; more than STALL plus the longest message
const SNAP = 64 // px between two snapshots: more than this is a portal, not a walk
const LOST = 96 // px: a wrong guess larger than this is put right at once
const HOLD = 48 // steps to wait for the referee once a bullet seems to have hit somebody
const RECENT = 30 // snapshots that tell the usual timing: a second, so that a hiccup does not change it
const MEMORY = 300 // snapshots that tell how uneven the connection is: ten seconds
const MOST_SPARE = 10 // steps kept in hand, at most, so that inputs arrive in time after a hiccup
const FAR_OUT = 24 // steps: only a clock this wrong is put right at once
const FASTEST = 0.15 // how much faster or slower the clock may run to put itself right
const GUESS = 10 // steps that others go on at full speed when snapshots are missing; then they slow down
const MOST_GUESSED = 30 // after this many they stand still
const WAIT = 0.1 // how much slower than real the others may be shown, to fall further behind
const WAIT_DRY = 0.25 // the same when snapshots are missing
const CATCH_UP = 0.03 // how much faster, to come closer again
const BLEND = { x: 2, y: 5 } // px a step at most, in which a wrong guess is put right
const PATIENCE = 300 // steps after which somebody who joins stops waiting to be in
const DOOR_WAIT = 60 // steps to wait for the referee to agree about a door

const NOTHING = Object.freeze(emptyInput())
const lerp = (a, b, t) => a + (b - a) * t
// The value that a share `part` of the list stays below.
const quantile = (list, part) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * part)]
const remember = (list, value, most) => {
  list.push(value)
  if (list.length > most) list.shift()
}

// Takes a step towards no correction at all. A large one takes longer rather than showing as a jerk.
function blend(slip) {
  if (Math.abs(slip.x) > LOST || Math.abs(slip.y) > LOST) slip.x = slip.y = 0
  for (const key of ['x', 'y']) slip[key] -= Math.sign(slip[key]) * Math.min(Math.abs(slip[key]) * 0.15, BLEND[key])
}

/**
 * soFar: only for somebody who joins while the round goes on: { players: how each of them has done until now, backAt: the step at which
 * this player comes in }.
 * @returns {import('./transport.js').Transport}
 */
export function createClientTransport({ playerId, players, level, round, countdown, link, fallDamage, hazards, respawn, minutes, soFar = null }) {
  const geom = getGeometry(level)
  const state = createState({ level, players, countdown, fallDamage, hazards, respawn, minutes })
  state.pickups = []
  soFar?.players.forEach((tally, i) => Object.assign(state.players[i], tally))
  const index = players.findIndex((p) => p.id === playerId)
  const me = state.players[index]
  if (soFar) Object.assign(me, { alive: false, respawnAt: soFar.backAt })
  const arrivals = [] // who joined since the last step
  let body = createBody(me.x, me.y) // this player as predicted, without the smoothing

  const history = new Uint8Array(HISTORY)
  let input = 0
  let used = 0 // keys that act once, pressed before a break or during it: they do nothing until let go
  let sent = 0 // the last one that went out
  let snapshots = []
  let news = [] // events not yet acted on
  const told = new Set() // steps whose events have arrived: they are sent twice
  const stopped = new Set() // bullets that have hit somebody
  let fresh = false
  let closed = false
  const gone = new Set() // players known to be out
  const back = new Map() // player id -> the step at which they last came back
  const exploded = new Set() // grenades and rockets
  let bullets = []
  let thrown = [] // this player's own grenades
  let doors = [] // this player's own use of doors, until a snapshot includes it: { door, open, tick }
  let lastDoor = { door: -1, tick: 0 }
  const slip = { x: 0, y: 0 } // correction still to be blended in

  // Keeping in time with the referee. `gained` is how many steps this clock has been moved on purpose.
  // What is remembered of the timing leaves that out, so moving the clock does not make it wrong.
  let gained = 0
  const gainedAt = new Float32Array(HISTORY) // the same, when each step was played
  let leads = [] // how early inputs arrived there
  let dips = [] // how much later than usual
  let leadsFrom = 0 // inputs from before this step say nothing: the clock has jumped since
  let shift = 0 // steps still to gain or lose by running faster or slower
  let gaps = [] // how far ahead of each snapshot this player was when it came
  let lates = [] // whether it came too late to be shown in time
  let wanted = 0 // how far behind this player the others should be shown
  let behind = 0 // and how far they are
  let shownAt = 0 // the time at which they were last shown
  const slips = players.map(() => ({ x: 0, y: 0 })) // wrong guesses about others, still to be blended in
  let placed = [] // where
  let guessing = false // whether that was a guess

  const newest = () => snapshots[snapshots.length - 1]
  const othersAt = () => state.tick - behind

  function receive(bytes) {
    if (closed) return
    const early = readEvents(bytes)
    if (early) {
      receiveEvents(early, true)
      return
    }
    const s = readSnapshot(bytes, geom, state.players.length)
    if (!s || s.round !== round || (snapshots.length && s.tick <= newest().tick)) return
    // Somebody who joins sees nothing until they are in themselves, so that they start where they stand.
    if (soFar && !snapshots.length && !s.players[index].alive && s.tick < soFar.backAt + PATIENCE) return
    // At the start, and after this computer has been asleep.
    const slept = s.tick + 1 > state.tick
    if (slept) jumpTo(s.tick + (gaps.length ? Math.max(1, Math.round(quantile(gaps, 0.5) + gained)) : FIRST_LEAD))
    if (!snapshots.length) {
      behind = wanted = state.tick - s.tick + MARGIN
      state.players.forEach((p, i) => Object.assign(p, { x: s.players[i].x, y: s.players[i].y, facing: s.players[i].facing }))
      if (soFar) me.alive = s.players[index].alive
      Object.assign(body, { x: me.x, y: me.y, facing: me.facing })
    }
    snapshots.push(s)
    if (snapshots.length > 60) snapshots.shift()
    fresh = true
    // Those missing before it tell as much as if they had come now, but one lost now and then is what MARGIN is for.
    const missing = slept || snapshots.length < 2 ? 0 : (s.tick - snapshots[snapshots.length - 2].tick) / SNAPSHOT_EVERY - 1
    for (let n = Math.max(0, Math.min(RECENT, missing) - 1); n >= 0; n--) {
      const late = state.tick - s.tick + n * SNAPSHOT_EVERY
      remember(lates, late > behind, MEMORY)
      remember(gaps, late - gained, MEMORY)
    }
    wanted = wantedBehind()
    const arrived = s.tick + s.lead
    if (s.lead !== NO_LEAD && arrived >= leadsFrom && arrived <= state.tick && state.phase === 'playing') keepTime(s.lead - gainedAt[arrived % HISTORY])
  }

  // early: the copy that may overtake the news of somebody joining. If it is about them, wait for the other one.
  function receiveEvents(message, early = false) {
    if (closed || message.round !== round || !Number.isInteger(message.tick) || told.has(message.tick)) return
    const events = cleanEvents(message.events, state)
    if (early && events.length !== message.events?.length) return
    told.add(message.tick)
    for (const e of events) news.push({ tick: message.tick, e })
    news.sort((a, b) => a.tick - b.tick)
  }

  // Somebody joins while the round goes on: { id, name, color }.
  function enter(player) {
    if (closed || !respawn || state.players.length >= CONFIG.match.mostInRound || state.players.some((p) => p.id === player.id)) return
    addPlayer(state, player)
    slips.push({ x: 0, y: 0 })
    for (const s of snapshots) fitPlayers(s, state.players.length)
    arrivals.push({ type: 'enter', player })
  }

  // On a steady connection the others are shown very little late, on an unsteady one later but smoothly.
  // Not so late that the referee would no longer judge hits by it, unless the distance alone is that long.
  const wantedBehind = () => MARGIN + gained +
    Math.min(quantile(gaps, 0.99), Math.max(quantile(gaps, 0.5), CONFIG.net.maxDelay - MARGIN - gained))

  // Moves this player's time at once.
  function jumpTo(tick) {
    const held = history[state.tick % HISTORY]
    if (tick > state.tick) used |= held & ONCE
    for (let t = Math.max(state.tick, tick - HISTORY) + 1; t <= tick; t++) {
      history[t % HISTORY] = held & ~ONCE
      gainedAt[t % HISTORY] = gained
    }
    state.tick = tick
    shift = 0
    leadsFrom = tick + 1
  }

  // On purpose. The others are not affected: they stay where they were shown.
  function moveClock(by) {
    gained += by
    behind += by
    wanted += by
    jumpTo(state.tick + by)
  }

  // Inputs should usually arrive early by as much as the connection has lately held some of them up.
  // A single hiccup does not move the clock, only what has been so for most of the last second.
  function keepTime(lead) {
    remember(leads, lead, RECENT)
    const usual = quantile(leads, 0.6)
    remember(dips, Math.max(0, usual - lead), MEMORY)
    const started = state.tick > state.startTick
    if (leads.length < (started ? RECENT / 2 : 4)) return
    const spare = usual + gained - WANTED_LEAD - Math.min(MOST_SPARE, quantile(dips, 0.92))
    // Before the round starts nobody sees the clock jump.
    if (Math.abs(spare) > (started ? FAR_OUT : 6)) {
      moveClock(Math.max(newest().tick + 1, Math.min(newest().tick + STALL - 1, state.tick - Math.round(spare))) - state.tick)
    } else shift = Math.abs(spare) > 1 ? -spare : 0
  }

  // Large differences are put right quickly, small ones without anybody noticing.
  const pace = () => Math.sign(shift) * Math.min(FASTEST, Math.abs(shift) / 60)

  // One step nearer to where this player's clock, and the others, should be.
  function keepPace() {
    const by = pace() / (1 + pace())
    shift -= by
    gained += by
    wanted += by
    // They wait quickly, and most of all when there is nothing left to show, but catch up slowly.
    const dry = othersAt() > newest().tick
    behind += by + Math.max(-CATCH_UP, Math.min(dry ? WAIT_DRY : WAIT, wanted - behind - by))
  }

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
      ...me, ...s.me, facing: shared.facing, safe: shared.safe, prone: shared.prone, grounded: shared.grounded,
      health: shared.health, legWounds: shared.legWounds,
      ...Object.fromEntries(Object.values(ROUNDS).map((field) => [field, shared[field]])),
    }
    for (let t = s.tick + 1; t < state.tick; t++) predict(t, history[t % HISTORY], null)
    // Not from where they were knocked out to where they come back.
    slip.x = me.alive ? slip.x + was.x - body.x : 0
    slip.y = me.alive ? slip.y + was.y - body.y : 0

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
    blend(slip)
    // Whether they are still in is not predicted: `body` may be from before they came back.
    Object.assign(me, body, { alive: me.alive, x: body.x + slip.x, y: body.y + slip.y })
  }

  // Where somebody probably is, `steps` after the last that is known of them.
  function guess({ x, y, vx, vy, grounded, prone }, steps, solids) {
    const height = bodyHeight({ prone })
    const slope = grounded && geom.slopes.find((s) => Math.abs((slopeY(s, x) ?? Infinity) - y) < 2)
    for (let n = 1; n <= Math.min(steps, MOST_GUESSED); n++) {
      if (n > GUESS) vx *= 0.88
      const surface = slope ? slopeY(slope, x + vx) : null
      if (bodyIsClear(solids, x + vx, surface ?? y, height)) {
        x += vx
        y = surface ?? y
      }
      if (grounded) continue
      vy = Math.min(CONFIG.player.maxFall, vy + CONFIG.player.gravity)
      if (bodyIsClear(solids, x, y + vy, height)) y += vy
      else if (vy < 0) vy = 0
      else grounded = true
    }
    return { x, y }
  }

  // Where to show them at `time`, and whether that is a guess.
  function othersThen(time) {
    let i = snapshots.length - 1
    while (i > 0 && snapshots[i].tick > time) i--
    const a = snapshots[i]
    const b = snapshots[i + 1] ?? a
    const t = b === a ? 0 : Math.max(0, Math.min(1, (time - a.tick) / (b.tick - a.tick)))
    const beyond = b === a ? Math.max(0, time - a.tick) : 0
    const solids = beyond ? activeSolids(geom, a.doors) : null
    const places = a.players.map((from, k) => {
      if (k === index || !from.alive) return from
      if (beyond) {
        // In between whole steps, or they would tremble.
        const whole = Math.floor(beyond)
        const one = guess(from, whole, solids)
        const two = guess(from, whole + 1, solids)
        return { x: lerp(one.x, two.x, beyond - whole), y: lerp(one.y, two.y, beyond - whole) }
      }
      // Nobody glides across the arena after going through a portal.
      const to = b.players[k]
      const far = Math.abs(to.x - from.x) > SNAP || Math.abs(to.y - from.y) > SNAP
      return far ? from : { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) }
    })
    return { a, b, t, beyond, solids, places }
  }

  // news: whether a snapshot has come since the last step.
  function showOthers(news) {
    // Once the truth is known, go over to it gradually from where they were shown by guessing.
    if (guessing && news) {
      const truth = othersThen(shownAt)
      slips.forEach((s, k) => {
        if (!placed[k]) return // this player
        s.x = placed[k].x - truth.places[k].x
        s.y = placed[k].y - truth.places[k].y
      })
    }
    const time = othersAt()
    const { a, b, t, beyond, solids, places } = othersThen(time)
    shownAt = time
    guessing = beyond > 0
    state.players.forEach((p, k) => {
      if (p === me) {
        me.alive = newest().players[k].alive && !gone.has(p.id)
        return
      }
      const { lift, ...shown } = a.players[k]
      blend(slips[k])
      const x = places[k].x + slips[k].x
      const y = places[k].y + slips[k].y
      placed[k] = { x, y }
      Object.assign(p, shown, { alive: shown.alive && !gone.has(p.id), x, y })
      // Lifts are drawn ahead, so whoever stands on one goes with it.
      if (lift >= 0 && shown.grounded) {
        const floor = liftY(geom.lifts[lift], state.tick)
        if (Math.abs(floor - p.y) < SNAP) p.y = floor // unless it has gone back to its start since
      }
    })
    const others = a.grenades.filter((g) => !exploded.has(g.id) && !thrown.some((own) => own.id === g.id)).map((g) => {
      let to = b.grenades.find((later) => later.id === g.id) ?? g
      if (beyond) {
        to = { ...g }
        for (let n = 1; n <= Math.min(beyond, g.fuse - 1); n++) fly(to, geom, solids, a.tick + n)
        return { ...to, fuse: Math.max(1, Math.round(g.fuse - beyond)) }
      }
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
      if (CONFIG[b.gun].explodes && (wall <= along - b.gone || b.from + way * along <= 0 || b.from + way * along >= CONFIG.world.width)) {
        // This player's own goes off at once, unless the referee has yet to hear of it or it seems to have hit somebody.
        // Everybody else's goes off when the referee says so, which is now.
        if (!b.own || now < b.waitUntil) return !b.own ? false : now - b.fired < STALL
        if (!b.sure) {
          b.stuck = true
          return true
        }
        exploded.add(b.id)
        out.push({ type: 'explosion', playerId, x: way > 0 ? Math.min(x + wall, CONFIG.world.width) : Math.max(x - wall, 0), y: b.y, grenadeId: b.id })
        return false
      }
      if (wall <= along - b.gone) {
        if (now >= b.waitUntil) out.push({ type: 'impact', x: x + way * wall, y: b.y })
        return false
      }
      b.gone = along
      b.x = b.from + way * along
      if (b.x < 0 || b.x > CONFIG.world.width) return false
      // Out of sight while the referee decides whether it hit.
      const met = state.players.find((p) => p.alive && !p.safe && p.id !== b.owner && !b.passed.includes(p.id) &&
        b.y < p.y && b.y > p.y - bodyHeight(p) &&
        Math.max(x, b.x) > p.x - reachHalf(p) && Math.min(x, b.x) < p.x + reachHalf(p))
      if (met) {
        b.passed.push(met.id)
        b.waitUntil = now + HOLD
      }
      return true
    })
    state.bullets = bullets.filter((b) => !b.stuck && (b.own ? state.tick : othersAt()) >= b.waitUntil).map(({ id, owner, gun, x, y, vx }) => ({ id, owner, gun, x, y, vx }))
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
      } else if (e.type === 'portal' || e.type === 'stab') {
        if (mine) continue // already seen and heard
      } else if (e.type === 'hit') {
        stopped.add(e.bulletId)
        bullets = bullets.filter((b) => b.id !== e.bulletId)
      } else if (e.type === 'explosion') {
        if (exploded.has(e.grenadeId)) continue
        exploded.add(e.grenadeId)
        stopped.add(e.grenadeId)
        bullets = bullets.filter((b) => b.id !== e.grenadeId)
        thrown = thrown.filter((g) => g.id !== e.grenadeId)
      } else if (e.type === 'eliminated') {
        countKnockout(state.players, e)
        if (state.respawn) comeBackLater({ tick }, player)
        const { kills, deaths, streak, credit } = me
        Object.assign(body, { kills, deaths, streak, credit, respawnAt: me.respawnAt })
        if (!(back.get(e.playerId) > tick)) {
          gone.add(e.playerId)
          player.alive = false
          player.eliminatedBy = e.by
        }
      } else if (e.type === 'respawn') {
        back.set(e.playerId, tick)
        gone.delete(e.playerId)
      } else if (e.type === 'over') {
        for (const { id, ...counts } of e.table) Object.assign(state.players.find((p) => p.id === id), counts)
        const { place, kills, deaths, credit, shots, hits } = me
        Object.assign(body, { place, kills, deaths, credit, shots, hits })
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
    enter,
    get started() { return snapshots.length > 0 },
    get stalled() { return snapshots.length > 0 && state.phase === 'playing' && state.tick - newest().tick >= STALL },
    get rate() { return 1 + pace() },
    // How the connection has been lately. uneven: steps that snapshots are held up. late: the share that came too late.
    get connection() {
      if (gaps.length < RECENT) return null
      return { uneven: quantile(gaps, 0.99) - quantile(gaps, 0.5), late: lates.filter(Boolean).length / lates.length }
    },
    sendInput(keys) { input = packInput(keys) },
    advance() {
      const out = []
      if (closed || !snapshots.length) return out
      if (state.tick - newest().tick >= STALL) {
        used = input & ONCE
        return out
      }
      out.push(...arrivals.splice(0))
      keepPace()
      state.tick++
      takeNews(out)
      used &= input
      const keys = input & ~used
      history[state.tick % HISTORY] = keys
      gainedAt[state.tick % HISTORY] = gained
      if (fresh) correct()
      showOthers(fresh)
      fresh = false
      if (me.alive) {
        predict(state.tick, keys, out)
        showMe()
      }
      state.doors = doorsAt(state.tick)
      state.doorLocks = newest().doorLocks
      const solids = activeSolids(geom, state.doors)
      moveThrown(solids, out)
      state.grenades = state.grenades.filter((g) => !exploded.has(g.id))
      moveBullets(solids, out)
      // A new key goes out at once. Otherwise every second step will do: messages repeat what went before.
      if (state.phase === 'playing' && (keys !== sent || state.tick % 2 === 0)) {
        sent = keys
        const recent = Array.from({ length: INPUTS_PER_MESSAGE }, (_, i) => history[(state.tick - INPUTS_PER_MESSAGE + 1 + i + HISTORY) % HISTORY])
        link.sendFast(writeInputs(round, state.tick, behind, recent))
      }
      return out
    },
    close() { closed = true },
  }
}

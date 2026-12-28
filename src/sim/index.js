// The game's referee. Plain data in, plain data out: no Phaser, React or browser code.
import { CONFIG } from '../config.js'
import { activeSolids, bodyHeight, getGeometry } from './collision.js'
import { checkWinner, damage, eliminate, keepTrails, moveBullets, shoot, stab } from './combat.js'
import { moveHazards } from './hazards.js'
import { moveGrenades, throwGrenade } from './grenades.js'
import { emptyInput } from './input.js'
import { createItems, updateItems } from './items.js'
import { fallDamage, moveBody } from './movement.js'
import { interactWithDoor, updateDoors } from './movers.js'
import { bringBack, comeBackLater, endRound, newLife, newTally } from './respawn.js'
import { shuffled } from './rng.js'
import { swapGun } from './weapons.js'

const NO_INPUT = Object.freeze(emptyInput())

// players: [{ id, name, color }]. fallDamage, hazards, respawn: whether those are on. minutes: how long a round with respawning lasts, 0 for
// no limit. open: others can join while it goes on, so it does not end when only one is left in it. The level must already have passed the validator.
export function createState({ level, players, seed = 1, countdown = CONFIG.match.countdown, fallDamage: falls = false, hazards = false, respawn = false, minutes = 0, open = false }) {
  const geom = getGeometry(level)
  const state = {
    tick: 0,
    startTick: countdown,
    phase: 'playing',
    winnerId: null,
    fallDamage: falls,
    hazards,
    respawn,
    open: respawn && open,
    endTick: respawn && minutes ? countdown + minutes * 60 * CONFIG.stepsPerSecond : 0, // when its time is up; 0 for never
    rng: seed | 0,
    nextId: 1,
    level,
    doors: geom.doors.map((d) => d.open),
    doorTimers: geom.doors.map(() => 0), // steps until each open door closes; 0 while not counting
    doorUsed: geom.doors.map(() => false), // has anybody gone through since it opened?
    doorLocks: geom.doors.map(() => 0), // steps until each closed door can be opened again
    players: [],
    bullets: [],
    grenades: [],
    blasts: [], // explosions that somebody has yet to see
    pickups: [],
    itemTimers: {}, // steps until the next of each kind
  }
  const spawns = shuffled(state, geom.spawns)
  state.players = players.map((p, i) => newPlayer(p, spawns[i % spawns.length]))
  createItems(state, geom)
  return state
}

const newPlayer = ({ id, name, color }, spawn) => ({
  ...newLife(spawn),
  id,
  name,
  color,
  ...newTally(),
  shots: 0,
  hits: 0,
  place: 0,
  left: false, // gone for good
  eliminatedBy: null,
  delay: 0, // steps behind that this player sees other people's bullets and grenades
})

// Somebody who joins a round with respawning while it goes on. They come in as if they had been knocked out just now.
// Always at the end of the list: messages between computers go by its order.
export function addPlayer(state, player) {
  const added = { ...newPlayer(player, getGeometry(state.level).spawns[0]), alive: false, health: 0 }
  comeBackLater(state, added)
  state.players.push(added)
  return added
}

// Advances the state by 1/60 s, in place, and returns what happened as a list of events.
export function step(state, inputsByPlayerId) {
  const events = []
  const geom = getGeometry(state.level)
  state.tick++
  const falls = []
  const active = state.phase === 'playing' && state.tick > state.startTick
  if (state.respawn && active) bringBack(state, events)

  for (const p of state.players) {
    if (!p.alive) continue
    const input = (active && inputsByPlayerId[p.id]) || NO_INPUT
    if (p.cooldown > 0) p.cooldown--

    if (input.interact && !p.interactHeld) interactWithDoor(state, geom, p, events)
    p.interactHeld = !!input.interact

    const move = moveBody(p, input, geom, activeSolids(geom, state.doors), state.tick)
    if (move) events.push(moveEvent(move, p.id, p))
    p.highest = Math.min(p.highest, p.y)
    if (p.grounded) {
      if (state.fallDamage && move === 'land') falls.push({ player: p, amount: fallDamage(p.y - p.highest) })
      p.highest = p.y
    }

    swapGun(p, input.swap)
    if (input.shoot) shoot(state, p, !p.shootHeld, events)
    p.shootHeld = !!input.shoot

    if (input.throw && !p.throwHeld) throwGrenade(state, p, events)
    p.throwHeld = !!input.throw
  }

  updateDoors(state, geom, events)

  for (const { player, amount } of falls) {
    if (amount && state.phase === 'playing') damage(state, player, null, amount, { part: 'fall', x: player.x, y: player.y - bodyHeight(player) / 2 }, events)
  }

  keepTrails(state)
  const solids = activeSolids(geom, state.doors)
  for (const { playerId } of events.filter((e) => e.type === 'stab')) stab(state, state.players.find((p) => p.id === playerId), solids, events)

  if (active && state.phase === 'playing') moveHazards(state, geom, events)
  if (active && state.phase === 'playing') {
    moveBullets(state, solids, events)
    if (state.phase === 'playing') moveGrenades(state, geom, solids, events)
    if (state.phase === 'playing') updateItems(state, geom, events)
  }
  if (state.endTick && state.tick >= state.endTick) endRound(state, events)
  return events
}

// For a portal, `portal` is the one they came out of.
export const moveEvent = (type, playerId, { x, y, portal }) => ({ type, playerId, x, y, ...(type === 'portal' && { portal }) })

// For somebody who leaves mid-round.
export function removePlayer(state, playerId) {
  const events = []
  const player = state.players.find((p) => p.id === playerId)
  if (player && !player.left && state.phase === 'playing') {
    player.left = true
    if (player.alive) eliminate(state, player, null, events)
    player.respawnAt = 0
    checkWinner(state, events)
  }
  return events
}

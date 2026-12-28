// Coming back after a knockout, for rounds that have it turned on. Such a round has no last one standing: it goes
// on until its time is up, somebody ends it, or everybody else has left. Who did best is told by `credit`: every knockout counts, more
// so for each one since the last time out, and being knocked out costs something.
import { CONFIG } from '../config.js'
import { getGeometry } from './collision.js'
import { createBody } from './movement.js'
import { randomInt } from './rng.js'
import { noRounds } from './weapons.js'

const { wait, shield, welcome, spawns, streakBonus, bestStreak, setback, mostMinutes } = CONFIG.respawn

// Everything about a player that starts afresh with each life.
export const newLife = (spawn) => ({
  ...createBody(spawn.x, spawn.y),
  facing: spawn.x < CONFIG.world.width / 2 ? 1 : -1,
  alive: true,
  ...noRounds(),
  gun: 'knife', // the chosen weapon; see weapon in combat.js
  trail: [], // where they were lately; see stab in combat.js
  swapHeld: false,
  grenades: 0,
  cooldown: 0,
  shootHeld: false,
  interactHeld: false,
  throwHeld: false,
  highest: spawn.y, // the highest point of the current fall
  hazardSafe: 0, // until this step no hazard hurts them again
  safe: 0, // steps for which nothing can hurt them, having just come back
  respawnAt: 0, // the step at which they come back, once knocked out
})

export const newTally = () => ({ kills: 0, deaths: 0, streak: 0, credit: 0 })

// Keeps count of a knockout. Everybody elsewhere does the same with the events they are told of.
// by: whoever did it, or null, or the victim's own id.
export function countKnockout(players, { playerId, by }) {
  const victim = players.find((p) => p.id === playerId)
  const winner = by === playerId ? null : players.find((p) => p.id === by)
  if (winner) {
    winner.credit += Math.min(bestStreak, 1 + winner.streak * streakBonus)
    winner.kills++
    winner.streak++
  }
  victim.deaths++
  victim.streak = 0
  victim.credit -= setback
}

// One of the places furthest from everybody who is still in.
function choosePlace(state, geom) {
  const others = state.players.filter((p) => p.alive)
  const room = ({ x, y }) => Math.min(Infinity, ...others.map((p) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y)))
  const best = geom.spawns.map((spawn) => ({ spawn, room: others.length ? room(spawn) : 0 })).sort((a, b) => b.room - a.room)
  return best[randomInt(state, others.length ? Math.min(spawns, best.length) : best.length)].spawn
}

export function bringBack(state, events) {
  for (const p of state.players) {
    if (p.safe > 0) p.safe--
    if (p.alive || !p.respawnAt || state.tick < p.respawnAt) continue
    const spawn = choosePlace(state, getGeometry(state.level))
    // Without a knockout, they have only just joined. Keys still held from before do nothing until they are pressed again.
    Object.assign(p, newLife(spawn), { safe: p.deaths ? shield : welcome, throwHeld: true, swapHeld: true, interactHeld: true, jumpHeld: true })
    events.push({ type: 'respawn', playerId: p.id, x: p.x, y: p.y })
  }
}

export const comeBackLater = (state, player) => { player.respawnAt = state.tick + wait }

// minutes: the time limit from the settings; 0 for none.
export const cleanMinutes = (minutes) => (Number.isInteger(minutes) && minutes >= 0 && minutes <= mostMinutes ? minutes : 0)

// Whole seconds still to play, or null when there is no limit.
export const secondsLeft = ({ endTick, startTick, tick }) =>
  (endTick ? Math.max(0, Math.ceil((endTick - Math.max(tick, startTick)) / CONFIG.stepsPerSecond)) : null)

export function finish(state, winnerId, events) {
  state.phase = 'over'
  state.winnerId = winnerId
  state.bullets = []
  state.grenades = []
  state.blasts = []
  events.push({ type: 'over', winnerId })
}

// Below 0 when a did better than b.
const compare = (a, b) => Number(a.left) - Number(b.left) || b.credit - a.credit || b.kills - a.kills || a.deaths - b.deaths

// Ends a round with respawning. Players who did exactly as well share a place, and if that is the first, nobody wins.
export function endRound(state, events) {
  if (!state.respawn || state.phase === 'over') return
  const order = [...state.players].sort(compare)
  order.forEach((p, i) => { p.place = i && compare(order[i - 1], p) === 0 ? order[i - 1].place : i + 1 })
  const draw = order.length > 1 && order[1].place === 1
  finish(state, draw ? null : order[0].id, events)
}

// What a round is worth in the global ranking. Pure: no browser code.
import { CONFIG } from '../config.js'

const { worth, knockout, accuracy, fewestShots } = CONFIG.points

export const BOT_LEVELS = ['easy', 'normal', 'hard']

const valueOf = (player) => (BOT_LEVELS.includes(player.bot) ? worth[player.bot] : worth.person)

// players: everybody in the round, { id, bot? }. you: your id. beaten: the ids of those knocked out before you.
// credit: only for a round with respawning, where knockouts count by it and nobody is outlasted. See src/sim/respawn.js.
export function roundPoints({ players, you, beaten, kills, shots, hits, credit = null }) {
  const others = players.filter((p) => p.id !== you)
  if (!others.length) return 0
  const total = (list) => list.reduce((sum, p) => sum + valueOf(p), 0)
  const outlasted = credit === null ? total(others.filter((p) => beaten.includes(p.id))) : 0
  const knockouts = (credit === null ? Math.min(kills, others.length) : Math.max(0, credit)) * (total(others) / others.length) * knockout
  const hitting = Math.min(1, hits / Math.max(fewestShots, shots))
  return Math.round((outlasted + knockouts) * (1 + hitting * accuracy))
}

// Whether this player won: the last one standing or, with respawning, whoever did best. Nobody wins a round alone.
export const hasWon = ({ phase, winnerId, players }, you) => phase === 'over' && winnerId === you && players.length > 1

// The most anybody can get in one round. firestore.rules has the same number.
export const MOST_POINTS = Math.round((CONFIG.match.maxPlayers - 1) * worth.person * (1 + knockout) * (1 + accuracy))

const MOST_KILLS = CONFIG.match.maxPlayers - 1
const MOST_SHOTS = 500

// What goes to the ranking for one round. A long one with respawning can be worth more than firestore.rules allow
// for a single round, so it counts as several.
export function asRounds({ points, wins, kills, shots, hits }) {
  const count = Math.max(1, Math.ceil(points / MOST_POINTS), Math.ceil(kills / MOST_KILLS), Math.ceil(shots / MOST_SHOTS))
  const share = (total, i) => Math.floor((total * (i + 1)) / count) - Math.floor((total * i) / count)
  return Array.from({ length: count }, (_, i) => ({
    points: share(points, i), wins: i ? 0 : wins, kills: share(kills, i), shots: share(shots, i), hits: Math.min(share(shots, i), share(hits, i)),
  }))
}

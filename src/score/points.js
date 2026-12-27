// What a round is worth in the global ranking. Pure: no browser code.
import { CONFIG } from '../config.js'

const { worth, knockout, accuracy, fewestShots } = CONFIG.points

export const BOT_LEVELS = ['easy', 'normal', 'hard']

const valueOf = (player) => (BOT_LEVELS.includes(player.bot) ? worth[player.bot] : worth.person)

// players: everybody in the round, { id, bot? }. you: your id. beaten: the ids of those knocked out before you.
export function roundPoints({ players, you, beaten, kills, shots, hits }) {
  const others = players.filter((p) => p.id !== you)
  if (!others.length) return 0
  const total = (list) => list.reduce((sum, p) => sum + valueOf(p), 0)
  const outlasted = total(others.filter((p) => beaten.includes(p.id)))
  const knockouts = Math.min(kills, others.length) * (total(others) / others.length) * knockout
  const hitting = Math.min(1, hits / Math.max(fewestShots, shots))
  return Math.round((outlasted + knockouts) * (1 + hitting * accuracy))
}

// The most anybody can get in one round. firestore.rules has the same number.
export const MOST_POINTS = Math.round((CONFIG.match.maxPlayers - 1) * worth.person * (1 + knockout) * (1 + accuracy))

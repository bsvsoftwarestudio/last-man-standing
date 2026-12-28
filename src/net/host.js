// The authority for one round: owns the state, runs the bots and collects everybody's inputs.
// It runs in this browser now, in the room creator's browser in Iteration 2, or on a server.
import { botInput, createBot } from '../bots/bot.js'
import { CONFIG } from '../config.js'
import { createState, removePlayer, step } from '../sim/index.js'
import { endRound } from '../sim/respawn.js'

export class Host {
  // players: [{ id, name, color, bot?: 'easy' | 'normal' | 'hard' }]
  constructor({ level, players, seed, countdown, fallDamage, hazards, respawn, minutes }) {
    this.state = createState({ level, players, seed, countdown, fallDamage, hazards, respawn, minutes })
    this.bots = players.filter((p) => p.bot).map((p, i) => createBot(p.id, p.bot, seed + (i + 1) * 7919))
    this.inputs = {}
    this.pending = []
  }

  setInput(playerId, input) {
    this.inputs[playerId] = input
  }

  // How far behind somebody elsewhere sees the others. Changes gradually, so that no bullet skips past.
  setDelay(playerId, steps) {
    const player = this.state.players.find((p) => p.id === playerId)
    const wanted = Math.max(0, Math.min(CONFIG.net.maxDelay, steps))
    player.delay += Math.sign(wanted - player.delay)
  }

  leave(playerId) {
    delete this.inputs[playerId]
    this.pending.push(...removePlayer(this.state, playerId))
  }

  // Only for rounds with respawning, before their time is up or when they have no limit.
  end() {
    endRound(this.state, this.pending)
  }

  step() {
    const inputs = { ...this.inputs }
    for (const bot of this.bots) inputs[bot.id] = botInput(bot, this.state)
    const events = [...this.pending, ...step(this.state, inputs)]
    this.pending = []
    return events
  }
}

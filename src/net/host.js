// The authority for one round: owns the state, runs the bots and collects everybody's inputs.
// It runs in this browser now, in the room creator's browser in Iteration 2, or on a server.
import { botInput, createBot } from '../bots/bot.js'
import { CONFIG, PLAYER_COLORS } from '../config.js'
import { addPlayer, createState, removePlayer, step } from '../sim/index.js'
import { endRound } from '../sim/respawn.js'

export class Host {
  // players: [{ id, name, color, bot?: 'easy' | 'normal' | 'hard' }]
  constructor({ level, players, seed, countdown, fallDamage, hazards, respawn, minutes, open }) {
    this.state = createState({ level, players, seed, countdown, fallDamage, hazards, respawn, minutes, open })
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

  // Lets somebody into an open round: { id, name, color }, the colour being the one they would like. When it is full,
  // a bot makes way. Returns the player as added, or null when there is no room.
  enter({ id, name, color }) {
    const { state } = this
    const here = () => state.players.filter((p) => !p.left)
    if (!state.open || state.phase === 'over' || state.players.length >= CONFIG.match.mostInRound || state.players.some((p) => p.id === id)) return null
    if (here().length >= CONFIG.match.maxPlayers) {
      const bot = here().findLast((p) => this.bots.some((b) => b.id === p.id))
      if (!bot) return null
      this.leave(bot.id)
      this.bots = this.bots.filter((b) => b.id !== bot.id)
    }
    const free = [color, ...PLAYER_COLORS].find((c) => !here().some((p) => p.color === c))
    const player = { id, name, color: free }
    this.pending.push({ type: 'enter', player })
    return addPlayer(state, player)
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

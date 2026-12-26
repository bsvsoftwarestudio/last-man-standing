// Starts and stops rounds. Loaded only when the first round starts, because Phaser is large.
import Phaser from 'phaser'
import { CONFIG } from '../config.js'
import { createLocalTransport } from '../net/localTransport.js'
import { ArenaScene } from './ArenaScene.js'
import { createKeyboard } from './keyboard.js'
import { createSession } from './session.js'
import { playSound } from './sounds.js'

const OUTRO_STEPS = 100 // time to see the last hit before the results

let game = null
let session = null

function getGame(parent) {
  if (game) return Promise.resolve(game)
  return new Promise((resolve) => {
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      backgroundColor: '#0e1424',
      banner: false,
      audio: { noAudio: true },
      input: { keyboard: false, mouse: false, touch: false, gamepad: false },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: CONFIG.world.width, height: CONFIG.world.height },
      callbacks: { postBoot: (g) => resolve(g) },
    })
    game.scene.add('arena', ArenaScene, false)
  })
}

// Ctrl opens doors and W jumps, but together they close the tab, which a page cannot prevent. So ask first.
window.addEventListener('beforeunload', (e) => {
  if (session?.state.phase === 'playing') e.preventDefault()
})

// round: what the transport needs. onHud gets a small summary whenever a step changes it;
// onOver gets the final standings.
export async function startRound(parent, round, { onHud, onFeed, onOver }) {
  const g = await getGame(parent)
  stopRound()
  const transport = createLocalTransport(round)
  let overFor = 0
  const current = createSession({
    transport,
    keyboard: createKeyboard(),
    onEvents(events) {
      g.scene.getScene('arena').onEvents(events)
      for (const e of events) if (e.type === 'eliminated') onFeed(e)
    },
    onStep(state) {
      const countdown = Math.max(0, Math.ceil((state.startTick - state.tick) / CONFIG.stepsPerSecond))
      if (state.tick <= state.startTick && (state.startTick - state.tick) % CONFIG.stepsPerSecond === 0) {
        playSound(countdown ? 'count' : 'go')
      }
      const me = state.players.find((p) => p.id === transport.playerId)
      onHud({
        health: me.health, legWounds: me.legWounds, ammo: me.ammo, machineGunRounds: me.machineGunRounds, grenades: me.grenades, alive: me.alive, countdown,
        playersLeft: state.players.filter((p) => p.alive).length,
      })
      if (state.phase === 'over' && ++overFor === OUTRO_STEPS) {
        onOver({
          winnerId: state.winnerId,
          standings: state.players.map(({ id, name, color, place, kills, shots, hits }) => ({ id, name, color, place, kills, shots, hits }))
            .sort((a, b) => a.place - b.place),
        })
      }
    },
  })
  session = current
  g.loop.wake()
  g.scene.start('arena', { session: current })
}

export function setPaused(paused) {
  if (session) session.paused = paused
}

// Practice only. A referee elsewhere would never accept this.
// changes: any of health, legWounds, machineGunRounds and grenades.
export function setPracticeCondition(changes) {
  const { state, playerId } = session.transport
  if (state.players.length === 1) Object.assign(state.players.find((p) => p.id === playerId), changes)
}

export function stopRound() {
  if (!session) return
  game.scene.stop('arena')
  session.destroy()
  session = null
  game.loop.sleep()
}

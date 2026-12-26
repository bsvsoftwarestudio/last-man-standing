// Starts and stops rounds. Loaded only when the first round starts, because Phaser is large.
import Phaser from 'phaser'
import { CONFIG } from '../config.js'
import { createLocalTransport } from '../net/localTransport.js'
import { ArenaScene } from './ArenaScene.js'
import { createKeyboard } from './keyboard.js'
import { getGeometry } from '../sim/collision.js'
import { doorInReach } from '../sim/movers.js'
import { createSession } from './session.js'
import { playSound } from './sounds.js'
import { clearTouch, readTouch } from './touch.js'
import { view } from './view.js'

const OUTRO_STEPS = 100 // time to see the last hit before the results

// Sharp enough on a phone without drawing three times as many pixels as anybody can see.
const PIXELS = Math.min(2, window.devicePixelRatio || 1)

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
      // On a computer the whole arena is fitted in. On a touch screen the canvas is the screen, and a camera follows.
      scale: view.touch
        ? { mode: Phaser.Scale.NONE, width: parent.clientWidth * PIXELS, height: parent.clientHeight * PIXELS, zoom: 1 / PIXELS }
        : { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: CONFIG.world.width, height: CONFIG.world.height },
      callbacks: { postBoot: (g) => resolve(g) },
    })
    game.scene.add('arena', ArenaScene, false)
    if (view.touch) {
      new ResizeObserver(() => {
        const { clientWidth, clientHeight } = parent
        if (clientWidth && clientHeight) game.scale.resize(clientWidth * PIXELS, clientHeight * PIXELS)
      }).observe(parent)
    }
  })
}

// Ctrl opens doors and W jumps, but together they close the tab, which a page cannot prevent. So ask first.
window.addEventListener('beforeunload', (e) => {
  if (session?.state.phase === 'playing') e.preventDefault()
})

// The keyboard and the on-screen controls together, so a tablet with a keyboard can use either.
function createControls() {
  const keyboard = createKeyboard()
  clearTouch()
  return { ...keyboard, read: () => readTouch(keyboard.read()) }
}

function doorNearby(state, player) {
  const door = doorInReach(getGeometry(state.level), player)
  return door < 0 ? 'none' : state.doorLocks[door] > 0 ? 'locked' : 'ready'
}

// round: what the transport needs. onHud gets a small summary whenever a step changes it;
// onOver gets the final standings.
export async function startRound(parent, round, { onHud, onFeed, onOver }) {
  const g = await getGame(parent)
  stopRound()
  const transport = createLocalTransport(round)
  let overFor = 0
  const current = createSession({
    transport,
    keyboard: createControls(),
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
        door: view.touch ? doorNearby(state, me) : 'none',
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

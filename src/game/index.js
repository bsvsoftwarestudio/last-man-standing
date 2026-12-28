// Starts and stops rounds. Loaded only when the first round starts, because Phaser is large.
import Phaser from 'phaser'
import { CONFIG } from '../config.js'
import { whileHidden } from '../online/awake.js'
import { ArenaScene } from './ArenaScene.js'
import { createKeyboard } from './keyboard.js'
import { getGeometry } from '../sim/collision.js'
import { doorInReach } from '../sim/movers.js'
import { secondsLeft } from '../sim/respawn.js'
import { ROUNDS, weapon, weaponsOf } from '../sim/weapons.js'
import { createSession } from './session.js'
import { playSound } from './sounds.js'
import { clearTouch, readChoice, readTouch } from './touch.js'
import { SHARP, view } from './view.js'

const OUTRO_STEPS = 100 // time to see the last hit before the results

// Sharp enough on a phone without drawing three times as many pixels as anybody can see.
const PIXELS = Math.min(2, window.devicePixelRatio || 1)

let game = null
let booted = null
let session = null
let stopTicking = null
let count = null // tells what this player did in the round, unless it has been told

function getGame(parent) {
  booted ??= new Promise((resolve) => {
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
        : { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: Math.round(CONFIG.world.width * SHARP), height: Math.round(CONFIG.world.height * SHARP) },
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
  return booted
}

// A long round with respawning still counts when the page is closed in the middle of it.
window.addEventListener('pagehide', () => count?.())

// Ctrl switches guns and W jumps, but together they close the tab, which a page cannot prevent. So ask first.
window.addEventListener('beforeunload', (e) => {
  if (session?.state.phase === 'playing') e.preventDefault()
})

// The keyboard and the on-screen controls together, so a tablet with a keyboard can use either.
function createControls(transport) {
  const keyboard = createKeyboard()
  clearTouch()
  return { ...keyboard, read: () => readChoice(readTouch(keyboard.read()), transport.state.players.find((p) => p.id === transport.playerId)) }
}

function doorNearby(state, player) {
  const door = doorInReach(getGeometry(state.level), player)
  return door < 0 ? 'none' : state.doorLocks[door] > 0 ? 'locked' : 'ready'
}

// Call and wait for this before startRound. With a level, it also draws that arena ahead of time.
export async function prepare(parent, level) {
  const g = await getGame(parent)
  if (session) return
  g.loop.wake()
  if (level) g.scene.getScene('arena').drawAhead(level)
  g.loop.sleep()
}

// online: keep going while the page is hidden. onHud gets a small summary whenever a step
// changes it; onEnter gets somebody who joins later; blood: how much of it to show ('none', 'some' or 'lots'); onOver gets the final standings; onCounted what this
// player did, once: when the round ends, or when they leave it after being knocked out or with respawning on. Resolves once the arena has been drawn.
export function startRound(transport, { online, blood, onHud, onFeed, onEnter, onOver, onCounted }) {
  const g = game
  stopRound()
  const scene = g.scene.getScene('arena')
  let drawn = false
  let overFor = 0
  let beaten = null // who was out before this player, once this player is
  count = () => {
    const { players, winnerId, phase, respawn } = transport.state
    const over = phase === 'over'
    if (!over && !beaten && !respawn) return // left while still in it
    const me = players.find((p) => p.id === transport.playerId)
    count = null
    if (respawn && !me.shots && !me.kills) return // only looked in
    onCounted({
      won: over && !respawn && winnerId === me.id, // nobody is the last one standing when everybody comes back
      beaten: over ? players.filter((p) => p.place > me.place).map((p) => p.id) : beaten,
      kills: me.kills, shots: me.shots, hits: me.hits, credit: respawn ? me.credit : null,
    })
  }
  const current = createSession({
    transport,
    keyboard: createControls(transport),
    online,
    onEvents(events) {
      if (drawn) scene.onEvents(events)
      for (const e of events) {
        if (e.type === 'enter') {
          onEnter(e.player)
          onFeed({ playerId: e.player.id, by: null, cause: 'enter' })
        }
        if (e.type !== 'eliminated') continue
        onFeed(e)
        if (e.playerId === transport.playerId) beaten = transport.state.players.filter((p) => !p.alive && p.id !== e.playerId).map((p) => p.id)
      }
    },
    onStep(state) {
      const countdown = Math.max(0, Math.ceil((state.startTick - state.tick) / CONFIG.stepsPerSecond))
      if (state.tick <= state.startTick && (state.startTick - state.tick) % CONFIG.stepsPerSecond === 0) {
        playSound(countdown ? 'count' : 'go')
      }
      const me = state.players.find((p) => p.id === transport.playerId)
      const timeLeft = secondsLeft(state)
      const lastSeconds = state.endTick - state.tick
      if (state.phase === 'playing' && lastSeconds > 0 && lastSeconds <= 5 * CONFIG.stepsPerSecond && lastSeconds % CONFIG.stepsPerSecond === 0) playSound('count')
      onHud({
        health: me.health, legWounds: me.legWounds, grenades: me.grenades, alive: me.alive, countdown,
        gun: weapon(me), guns: weaponsOf(me).length, ...Object.fromEntries(Object.values(ROUNDS).map((field) => [field, me[field]])),
        door: view.touch ? doorNearby(state, me) : 'none',
        stalled: !!transport.stalled,
        playersLeft: state.players.filter((p) => p.alive).length,
        alone: online && state.players.filter((p) => !p.left).length === 1,
        respawn: state.respawn, timeLeft, kills: me.kills, deaths: me.deaths,
        backIn: state.respawn && !me.alive ? Math.max(1, Math.ceil((me.respawnAt - state.tick) / CONFIG.stepsPerSecond)) : 0,
      })
      if (state.phase === 'over') count?.()
      if (state.phase === 'over' && ++overFor === OUTRO_STEPS) {
        onOver({
          winnerId: state.winnerId,
          respawn: state.respawn,
          standings: state.players.map(({ id, name, color, place, kills, deaths, credit, shots, hits }) => ({ id, name, color, place, kills, deaths, credit, shots, hits }))
            .sort((a, b) => a.place - b.place),
        })
      }
    },
  })
  session = current
  if (online) stopTicking = whileHidden((ms) => current.update(ms))
  g.loop.wake()
  return new Promise((resolve) => {
    scene.events.once(Phaser.Scenes.Events.CREATE, () => {
      drawn = true
      resolve()
    })
    g.scene.start('arena', { session: current, blood })
  })
}

export function setPaused(paused) {
  if (session) session.paused = paused
}

// Only for whoever's browser is the referee, in a round with respawning.
export const endRound = () => session?.transport.end?.()

// Practice only. A referee elsewhere would never accept this.
// changes: any of health, legWounds, grenades and the rounds for each gun.
export function setPracticeCondition(changes) {
  const { state, playerId } = session.transport
  if (state.players.length === 1) Object.assign(state.players.find((p) => p.id === playerId), changes)
}

export function stopRound() {
  if (!session) return
  count?.()
  count = null
  stopTicking?.()
  stopTicking = null
  game.scene.stop('arena')
  session.destroy()
  session = null
  game.loop.sleep()
}

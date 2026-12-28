// What the buttons do: the link between the interface and the game.
import { loadBuiltIn } from '../game/levels.js'
import { setSound, unlockSound } from '../game/sounds.js'
import { enterFullscreen, undoZoom, view } from '../game/view.js'
import { applyTuning, loadTuning, resetTuning, SHOW_TUNING } from '../game/tuning.js'
import { createLocalTransport } from '../net/localTransport.js'
import { addBots, withColors } from '../net/room.js'
import { enterMenu, updateBeforeRound } from '../pwa/update.js'
import { countRound, playerName, sync } from './ranking.js'
import { getStore, setHud, setSettings, setStore } from './store.js'

const PLAYER_ID = 'you'

let game = null // loaded with the first round, or on entering a room
let latest = 0 // the round being started, so that leaving while it loads calls it off
let feedId = 0
const FEED_TIME = 4000 // ms that a knockout stays on the screen

export const play = () => start(false)
export const practise = () => start(true)

// What every button that leads to a round does first, because browsers want a tap for these.
export function readyToPlay() {
  unlockSound()
  enterFullscreen()
  undoZoom()
  view.wide = getStore().settings.wide
  setSound(getStore().settings)
}

// Loads the game, and draws the arena once it is known, while people wait in a room.
export async function prepareGame(level) {
  try {
    game ??= await import('../game/index.js')
    await game.prepare(document.getElementById('arena'), level)
  } catch {
    // playRound tries again, and says so if that fails too.
  }
}

// Shows the loading screen, and waits until it can be seen: what follows may keep a phone busy.
export function showLoading() {
  setStore({ screen: 'loading', paused: false })
  return painted()
}

const painted = () => new Promise((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(resolve))
  setTimeout(resolve, 200) // a hidden page is never drawn
})

async function start(practice) {
  if (getStore().screen === 'loading') return
  readyToPlay()
  const updating = updateBeforeRound('play')
  await showLoading()
  if (updating) return // the page is about to reload
  const mine = latest
  const level = await loadBuiltIn(getStore().settings.arena)
  if (mine !== latest) return
  resetTuning()
  const { bots, difficulty, fallDamage, hazards, respawn, minutes } = getStore().settings
  const you = { id: PLAYER_ID, name: playerName().trim() || 'You', color: 0 }
  const players = withColors(addBots([you], practice ? 0 : bots, difficulty))
  return playRound({
    transport: createLocalTransport({
      playerId: PLAYER_ID, level, players, fallDamage, hazards, respawn: respawn && !practice, minutes, countdown: practice ? 0 : undefined, seed: Math.floor(Math.random() * 2 ** 31),
    }),
    players,
    practice,
  })
}

// Any round, however it is refereed.
export async function playRound({ transport, players, practice = false }) {
  const mine = ++latest
  let everybody = players // others may join while it goes on
  resetTuning()
  setStore({
    screen: 'loading', practice, error: null, paused: false, tuning: false, hud: null, feed: [], results: null, score: null,
    players, playerId: transport.playerId,
  })
  try {
    game ??= await import('../game/index.js')
    const arena = document.getElementById('arena')
    await game.prepare(arena)
    if (mine !== latest) return
    await game.startRound(transport, {
      online: !!getStore().room,
      blood: getStore().settings.blood,
      onHud: setHud,
      onFeed: addToFeed,
      onEnter(player) {
        everybody = [...everybody, player]
        setStore({ players: everybody })
      },
      onCounted: (played) => { if (!practice) countRound({ ...played, players: everybody, you: transport.playerId }) },
      onOver: (results) => setStore({ screen: 'results', paused: false, results }),
    })
    if (mine !== latest) return
    // After the level has been checked against the real values.
    if (practice && SHOW_TUNING) applyTuning(loadTuning())
    setStore({ screen: 'playing' })
  } catch (error) {
    console.error(error)
    if (mine !== latest) return
    backToMenu()
    setStore({ error: 'The game could not be loaded. Check your connection and try again.' })
  }
}

function addToFeed({ playerId, by, cause }) {
  const id = ++feedId
  setStore({ feed: [...getStore().feed, { id, playerId, by, cause }].slice(-4) })
  setTimeout(() => setStore({ feed: getStore().feed.filter((e) => e.id !== id) }), FEED_TIME)
}

// Online the round goes on for everybody else, so this only opens the menu.
export function setPaused(paused) {
  if (getStore().screen !== 'playing') return
  if (!getStore().room) game.setPaused(paused)
  setStore({ paused })
}

export function resume() {
  enterFullscreen()
  undoZoom()
  setPaused(false)
}

// A timed game can be ended before its time is up.
export function endRound() {
  game.endRound()
  resume()
}

export function toggleView() {
  view.wide = !view.wide
  setSettings({ wide: view.wide })
}

export const setPracticeCondition = (changes) => game.setPracticeCondition(changes)

// Online, showing the menu goes together with leaving the room: see leaveRoom in online.js.
export function backToMenu() {
  stopRound()
  setStore({ screen: 'menu', practice: false, paused: false, room: null })
  enterMenu()
  sync()
}

// From the results back to the room.
export function showRoom() {
  stopRound()
  setStore({ screen: 'room', paused: false })
}

function stopRound() {
  latest++
  game?.stopRound()
  resetTuning()
}

export function changeSettings(changes) {
  setSettings(changes)
  setSound(getStore().settings)
}

export function toggleMute() {
  changeSettings({ muted: !getStore().settings.muted })
}

export const playerInfo = (id) => getStore().players.find((p) => p.id === id)
export const isYou = (id) => id === getStore().playerId

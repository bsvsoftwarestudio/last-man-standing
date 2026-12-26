// What the buttons do: the link between the interface and the game.
import { PLAYER_COLORS } from '../config.js'
import { setSound, unlockSound } from '../game/sounds.js'
import { enterFullscreen, view } from '../game/view.js'
import { applyTuning, loadTuning, resetTuning } from '../game/tuning.js'
import { loadBuiltInLevel } from '../level/levels/index.js'
import { enterMenu, updateBeforeRound } from '../pwa/update.js'
import { getStore, setHud, setSettings, setStore } from './store.js'

const BOT_NAMES = ['Rusty', 'Pixel', 'Bolt', 'Nova', 'Ziggy', 'Moss', 'Ember', 'Dash', 'Quill']
const PLAYER_ID = 'you'

let game = null // loaded with the first round
let feedId = 0

export const play = () => start(false)
export const practise = () => start(true)

async function start(practice) {
  if (getStore().screen === 'loading') return
  unlockSound()
  enterFullscreen()
  view.wide = getStore().settings.wide
  setSound(getStore().settings)
  if (updateBeforeRound()) return
  resetTuning()
  setStore({ screen: 'loading', practice, error: null, paused: false, tuning: false, hud: null, feed: [], results: null })
  try {
    game ??= await import('../game/index.js')
    const { name, bots, difficulty } = getStore().settings
    await game.startRound(document.getElementById('arena'), {
      playerId: PLAYER_ID,
      level: loadBuiltInLevel(),
      countdown: practice ? 0 : undefined,
      seed: Math.floor(Math.random() * 2 ** 31),
      players: [
        { id: PLAYER_ID, name: name.trim() || 'You', color: PLAYER_COLORS[0] },
        ...BOT_NAMES.slice(0, practice ? 0 : bots).map((bot, i) => ({ id: `bot${i + 1}`, name: bot, color: PLAYER_COLORS[i + 1], bot: difficulty })),
      ],
    }, {
      onHud: setHud,
      onFeed: addToFeed,
      onOver: (results) => setStore({ screen: 'results', results }),
    })
    // After the level has been checked against the real values.
    if (practice) applyTuning(loadTuning())
    setStore({ screen: 'playing' })
  } catch (error) {
    console.error(error)
    setStore({ screen: 'menu', error: 'The game could not be loaded. Check your connection and try again.' })
    enterMenu()
  }
}

function addToFeed({ playerId, by }) {
  setStore({ feed: [...getStore().feed, { id: ++feedId, playerId, by }].slice(-4) })
}

export function setPaused(paused) {
  if (getStore().screen !== 'playing') return
  game.setPaused(paused)
  setStore({ paused })
}

export function resume() {
  enterFullscreen()
  setPaused(false)
}

export function toggleView() {
  view.wide = !view.wide
  setSettings({ wide: view.wide })
}

export const setPracticeCondition = (changes) => game.setPracticeCondition(changes)

export function backToMenu() {
  game?.stopRound()
  resetTuning()
  setStore({ screen: 'menu', practice: false, paused: false })
  enterMenu()
}

export function changeSettings(changes) {
  setSettings(changes)
  setSound(getStore().settings)
}

export function toggleMute() {
  changeSettings({ muted: !getStore().settings.muted })
}

export function playerInfo(id) {
  if (id === PLAYER_ID) return { name: getStore().settings.name.trim() || 'You', color: PLAYER_COLORS[0] }
  const i = Number(id.slice(3))
  return { name: BOT_NAMES[i - 1], color: PLAYER_COLORS[i] }
}

export const isYou = (id) => id === PLAYER_ID

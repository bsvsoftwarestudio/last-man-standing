// A tiny store. Components re-render only when the part they read has changed,
// so React is not involved in drawing frames.
import { useSyncExternalStore } from 'react'
import { cleanKeys, cleanLetters, setKeys } from '../game/keys.js'
import { cleanLayout } from '../game/layout.js'
import { cleanMinutes } from '../sim/respawn.js'

const SETTINGS_KEY = 'lms-settings'
// keys, layout: null for the usual ones. letters: see keyName.
export const DEFAULT_SETTINGS = { name: 'You', bots: 5, difficulty: 'normal', volume: 0.6, muted: false, wide: false, onlineBots: 5, arena: '', fallDamage: true, hazards: true, respawn: true, minutes: 5, publicRoom: true, blood: 'some', keys: null, letters: {}, layout: null }

// Raised when a starting value changes for everybody, also for those who have played before: a saved value does not
// say whether somebody chose it. RENEWED: the ones that changed.
const EDITION = 2
const RENEWED = ['respawn', 'onlineBots', 'blood']

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {}
    if (saved.edition !== EDITION) for (const name of RENEWED) delete saved[name]
    const s = { ...DEFAULT_SETTINGS }
    if (typeof saved.name === 'string') s.name = saved.name.slice(0, 12)
    if (Number.isInteger(saved.bots) && saved.bots >= 1 && saved.bots <= 9) s.bots = saved.bots
    if (Number.isInteger(saved.onlineBots) && saved.onlineBots >= 0 && saved.onlineBots <= 9) s.onlineBots = saved.onlineBots
    if (['easy', 'normal', 'hard'].includes(saved.difficulty)) s.difficulty = saved.difficulty
    if (typeof saved.arena === 'string') s.arena = saved.arena // one that no longer exists means the first
    if (saved.volume >= 0 && saved.volume <= 1) s.volume = saved.volume
    s.muted = saved.muted === true
    s.wide = saved.wide === true
    if (typeof saved.hazards === 'boolean') s.hazards = saved.hazards
    if (typeof saved.respawn === 'boolean') s.respawn = saved.respawn
    s.minutes = cleanMinutes(saved.minutes) || DEFAULT_SETTINGS.minutes
    if (typeof saved.publicRoom === 'boolean') s.publicRoom = saved.publicRoom
    if (['none', 'some', 'lots'].includes(saved.blood)) s.blood = saved.blood
    if (typeof saved.fallDamage === 'boolean') s.fallDamage = saved.fallDamage
    s.keys = cleanKeys(saved.keys)
    s.letters = cleanLetters(saved.letters)
    s.layout = cleanLayout(saved.layout)
    return s
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

let state = {
  screen: 'menu', // menu | connecting | room | loading | playing | results
  room: null, // while in an online room: { code, host, playerId, members, playing, listed, arena, rules }. listed: whether it is in the list of open rooms; null for not known yet
  connecting: '',
  players: [], // in this round: { id, name, color }
  playerId: null, // you
  practice: false, // alone, with no ending
  paused: false,
  tuning: false, // practice settings shown, on a touch screen
  error: null,
  asking: null, // what goes on once the player has a name: see withName in ranking.js
  hud: null,
  feed: [],
  results: null,
  score: null, // points of the round just played: { points, sent }
  ranking: { handle: null, waiting: 0, me: null, problem: null }, // see ranking.js. me: this month's { points, place }
  settings: loadSettings(),
}
const listeners = new Set()
setKeys(state.settings.keys)

export const getStore = () => state

export function setStore(changes) {
  state = { ...state, ...changes }
  for (const listener of listeners) listener()
}

// Called every step, but only passes on real changes.
export function setHud(hud) {
  const old = state.hud
  if (old && Object.keys(hud).every((key) => old[key] === hud[key])) return
  setStore({ hud })
}

export function setSettings(changes) {
  const settings = { ...state.settings, ...changes }
  setKeys(settings.keys)
  setStore({ settings })
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, edition: EDITION }))
  } catch {
    // Storage can be blocked; settings then last until the tab closes.
  }
}

export function useStore(select) {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, () => select(state))
}

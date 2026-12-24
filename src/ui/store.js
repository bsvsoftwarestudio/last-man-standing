// A tiny store. Components re-render only when the part they read has changed,
// so React is not involved in drawing frames.
import { useSyncExternalStore } from 'react'

const SETTINGS_KEY = 'lms-settings'
export const DEFAULT_SETTINGS = { name: 'You', bots: 5, difficulty: 'normal', volume: 0.6, muted: false }

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {}
    const s = { ...DEFAULT_SETTINGS }
    if (typeof saved.name === 'string') s.name = saved.name.slice(0, 12)
    if (Number.isInteger(saved.bots) && saved.bots >= 1 && saved.bots <= 9) s.bots = saved.bots
    if (['easy', 'normal', 'hard'].includes(saved.difficulty)) s.difficulty = saved.difficulty
    if (saved.volume >= 0 && saved.volume <= 1) s.volume = saved.volume
    s.muted = saved.muted === true
    return s
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

let state = {
  screen: 'menu', // menu | loading | playing | results
  practice: false, // alone, with no ending
  paused: false,
  error: null,
  hud: null,
  feed: [],
  results: null,
  settings: loadSettings(),
}
const listeners = new Set()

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
  setStore({ settings })
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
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

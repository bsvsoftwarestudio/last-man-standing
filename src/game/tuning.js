// Practice only: lets the movement values be changed while playing. Real rounds always use
// config.js as written, because levels and bot routes are checked against those values.
import { CONFIG } from '../config.js'

// Whether practice shows its sliders. Off for players; turn it on here to try out movement values.
export const SHOW_TUNING = false

// key in CONFIG.player, label, min, max, step
export const TUNABLE = [
  ['speed', 'Top speed', 1, 10, 0.1],
  ['groundAccel', 'Ground grip', 0.1, 3, 0.05],
  ['airAccel', 'Air control', 0, 2, 0.05],
  ['jumpHeight', 'Jump height', 40, 250, 5],
  ['gravity', 'Gravity', 0.2, 2, 0.05],
  ['maxFall', 'Top fall speed', 5, 19, 0.5],
  ['jumpBuffer', 'Early jump help', 0, 20, 1],
  ['coyote', 'Late jump help', 0, 20, 1],
]

const DEFAULTS = Object.fromEntries(TUNABLE.map(([key]) => [key, CONFIG.player[key]]))
const STORAGE_KEY = 'lms-tuning'

export const defaultTuning = () => ({ ...DEFAULTS })

export function loadTuning() {
  const values = defaultTuning()
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {}
    for (const [key, , min, max] of TUNABLE) if (saved[key] >= min && saved[key] <= max) values[key] = saved[key]
  } catch {
    // Unreadable or blocked storage: start from the defaults.
  }
  return values
}

export function saveTuning(values) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(values))
  } catch {
    // The values then last until practice ends.
  }
}

export const applyTuning = (values) => Object.assign(CONFIG.player, values)
export const resetTuning = () => Object.assign(CONFIG.player, DEFAULTS)

// Ready to paste into the player section of config.js.
export const tuningText = (values) => TUNABLE.map(([key]) => `${key}: ${values[key]},`).join('\n')

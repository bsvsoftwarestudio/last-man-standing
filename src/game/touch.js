// The on-screen controls write here and each step of the game reads from here, just like the
// keyboard. React only draws the buttons.
import { emptyInput } from '../sim/input.js'

const held = emptyInput()
const tapped = new Set() // pressed since the last read, even if already let go

export function holdTouch(action, on) {
  if (on && !held[action]) tapped.add(action)
  held[action] = on
}

export function readTouch(input) {
  for (const action of Object.keys(held)) if (held[action] || tapped.has(action)) input[action] = true
  tapped.clear()
  return input
}

export function clearTouch() {
  Object.assign(held, emptyInput())
  tapped.clear()
}

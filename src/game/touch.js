// The on-screen controls write here and each step of the game reads from here, just like the
// keyboard. React only draws the buttons.
import { emptyInput } from '../sim/input.js'
import { weapon, weaponsOf } from '../sim/weapons.js'

const SURE = 60 // steps that a choice is kept: a referee elsewhere may not have received every press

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

let chosen = null // { name, steps }: the weapon somebody picked in the display

export function chooseWeapon(name) {
  chosen = { name, steps: SURE }
}

// Presses "switch" by itself until the chosen weapon is in hand. It fires nothing on the way there.
export function readChoice(input, me) {
  if (!chosen) return input
  if (input.swap || !me.alive || !weaponsOf(me).includes(chosen.name) || chosen.steps-- <= 0) chosen = null
  else if (weapon(me) !== chosen.name) {
    input.swap = !me.swapHeld
    input.shoot = false
  }
  return input
}

export function clearTouch() {
  Object.assign(held, emptyInput())
  tapped.clear()
  chosen = null
}

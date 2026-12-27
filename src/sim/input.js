// The only way anything (human, bot, remote player) controls a character.
const KEYS = ['left', 'right', 'down', 'jump', 'shoot', 'interact', 'throw', 'swap']

// These act once each time they are pressed. When a connection breaks they are never taken as let go
// and pressed again: that would throw a grenade nobody meant to throw.
export const ONCE = packInput({ jump: true, interact: true, throw: true, swap: true })

export function emptyInput() {
  return { left: false, right: false, down: false, jump: false, shoot: false, interact: false, throw: false, swap: false }
}

// One byte per input, ready for network messages.
export function packInput(input) {
  return KEYS.reduce((bits, key, i) => bits | (input[key] ? 1 << i : 0), 0)
}

export function unpackInput(bits) {
  const input = emptyInput()
  KEYS.forEach((key, i) => { input[key] = (bits & (1 << i)) !== 0 })
  return input
}

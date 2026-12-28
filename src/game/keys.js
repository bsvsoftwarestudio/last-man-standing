// Which keys do what. Players can change them; their choice is kept with the other settings, on this device only.
// Physical key positions, so WASD works on every keyboard layout. Both Shifts count as one key, and so do both
// Ctrls and Alts. Mouse buttons can be used as keys too.
export const isMac = /mac/i.test(globalThis.navigator?.platform)

export const ACTIONS = {
  left: 'Move left',
  right: 'Move right',
  jump: 'Jump',
  down: 'Crawl, or drop off stairs',
  shoot: 'Shoot or stab',
  throw: 'Throw grenade',
  swap: 'Switch weapon',
  interact: 'Open or close door',
  mute: 'Mute',
  pause: 'Pause', // as Escape always does
}
const SLOTS = 2

export const DEFAULT_KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  shoot: ['Space', null],
  throw: ['KeyG', null],
  // Not Ctrl on a Mac: there it changes desktops together with the arrow keys.
  swap: [isMac ? 'Alt' : 'Control', 'KeyQ'],
  interact: ['Shift', 'KeyE'],
  mute: ['KeyM', null],
  pause: ['KeyP', null],
}

export const oneKey = (code) => code.replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1')

const isMouse = (code) => code.startsWith('Mouse')
export const mouseCode = (button) => `Mouse${button}`

// Keys that belong to the browser or the computer, Escape (always the menu) and Delete (empties a place in the editor).
// The side buttons of a mouse would go back to the previous page.
export function canUse(action, code) {
  if (!/^[A-Za-z0-9]{1,24}$/.test(code) || /^(Escape|Delete|Unidentified|CapsLock|ContextMenu|PrintScreen|Fn|F\d+|Meta.*|OS.*)$/.test(code)) return false
  return !isMouse(code) || (/^Mouse[012]$/.test(code) && action !== 'mute' && action !== 'pause')
}

// Whatever was saved, made safe to use: each key does one thing at most.
export function cleanKeys(saved) {
  if (!saved || typeof saved !== 'object') return null
  const used = new Set()
  return Object.fromEntries(Object.keys(ACTIONS).map((action) => [action, Array.from({ length: SLOTS }, (_, i) => {
    const code = saved[action]?.[i]
    if (typeof code !== 'string' || !canUse(action, code) || used.has(code)) return null
    used.add(code)
    return code
  })]))
}

// Puts a key (null for none) in one of an action's places. It stops doing what it did before.
export function assignKey(keys, action, slot, code) {
  const next = Object.fromEntries(Object.entries(keys).map(([name, codes]) => [name, codes.map((c) => (code && c === code ? null : c))]))
  next[action][slot] = code
  return next
}

let actions = new Map()

export function setKeys(keys) {
  actions = new Map(Object.entries(keys ?? DEFAULT_KEYS).flatMap(([action, codes]) => codes.filter(Boolean).map((code) => [code, action])))
}
setKeys(null)

export const actionOf = (code) => actions.get(oneKey(code))

const NAMES = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Control: 'Ctrl', Alt: isMac ? 'Option' : 'Alt',
  Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click',
}

// letters: what is printed on keys, as far as known. Only the browser's key events tell.
export function keyName(code, letters = {}) {
  return NAMES[code] ?? letters[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/([a-z])([A-Z])/g, '$1 $2')
}

export function cleanLetters(saved) {
  return Object.fromEntries(Object.entries(saved && typeof saved === 'object' ? saved : {}).filter(([code, letter]) => canUse('left', code) && typeof letter === 'string' && letter.length === 1))
}

export const keyNames = (keys, action, letters) => keys[action].filter(Boolean).map((code) => keyName(code, letters)).join(' or ')

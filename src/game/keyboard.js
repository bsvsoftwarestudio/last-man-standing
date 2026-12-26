import { emptyInput } from '../sim/input.js'

// Physical key positions, so WASD works on every keyboard layout.
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  ArrowUp: 'jump', KeyW: 'jump',
  Space: 'shoot',
  KeyG: 'throw',
  KeyQ: 'swap',
  KeyE: 'interact', ShiftLeft: 'interact', ShiftRight: 'interact',
}
// Not Ctrl on a Mac: there it changes desktops together with the arrow keys.
export const isMac = /mac/i.test(navigator.platform)
for (const code of isMac ? ['AltLeft', 'AltRight'] : ['ControlLeft', 'ControlRight']) KEYS[code] = 'swap'

export function createKeyboard() {
  const held = new Set()
  const tapped = new Set() // pressed since the last read, even if already let go
  const onDown = (e) => {
    const action = KEYS[e.code]
    // Shift, Ctrl and Option are game keys, so the other keys have to go on working while they are held.
    if (!action || e.metaKey || (e.altKey && !isMac)) return
    if (e.target instanceof Element && e.target.closest('input, select, button, [role=dialog]')) return
    e.preventDefault()
    if (e.repeat) return
    held.add(e.code)
    tapped.add(action)
  }
  const onUp = (e) => {
    // A Mac never reports keys let go while Cmd is down, so forget them all rather than leave one stuck.
    if (e.code.startsWith('Meta')) held.clear()
    else held.delete(e.code)
  }
  const clear = () => {
    held.clear()
    tapped.clear()
  }
  window.addEventListener('keydown', onDown)
  window.addEventListener('keyup', onUp)
  window.addEventListener('blur', clear)

  return {
    read() {
      const input = emptyInput()
      for (const code of held) input[KEYS[code]] = true
      for (const action of tapped) input[action] = true
      tapped.clear()
      return input
    },
    clear,
    destroy() {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', clear)
    },
  }
}

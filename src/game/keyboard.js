import { emptyInput } from '../sim/input.js'

// Physical key positions, so WASD works on every keyboard layout.
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
  KeyF: 'shoot', KeyJ: 'shoot',
  KeyE: 'interact', KeyK: 'interact',
}

export function createKeyboard() {
  const held = new Set()
  const tapped = new Set() // pressed since the last read, even if already let go
  const onDown = (e) => {
    const action = KEYS[e.code]
    if (!action || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof Element && e.target.closest('input, select, button, [role=dialog]')) return
    e.preventDefault()
    if (e.repeat) return
    held.add(e.code)
    tapped.add(action)
  }
  const onUp = (e) => held.delete(e.code)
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

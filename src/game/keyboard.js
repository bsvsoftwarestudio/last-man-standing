import { emptyInput } from '../sim/input.js'
import { actionOf, mouseCode } from './keys.js'
import { view } from './view.js'

const ELSEWHERE = 'input, select, button, .practice, .overlay, [role=dialog]' // where keys and clicks are not for the game

// The keys and mouse buttons of the game. A player can change them at any moment: see keys.js.
export function createKeyboard() {
  const held = new Map() // key -> what it did when it was pressed
  const tapped = new Set() // pressed since the last read, even if already let go
  const input = emptyInput()

  const press = (e, code) => {
    const action = actionOf(code)
    if (!(action in input) || (e.target instanceof Element && e.target.closest(ELSEWHERE))) return
    e.preventDefault()
    if (e.repeat) return
    held.set(code, action)
    tapped.add(action)
  }
  const onDown = (e) => {
    // Shift, Ctrl and Option can be game keys, so the other keys have to go on working while they are held.
    if (e.metaKey || (e.altKey && !actionOf('Alt'))) return
    press(e, e.code)
  }
  const onUp = (e) => {
    // A Mac never reports keys let go while Cmd is down, so forget them all rather than leave one stuck.
    if (e.code.startsWith('Meta')) held.clear()
    else held.delete(e.code)
  }
  // Touch screens pretend that every tap is a click.
  const onMouseDown = (e) => { if (!view.touch) press(e, mouseCode(e.button)) }
  const onMouseUp = (e) => held.delete(mouseCode(e.button))
  const onMenu = (e) => { if (actionOf(mouseCode(2)) && !e.target.closest?.(ELSEWHERE)) e.preventDefault() }
  const clear = () => {
    held.clear()
    tapped.clear()
  }
  const listeners = { keydown: onDown, keyup: onUp, mousedown: onMouseDown, mouseup: onMouseUp, contextmenu: onMenu, blur: clear }
  for (const [type, listener] of Object.entries(listeners)) window.addEventListener(type, listener)

  return {
    read() {
      const input = emptyInput()
      for (const action of held.values()) input[action] = true
      for (const action of tapped) input[action] = true
      tapped.clear()
      return input
    },
    clear,
    destroy() {
      for (const [type, listener] of Object.entries(listeners)) window.removeEventListener(type, listener)
    },
  }
}

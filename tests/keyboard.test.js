import { afterEach, describe, expect, it, vi } from 'vitest'

async function keyboardOn(platform) {
  const listeners = {}
  vi.resetModules()
  vi.stubGlobal('navigator', { platform })
  vi.stubGlobal('Element', class {})
  vi.stubGlobal('window', { addEventListener: (type, fn) => { listeners[type] = fn } })
  const { createKeyboard } = await import('../src/game/keyboard.js')
  const keyboard = createKeyboard()
  const send = (type) => (code, held = {}) => listeners[type]({ code, preventDefault() {}, ...held })
  const pressed = () => Object.entries(keyboard.read()).filter(([, on]) => on).map(([action]) => action).sort()
  return { down: send('keydown'), up: send('keyup'), pressed }
}

afterEach(() => vi.unstubAllGlobals())

describe('keyboard', () => {
  it.each([
    ['Win32', 'ControlLeft', 'ctrlKey', 'AltLeft'],
    ['Win32', 'ControlRight', 'ctrlKey', 'AltRight'],
    ['MacIntel', 'AltLeft', 'altKey', 'ControlLeft'],
    ['MacIntel', 'AltRight', 'altKey', 'MetaLeft'],
  ])('on %s switches guns with %s, while the other keys go on working', async (platform, code, flag, unused) => {
    const { down, up, pressed } = await keyboardOn(platform)
    down('ArrowLeft')
    down(code, { [flag]: true })
    down('Space', { [flag]: true })
    expect(pressed()).toEqual(['left', 'shoot', 'swap'])
    up(code)
    up('Space')
    expect(pressed()).toEqual(['left'])
    down(unused)
    expect(pressed()).toEqual(['left'])
  })

  it.each(['Win32', 'MacIntel'])('on %s opens doors with either Shift or E, and switches guns with Q', async (platform) => {
    const { down, up, pressed } = await keyboardOn(platform)
    for (const code of ['ShiftLeft', 'ShiftRight', 'KeyE']) {
      down(code)
      expect(pressed()).toEqual(['interact'])
      up(code)
    }
    down('KeyQ')
    expect(pressed()).toEqual(['swap'])
  })
})

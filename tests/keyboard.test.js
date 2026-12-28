import { afterEach, describe, expect, it, vi } from 'vitest'
import { assignKey, cleanKeys, cleanLetters, DEFAULT_KEYS, keyName } from '../src/game/keys.js'

async function keyboardOn(platform, change) {
  const listeners = {}
  vi.resetModules()
  vi.stubGlobal('navigator', { platform })
  vi.stubGlobal('Element', class {})
  vi.stubGlobal('window', { addEventListener: (type, fn) => { listeners[type] = fn } })
  const { createKeyboard } = await import('../src/game/keyboard.js')
  const keys = await import('../src/game/keys.js')
  if (change) keys.setKeys(change(keys))
  const keyboard = createKeyboard()
  const mouse = (type) => (button) => listeners[type]({ button, preventDefault() {} })
  const send = (type) => (code, held = {}) => listeners[type]({ code, preventDefault() {}, ...held })
  const pressed = () => Object.entries(keyboard.read()).filter(([, on]) => on).map(([action]) => action).sort()
  return { down: send('keydown'), up: send('keyup'), click: mouse('mousedown'), unclick: mouse('mouseup'), pressed }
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

  it('does what the player chose, with keys and mouse buttons, and no longer what it did before', async () => {
    const { down, up, click, unclick, pressed } = await keyboardOn('Win32', ({ assignKey, DEFAULT_KEYS }) =>
      assignKey(assignKey(DEFAULT_KEYS, 'shoot', 1, 'Mouse0'), 'jump', 1, 'KeyG'))
    down('KeyG')
    click(0)
    expect(pressed()).toEqual(['jump', 'shoot'])
    up('KeyG')
    unclick(0)
    expect(pressed()).toEqual([])
    down('KeyW')
    click(2)
    expect(pressed()).toEqual([])
    down('KeyM') // mutes, which is not for the game
    expect(pressed()).toEqual([])
  })
})

describe('the choice of keys', () => {
  it('moves a key from one action to another, and can empty a place', () => {
    const keys = assignKey(DEFAULT_KEYS, 'jump', 0, 'Space')
    expect(keys).toMatchObject({ jump: ['Space', 'KeyW'], shoot: [null, null] })
    expect(assignKey(keys, 'jump', 1, 'Space').jump).toEqual([null, 'Space'])
    expect(assignKey(keys, 'jump', 1, null).jump).toEqual(['Space', null])
    expect(DEFAULT_KEYS.shoot).toEqual(['Space', null])
  })

  it('keeps what was saved, but nothing that cannot be right', () => {
    expect(cleanKeys(JSON.parse(JSON.stringify(DEFAULT_KEYS)))).toEqual(DEFAULT_KEYS)
    for (const saved of [undefined, null, 7, 'x']) expect(cleanKeys(saved)).toBeNull()
    const odd = cleanKeys({ left: ['KeyA', 'KeyA', 'KeyB'], right: 5, jump: ['KeyA', 'Escape'], shoot: [{}, 'F5'], pause: ['Mouse0'], throw: ['Mouse2', 'Mouse3'], swap: ['MetaLeft', '<b>'] })
    expect(odd).toEqual({ left: ['KeyA', null], right: [null, null], jump: [null, null], shoot: [null, null], pause: [null, null], throw: ['Mouse2', null], swap: [null, null], down: [null, null], interact: [null, null], mute: [null, null] })
    expect(cleanLetters({ KeyW: 'Z', KeyA: 'long', '<': 'x', KeyB: 4 })).toEqual({ KeyW: 'Z' })
  })

  it('has a name for every key', () => {
    expect(['ArrowLeft', 'KeyQ', 'Digit4', 'Numpad4', 'PageUp', 'Shift', 'Mouse0'].map((code) => keyName(code))).toEqual(['←', 'Q', '4', 'Num 4', 'Page Up', 'Shift', 'Left click'])
    expect(keyName('KeyW', { KeyW: 'Z' })).toBe('Z')
  })
})

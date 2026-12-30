import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSettings } from '../src/ui/store.js'

const load = (saved) => {
  vi.stubGlobal('localStorage', { getItem: () => (saved ? JSON.stringify(saved) : null) })
  return loadSettings()
}

describe('settings', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('start with a timed game, fall damage and hazards on, and some blood', () => {
    const defaults = { fallDamage: true, hazards: true, respawn: true, minutes: 5, publicRoom: true, blood: 'some', onlineBots: 5 }
    expect(load(null)).toMatchObject(defaults)
    expect(load({ name: 'Ann', fallDamage: 'yes', blood: 7 })).toMatchObject({ name: 'Ann', ...defaults })
  })

  it('keep what a player chose', () => {
    const chosen = { onlineBots: 0, fallDamage: false, hazards: false, respawn: false, minutes: 10, publicRoom: false, blood: 'lots' }
    expect(load({ ...chosen, edition: 2 })).toMatchObject(chosen)
    for (const minutes of [0, 11, -1, 2.5, '5', null]) expect(load({ minutes }).minutes).toBe(5)
  })

  it('take the new starting values once from an older version, and keep the rest', () => {
    const old = { name: 'Ann', respawn: false, onlineBots: 0, blood: 'none', hazards: false, volume: 0.2 }
    expect(load(old)).toMatchObject({ name: 'Ann', respawn: true, onlineBots: 5, blood: 'some', hazards: false, volume: 0.2 })
    expect(load({ ...old, edition: 2 })).toMatchObject(old)
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSettings } from '../src/ui/store.js'

const load = (saved) => {
  vi.stubGlobal('localStorage', { getItem: () => (saved ? JSON.stringify(saved) : null) })
  return loadSettings()
}

describe('settings', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('start with the last man standing, fall damage and hazards on, and blood off', () => {
    const defaults = { fallDamage: true, hazards: true, respawn: false, minutes: 5, publicRoom: true, blood: 'none' }
    expect(load(null)).toMatchObject(defaults)
    expect(load({ name: 'Ann', fallDamage: 'yes', blood: 7 })).toMatchObject({ name: 'Ann', ...defaults })
  })

  it('keep what a player chose', () => {
    const chosen = { fallDamage: false, hazards: false, respawn: true, minutes: 10, publicRoom: false, blood: 'lots' }
    expect(load(chosen)).toMatchObject(chosen)
    for (const minutes of [0, 11, -1, 2.5, '5', null]) expect(load({ minutes }).minutes).toBe(5)
  })
})

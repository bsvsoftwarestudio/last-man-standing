import { describe, expect, it } from 'vitest'
import { cleanLayout, DEFAULT_LAYOUT, fromPoint, overlapping, placeStyle, SIZES, toPoint } from '../src/game/layout.js'

const names = Object.keys(SIZES)
// The room for controls on a small phone, a long phone and a tablet.
const areas = [[540, 254], [780, 330], [1166, 752]]

describe('where the on-screen controls are', () => {
  it.each(areas)('starts with nothing over anything else on %i by %i', (w, h) => {
    expect(overlapping(DEFAULT_LAYOUT, w, h)).toEqual([])
    expect(overlapping({ ...DEFAULT_LAYOUT, jump: DEFAULT_LAYOUT.shoot }, w, h)).toEqual(['shoot', 'jump'])
  })

  it.each(areas)('puts things where they are dragged on %i by %i, but never outside', (w, h) => {
    for (const name of names) for (const scale of [0.7, 1, 2]) for (const [x, y] of [[-50, -50], [w / 2 - 9, h / 2], [w / 2 + 9, 120], [w + 90, h + 90]]) {
      const place = fromPoint(name, scale, x, y, w, h)
      const at = toPoint(name, place, w, h)
      expect(at.x).toBeGreaterThanOrEqual(at.r - 1)
      expect(at.x).toBeLessThanOrEqual(w - at.r + 1)
      expect(at.y).toBeGreaterThanOrEqual(at.r - 1)
      expect(at.y).toBeLessThanOrEqual(h - at.r + 1)
      if (x > at.r && x < w - at.r) expect(Math.abs(at.x - x)).toBeLessThanOrEqual(1)
      expect(cleanLayout({ [name]: place })[name]).toEqual(place)
    }
  })

  it('counts from the nearest side', () => {
    expect(placeStyle('shoot', DEFAULT_LAYOUT.shoot)).toMatchObject({ left: 'auto', right: 'clamp(0px, 0px, calc(100% - 98px))', width: '98px' })
    expect(placeStyle('stick', DEFAULT_LAYOUT.stick)).toMatchObject({ left: 'clamp(0px, 4px, calc(100% - 124px))', right: 'auto' })
  })

  it('takes nothing that cannot be right from what was saved', () => {
    for (const saved of [undefined, null, 3, 'x']) expect(cleanLayout(saved)).toBeNull()
    const jump = { x: 90, y: 90, scale: 1.5 }
    expect(cleanLayout({ jump, shoot: { x: 1, y: 1, scale: 9 }, stick: { x: '1', y: 2, scale: 1 }, swap: 4, other: jump })).toEqual({ ...DEFAULT_LAYOUT, jump })
  })
})

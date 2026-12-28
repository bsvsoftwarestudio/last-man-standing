// Where the on-screen controls are, and how large. Players can change it; it is kept on this device only.
// x and y: from the edges to the middle of a control, in pixels. Below 0, x counts from the right. y counts from the
// bottom. So everything keeps its distance to the thumbs when the size of the screen changes a little.
export const SIZES = { stick: 124, shoot: 98, jump: 82, interact: 62, throw: 62, swap: 62 }
export const SCALE = { least: 0.7, most: 2 }

export const DEFAULT_LAYOUT = {
  stick: { x: 66, y: 62, scale: 1 },
  shoot: { x: -49, y: 49, scale: 1 },
  jump: { x: -151, y: 41, scale: 1 },
  interact: { x: -53, y: 141, scale: 1 },
  throw: { x: -129, y: 127, scale: 1 },
  swap: { x: -197, y: 123, scale: 1 },
}

const fits = (v, low, high) => typeof v === 'number' && v >= low && v <= high

export function cleanLayout(saved) {
  if (!saved || typeof saved !== 'object') return null
  return Object.fromEntries(Object.entries(DEFAULT_LAYOUT).map(([name, usual]) => {
    const { x, y, scale } = saved[name] ?? {}
    return [name, fits(x, -5000, 5000) && fits(y, 0, 5000) && fits(scale, SCALE.least, SCALE.most) ? { x, y, scale } : usual]
  }))
}

// As styles, inside an area that leaves out notches and the top row. Never outside it, whatever the screen.
export function placeStyle(name, { x, y, scale }) {
  const size = SIZES[name] * scale
  const at = (v) => `clamp(0px, ${Math.abs(v) - size / 2}px, calc(100% - ${size}px))`
  return { left: x < 0 ? 'auto' : at(x), right: x < 0 ? at(x) : 'auto', top: 'auto', bottom: at(y), width: `${size}px`, height: `${size}px`, '--scale': scale }
}

const within = (v, r, length) => Math.max(r, Math.min(length - r, v))

// The middle of a control in an area of w by h, from its top left corner, and back.
export function toPoint(name, { x, y, scale }, w, h) {
  const r = (SIZES[name] * scale) / 2
  return { x: within(x < 0 ? w + x : x, r, w), y: h - within(y, r, h), r }
}

export function fromPoint(name, scale, x, y, w, h) {
  const r = (SIZES[name] * scale) / 2
  const inX = Math.round(within(x, r, w))
  return { x: inX <= w / 2 ? inX : inX - w, y: Math.round(h - within(y, r, h)), scale }
}

// The names of all controls that lie over each other.
export function overlapping(layout, w, h) {
  const points = Object.entries(layout).map(([name, place]) => [name, toPoint(name, place, w, h)])
  return points.filter(([name, a]) => points.some(([other, b]) => other !== name && Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2) < a.r + b.r - 3)).map(([name]) => name)
}

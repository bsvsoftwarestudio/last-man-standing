import { CONFIG } from '../config.js'

const cache = new WeakMap()

// Sorts a level's blocks into the lists the simulation needs. Derived data only:
// it is cached per level object and never stored in the state.
export function getGeometry(level) {
  let geom = cache.get(level)
  if (geom) return geom
  const of = (...types) => level.blocks.filter((b) => types.includes(b.type))
  const { width, height } = CONFIG.world
  geom = {
    // The bottom of the world is always solid, so nobody can fall out of any level.
    solids: [...of('platform', 'box'), { type: 'ground', x: 0, y: height, w: width, h: 40 }],
    slopes: of('stairs', 'escalator'),
    lifts: of('lift'),
    doors: of('door').map((d) => ({ ...d, w: CONFIG.door.width })),
    spawns: of('spawn'),
    ammoPoints: of('ammo'),
  }
  cache.set(level, geom)
  return geom
}

// Solids including the doors that are closed right now.
export function activeSolids(geom, doorsOpen) {
  const closed = geom.doors.filter((_, i) => !doorsOpen[i])
  return closed.length ? [...geom.solids, ...closed] : geom.solids
}

// Height of a slope's surface at x, or null when x is not over it.
export function slopeY(slope, x) {
  if (x < slope.x || x > slope.x + slope.w) return null
  const along = (x - slope.x) / slope.w
  const rise = slope.direction === 'right' ? along : 1 - along
  return slope.y + slope.h * (1 - rise)
}

// Does a character with its feet at (x, y) overlap this block?
export function bodyOverlaps(block, x, y) {
  const half = CONFIG.player.width / 2
  return x + half > block.x && x - half < block.x + block.w &&
    y > block.y && y - CONFIG.player.height < block.y + block.h
}

export function bodyIsClear(solids, x, y) {
  for (const s of solids) if (bodyOverlaps(s, x, y)) return false
  return true
}

// First solid met by a horizontal line from x0 to x1 at height y, as a distance; Infinity if none.
export function lineDistance(solids, x0, x1, y) {
  let nearest = Infinity
  for (const s of solids) {
    if (y <= s.y || y >= s.y + s.h) continue
    if (Math.max(x0, x1) < s.x || Math.min(x0, x1) > s.x + s.w) continue
    const d = x1 >= x0 ? s.x - x0 : x0 - (s.x + s.w)
    nearest = Math.min(nearest, Math.max(0, d))
  }
  return nearest
}

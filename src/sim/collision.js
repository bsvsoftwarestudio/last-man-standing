import { CONFIG } from '../config.js'

const cache = new WeakMap()

// Sorts a level's blocks into the lists the simulation needs. Derived data only:
// it is cached per level object and never stored in the state.
export function getGeometry(level) {
  let geom = cache.get(level)
  if (geom) return geom
  const of = (...types) => level.blocks.filter((b) => types.includes(b.type))
  const { width, height } = CONFIG.world
  // The bottom of the world is always solid, so nobody can fall out of any level.
  const solids = [...of('platform', 'box'), { type: 'ground', x: 0, y: height, w: width, h: 40 }]
  // Every platform of a one-way lift is a lift of its own, `offset` along. `shafts` says which belong together.
  const lifts = []
  const shafts = of('lift').map((block) => {
    const count = block.cars ?? 1
    const cars = Array.from({ length: count }, (_, k) => lifts.length + k)
    for (let k = 0; k < count; k++) lifts.push({ ...block, loop: count > 1, offset: (k * block.travel) / count })
    return { ...block, block, cars, loop: count > 1 }
  })
  geom = {
    solids,
    slopes: of('stairs', 'escalator'),
    lifts,
    shafts,
    doors: of('door').map((d) => ({ ...d, w: CONFIG.door.width })),
    spawns: of('spawn'),
    itemPoints: of('ammo'),
    hazards: of('hazard'),
    portalBlocks: of('portal'),
    // `to` is the portal it leads to, `floor` the solid it stands on.
    portals: of('portal').map((p, i, all) => ({
      ...p, to: all.findIndex((o, k) => k !== i && o.pair === p.pair),
      floor: solids.findIndex((s) => s.y === p.y && p.x >= s.x && p.x <= s.x + s.w),
    })),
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

export const bodyHeight = (body) => (body.prone ? CONFIG.player.proneHeight : CONFIG.player.height)

// Half the length a bullet or a closing door can touch. Walking into things always uses
// the standing width, so lying down never pushes anybody into a wall.
export const reachHalf = (body) => (body.prone ? CONFIG.player.proneLength : CONFIG.player.width) / 2

export const muzzleHeight = (prone) => (prone ? CONFIG.gun.proneBulletHeight : CONFIG.gun.bulletHeight)

// Does a character with its feet at (x, y) overlap this block?
export function bodyOverlaps(block, x, y, height = CONFIG.player.height) {
  const half = CONFIG.player.width / 2
  return x + half > block.x && x - half < block.x + block.w &&
    y > block.y && y - height < block.y + block.h
}

export function bodyIsClear(solids, x, y, height = CONFIG.player.height) {
  for (const s of solids) if (bodyOverlaps(s, x, y, height)) return false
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

// Is there nothing solid on the straight line between two points?
export function lineIsClear(solids, x0, y0, x1, y1) {
  return !solids.some((s) => {
    let enter = 0
    let leave = 1
    for (const [from, to, low, high] of [[x0, x1, s.x, s.x + s.w], [y0, y1, s.y, s.y + s.h]]) {
      const d = to - from
      if (d === 0) {
        if (from <= low || from >= high) return false
        continue
      }
      const a = (low - from) / d
      const b = (high - from) / d
      enter = Math.max(enter, Math.min(a, b))
      leave = Math.min(leave, Math.max(a, b))
    }
    return enter < leave
  })
}

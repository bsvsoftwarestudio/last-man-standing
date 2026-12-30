// Works out how characters can get around any level. Jumps and falls are found by running
// the game's own movement code, so a route in the graph is one a character can really take.
import { CONFIG } from '../config.js'
import { activeSolids, bodyIsClear, bodyOverlaps, getGeometry, slopeY } from '../sim/collision.js'
import { emptyInput } from '../sim/input.js'
import { createBody, fallDamage, moveBody, moveSpeed, SUPPORT } from '../sim/movement.js'
import { escalatorDx, liftPeriod } from '../sim/movers.js'

const P = CONFIG.player
const HALF = P.width / 2
const LAUNCH_SPACING = 20
const JOIN_GAP = 16 // gaps this small are walked straight across
const MAX_FLIGHT = 240
export const LEAVE_ABOVE = 30 // how far above a floor somebody may still step off a lift onto it
const FULL = CONFIG.health.start
const HURT_COST = 15 // steps of walking that are worth avoiding one point of fall damage
const SLOWEST = CONFIG.health.crippled // nobody ever moves worse than this
const WALK = moveSpeed(SLOWEST)
// Fitness levels every link is tried at, worst first. A link's `needs` is the least that manages it.
const LEVELS = [0, 0.25, 0.5, 0.75, 1].map((part) => SLOWEST + (FULL - SLOWEST) * part)

const cache = new WeakMap()

// Air control: which way to press to come to rest at targetX. Bots fly with this too.
export function steer(body, targetX) {
  const stopping = (body.vx * Math.abs(body.vx)) / (2 * P.airAccel)
  const miss = targetX - (body.x + stopping)
  return Math.abs(miss) < 5 ? 0 : Math.sign(miss)
}

export function getNavGraph(level) {
  let graph = cache.get(level)
  if (!graph) {
    graph = buildNavGraph(level)
    cache.set(level, graph)
  }
  return graph
}

// For a graph worked out elsewhere, such as on another thread, by this same code.
export const keepNavGraph = (level, graph) => cache.set(level, graph)

// Nodes are places to stand: { id, kind: 'floor' | 'slope' | 'lift', index, x0, x1, y }.
// Links say how to get from one to another; `x` is where to leave and `toX` where you arrive.
// Jumps and falls have a `height`: the furthest anybody falls on the way.
export function buildNavGraph(level) {
  const geom = getGeometry(level)
  const solids = activeSolids(geom, geom.doors.map(() => true))
  const geomWithoutLifts = { ...geom, lifts: [] }
  const problems = []
  const nodes = []
  const add = (node) => nodes.push({ id: nodes.length, ...node })

  geom.solids.forEach((s, index) => {
    const portals = geom.portals.filter((p) => p.floor === index)
    for (const [x0, x1] of standingRanges(s, geom.solids, portals)) {
      add({ kind: 'floor', index, block: s.type, x0, x1, y: s.y })
    }
  })
  geom.slopes.forEach((s, index) => {
    if (slopeIsClear(s, solids)) add({ kind: 'slope', index, block: s.type, x0: s.x, x1: s.x + s.w, y: s.y, drift: escalatorDx(s) })
    else problems.push({ block: s, message: `The ${s.type} at x ${s.x}, y ${s.y} is blocked. Leave ${P.height} px of headroom all the way up.` })
  })
  const floors = nodes.filter((n) => n.kind === 'floor')
  for (const l of geom.shafts) {
    const [index] = l.cars
    const centre = l.x + l.w / 2
    const shaft = { x: centre - HALF, y: l.y - P.height, w: P.width, h: l.travel + P.height }
    const blocked = solids.some((s) => s.x < shaft.x + shaft.w && s.x + s.w > shaft.x && s.y < shaft.y + shaft.h && s.y + s.h > shaft.y)
    if (blocked) problems.push({ block: l.block, message: `The lift at x ${l.x}, y ${l.y} is blocked. Clear its path, plus ${P.height} px above its highest stop.` })
    else if (!l.loop) add({ kind: 'lift', index, cars: l.cars, block: 'lift', x0: l.x, x1: l.x + l.w, y: l.y })
    else for (const part of partsOf(l, floors)) add({ kind: 'lift', index, cars: l.cars, block: 'lift', x0: l.x, x1: l.x + l.w, ...part })
  }

  const links = nodes.map(() => [])
  const link = (from, to, data) => links[from.id].push({ from: from.id, to: to.id, ...data })

  linkNeighbours(nodes, geom, link)
  linkLifts(nodes, geom, link)
  linkPortals(nodes, geom, link, problems)
  linkFlights(nodes, geomWithoutLifts, solids, link)

  return { nodes, links, problems }
}

const besideLift = (f, l) => f.y >= l.y - P.stepUp && f.y <= l.y + l.travel + P.stepUp &&
  f.x1 >= l.x - JOIN_GAP && f.x0 <= l.x + l.w + JOIN_GAP

// A one-way lift only leads onwards. So it is one place to stand for every floor it passes, each
// lasting until it is too late to step off there: from `top` to `bottom`. Somebody badly hurt needs all of the
// way to the next floor to get to the right side of the lift.
function partsOf(l, floors) {
  const levels = []
  for (const y of floors.filter((f) => besideLift(f, l)).map((f) => f.y).sort((a, b) => b - a)) {
    if (!levels.length || Math.abs(levels[levels.length - 1] - y) > 40) levels.push(y)
  }
  const starts = levels.map((y, k) => Math.max(y + P.stepUp, k ? levels[k - 1] - LEAVE_ABOVE : 0))
  return levels.map((y, k) => ({ y, part: k, top: starts[k + 1] ?? 0, bottom: k ? starts[k] : CONFIG.world.height }))
}

// Stretches of a solid's top where a character fits, as ranges for the character's centre.
// Nobody can stand in a portal, so a floor ends there.
function standingRanges(solid, solids, portals) {
  if (solid.y < P.height) return []
  let ranges = [[Math.max(solid.x, HALF), Math.min(solid.x + solid.w, CONFIG.world.width - HALF)]]
  for (const other of solids) {
    if (other === solid || other.y >= solid.y || other.y + other.h <= solid.y - P.height) continue
    const a = other.x - HALF
    const b = other.x + other.w + HALF
    ranges = without(ranges, a, b)
  }
  for (const { x } of portals) ranges = without(ranges, x - CONFIG.portal.reach, x + CONFIG.portal.reach)
  return ranges.filter(([x0, x1]) => x1 - x0 >= 4)
}

const without = (ranges, a, b) => ranges.flatMap(([x0, x1]) => [[x0, Math.min(x1, a)], [Math.max(x0, b), x1]])
  .filter(([x0, x1]) => x1 > x0)

function slopeIsClear(slope, solids) {
  for (let x = Math.max(slope.x, HALF); x <= Math.min(slope.x + slope.w, CONFIG.world.width - HALF); x += 5) {
    const y = slopeY(slope, x)
    for (const s of solids) {
      if (bodyOverlaps(s, x, y) && y - s.y > P.stepUp) return false
    }
  }
  return true
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const inside = (node, x, margin = 6) => {
  const m = Math.min(margin, (node.x1 - node.x0) / 2)
  return clamp(x, node.x0 + m, node.x1 - m)
}

function linkNeighbours(nodes, geom, link) {
  const walk = (a, b, xa, xb, needs = SLOWEST) => {
    link(a, b, { type: 'walk', x: xa, toX: xb, needs, cost: 1 + Math.abs(xb - xa) / WALK })
  }
  const floors = nodes.filter((n) => n.kind === 'floor')
  for (const a of floors) {
    for (const b of floors) {
      if (a === b || Math.abs(a.y - b.y) > P.stepUp) continue
      if (b.x0 >= a.x1 - 1 && b.x0 - a.x1 <= JOIN_GAP) walk(a, b, a.x1, inside(b, b.x0))
      if (a.x0 >= b.x1 - 1 && a.x0 - b.x1 <= JOIN_GAP) walk(a, b, a.x0, inside(b, b.x1))
    }
  }
  for (const s of nodes.filter((n) => n.kind === 'slope')) {
    const slope = geom.slopes[s.index]
    const ends = [
      { x: slope.x, out: -1 },
      { x: slope.x + slope.w, out: 1 },
    ]
    for (const end of ends) {
      const y = slopeY(slope, end.x)
      const high = y === slope.y
      for (const f of floors) {
        if (Math.abs(f.y - y) > P.slopeCatch) continue
        if (f.x0 > end.x + JOIN_GAP || f.x1 < end.x - JOIN_GAP) continue
        // The floor has to carry on past the end of the slope, or lie beneath its foot.
        const beyond = inside(f, end.x + end.out * 12)
        if (high && (beyond - end.x) * end.out <= 0) continue
        // A badly hurt player is too slow to walk against most escalators.
        const outward = escalatorDx(slope) * end.out
        const fitFor = (carry) => LEVELS.find((level) => moveSpeed(level) + carry > 0.2)
        const off = fitFor(outward)
        const on = fitFor(-outward)
        if (off) walk(s, f, end.x, beyond, off)
        if (on) walk(f, s, clamp(end.x, f.x0, f.x1), end.x - end.out * 12, on)
      }
    }
  }
}

function linkLifts(nodes, geom, link) {
  for (const l of nodes.filter((n) => n.kind === 'lift')) {
    const lift = geom.lifts[l.index]
    const centre = lift.x + lift.w / 2
    const bottom = lift.y + lift.travel
    const cost = lift.loop ? liftPeriod(lift) / l.cars.length / 2 : liftPeriod(lift) / 2
    const onward = nodes.find((n) => lift.loop && n.kind === 'lift' && n.index === l.index && n.part === l.part + 1)
    if (onward) link(l, onward, { type: 'ride', x: centre, toX: centre, cost: Math.abs(onward.y - l.y) / lift.speed })
    for (const f of nodes) {
      if (f.kind !== 'floor') continue
      if (f.y < lift.y - P.stepUp || f.y > bottom + P.stepUp) continue
      if (lift.loop && (f.y >= l.bottom || f.y < l.top)) continue
      const atStop = !lift.loop && (Math.abs(f.y - lift.y) <= P.stepUp || Math.abs(f.y - bottom) <= P.stepUp)
      // A fast lift passes the floors in between too quickly to rely on.
      if (!atStop && lift.speed > 1.5) continue
      if (f.x0 < centre && f.x1 > centre) {
        if (lift.loop) {
          // It lifts whoever stands there, who can walk off again on either side.
          link(f, l, { type: 'board', x: centre, toX: centre, cost })
          for (const toX of [lift.x - HALF - 6, lift.x + lift.w + HALF + 6]) {
            if (toX > f.x0 && toX < f.x1) link(l, f, { type: 'alight', x: centre, toX, y: f.y, drop: true, cost: cost / 2 })
          }
          continue
        }
        // The floor runs underneath: only possible at the lowest stop.
        link(f, l, { type: 'board', x: centre, toX: centre, cost })
        link(l, f, { type: 'alight', x: centre, toX: centre, y: f.y, under: true, cost: cost / 2 })
        continue
      }
      const left = f.x1 <= centre
      const gap = left ? lift.x - f.x1 : f.x0 - (lift.x + lift.w)
      if (gap > JOIN_GAP) continue
      const edge = left ? inside(f, f.x1, 12) : inside(f, f.x0, 12)
      link(f, l, { type: 'board', x: edge, toX: centre, cost })
      link(l, f, { type: 'alight', x: centre, toX: edge, y: f.y, under: false, cost: cost / 2 })
    }
  }
}

// Each portal is in a side wall, at the end of a floor, so there is only one way to walk in or out.
function linkPortals(nodes, geom, link, problems) {
  const { reach } = CONFIG.portal
  const beside = geom.portals.map((p) => {
    const floors = (p.x === 0 || p.x === CONFIG.world.width) && bodyIsClear(geom.doors, p.x, p.y)
      ? nodes.filter((n) => n.kind === 'floor' && n.index === p.floor && (Math.abs(n.x1 - p.x + reach) < 1 || Math.abs(n.x0 - p.x - reach) < 1)) : []
    if (floors.length !== 1) {
      const block = geom.portalBlocks[geom.portals.indexOf(p)]
      problems.push({ block, message: `The portal at x ${p.x}, y ${p.y} must be in a side wall (x 0 or ${CONFIG.world.width}), on a floor, with nothing in the way.` })
    }
    return floors[0]
  })
  geom.portals.forEach((p, i) => {
    const [from, to] = [beside[i], beside[p.to]]
    if (from && to && from !== to) link(from, to, { type: 'portal', x: p.x, toX: geom.portals[p.to].x, portal: i, needs: SLOWEST, cost: 10 })
  })
}

// The place somebody at (x, y) is standing on.
export function nodeUnder(nodes, support, index, x, y) {
  const kind = support === SUPPORT.SLOPE ? 'slope' : support === SUPPORT.LIFT ? 'lift' : 'floor'
  let best = null
  let bestGap = Infinity
  for (const n of nodes) {
    if (n.kind !== kind || (n.cars ? !n.cars.includes(index) : n.index !== index)) continue
    if (n.part !== undefined && (y > n.bottom || y <= n.top)) continue
    const gap = Math.max(n.x0 - x, x - n.x1, 0)
    if (gap < bestGap) {
      best = n
      bestGap = gap
    }
  }
  return best
}

// The platforms of a one-way lift come by all the time and catch whoever flies through.
const inShaft = (geom, { x, y }) => geom.shafts.some((l) => l.loop && x + HALF > l.x && x - HALF < l.x + l.w && y > l.y && y - P.height < l.y + l.travel)

function linkFlights(nodes, geom, solids, link) {
  // Leaves `start` and reports where it lands. Without a target it holds `dir` all the way.
  const fly = (start, x, y, kind, dir, down, health, targetX = null) => {
    const body = createBody(x, y, health)
    body.support = start.kind === 'slope' ? SUPPORT.SLOPE : SUPPORT.SOLID
    body.supportIndex = start.index
    const input = { ...emptyInput(), left: dir < 0, right: dir > 0, jump: kind === 'jump' }
    let flown = false
    let top = y
    for (let t = 1; t <= MAX_FLIGHT; t++) {
      // On a floor, down would mean lying down, so it waits until the feet are off the ground.
      input.down = down && (flown || (kind === 'fall' && start.kind === 'slope'))
      if (targetX !== null && (flown || kind === 'jump')) {
        const way = steer(body, targetX)
        input.left = way < 0
        input.right = way > 0
      }
      if (moveBody(body, input, geom, solids, 0) === 'portal' || inShaft(geom, body)) return null
      top = Math.min(top, body.y)
      if (!body.grounded) flown = true
      else if (flown) {
        const node = nodeUnder(nodes, body.support, body.supportIndex, body.x, body.y)
        return node && node !== start ? { node, x: body.x, time: t, height: body.y - top } : null
      } else if (t > 30) return null
    }
    return null
  }

  // found: the least fitness each kind of link has needed so far.
  const attempt = (start, height, x, kind, dir, found) => {
    const y = height(x)
    for (const down of kind === 'fall' ? [true] : [false, true]) for (const needs of LEVELS) {
      const weak = fly(start, x, y, kind, dir, down, needs)
      if (!weak) continue
      const key = `${weak.node.id}:${kind}:${dir}:${Math.round(x / 80)}`
      if (found.get(key) <= needs) continue
      // It must also work when steered, for anybody at least this fit, and from slightly off the mark.
      const fitter = LEVELS.filter((level) => level >= needs)
      let furthest = weak.height
      const works = (from, health, toX) => {
        const flight = fly(start, from, height(from), kind, dir, down, health, toX)
        furthest = Math.max(furthest, flight?.height ?? 0)
        return flight?.node === weak.node
      }
      const marks = [x - 4, x + 4].filter((m) => m > start.x0 && m < start.x1 && bodyIsClear(solids, m, height(m)))
      if (!marks.length) marks.push(x)
      // A landing right on an edge is easy to miss, so failing that, aim a little further in.
      const toX = [weak.x, inside(weak.node, weak.x, 10)]
        .find((to) => marks.every((m) => fitter.every((level) => works(m, level, to))))
      if (toX === undefined) continue
      found.set(key, needs)
      link(start, weak.node, { type: kind, x, dir, down, toX, needs, height: furthest, cost: weak.time + (kind === 'jump' ? 15 : 0) })
    }
  }

  for (const start of nodes) {
    if (start.kind === 'lift') continue
    const found = new Map()
    const slope = start.kind === 'slope' ? geom.slopes[start.index] : null
    const height = (x) => (slope ? slopeY(slope, x) : start.y)
    const xs = []
    for (let x = start.x0 + 2; x < start.x1 - 2; x += LAUNCH_SPACING) xs.push(x)
    xs.push(start.x1 - 2)
    for (const x of xs) {
      if (!bodyIsClear(solids, x, height(x))) continue
      for (const dir of [-1, 0, 1]) attempt(start, height, x, 'jump', dir, found)
      if (slope) attempt(start, height, x, 'fall', 0, found)
    }
    for (const [x, dir] of [[start.x0 + 2, -1], [start.x1 - 2, 1]]) {
      if (bodyIsClear(solids, x, height(x))) attempt(start, height, x, 'fall', dir, found)
    }
  }
}

export function reachableFrom(graph, startId, reverse = false, fitness = FULL) {
  let links = graph.links.map((list) => list.filter((l) => (l.needs ?? 0) <= fitness))
  if (reverse) {
    const usable = links.flat()
    links = graph.nodes.map(() => [])
    for (const l of usable) links[l.to].push({ to: l.from })
  }
  const seen = new Set([startId])
  const queue = [startId]
  while (queue.length) {
    for (const l of links[queue.pop()]) {
      if (seen.has(l.to)) continue
      seen.add(l.to)
      queue.push(l.to)
    }
  }
  return seen
}

// The place to stand exactly at (x, y), if there is one.
export function floorAt(graph, x, y) {
  return graph.nodes.find((n) => n.kind === 'floor' && Math.abs(n.y - y) <= 1 && x >= n.x0 && x <= n.x1) ?? null
}

// Steps needed to walk along a node, or Infinity against a faster escalator.
function walkCost(node, from, to, walk) {
  const speed = walk + (node.drift ?? 0) * Math.sign(to - from)
  if (Math.abs(to - from) < 4) return 0
  return speed > 0.2 ? Math.abs(to - from) / speed : Infinity
}

// Can somebody with this much health take this link where falling hurts?
export const survives = (l, health) => fallDamage(l.height ?? 0) < health

// Cheapest route between two positions for somebody this fit (see `mobility`): { cost, links } or null.
// health: given only where falling hurts, to avoid falls that do.
export function findRoute(graph, fromId, fromX, toId, toX, avoid = [], fitness = FULL, health = Infinity) {
  const walk = moveSpeed(fitness)
  const best = new Map() // per link: cheapest cost of having taken it
  const previous = new Map()
  const open = []
  const push = (l, plain, before) => {
    const cost = health === Infinity ? plain : survives(l, health) ? plain + fallDamage(l.height ?? 0) * HURT_COST : Infinity
    if (cost === Infinity || l.needs > fitness || avoid.includes(linkKey(l)) || (best.get(l) ?? Infinity) <= cost) return
    best.set(l, cost)
    previous.set(l, before)
    let i = open.length
    open.push({ l, cost })
    while (i > 0 && open[i - 1].cost < cost) {
      open[i] = open[i - 1]
      i--
    }
    open[i] = { l, cost }
  }

  let finish = fromId === toId ? { cost: walkCost(graph.nodes[toId], fromX, toX, walk), link: null } : null
  for (const l of graph.links[fromId]) push(l, walkCost(graph.nodes[fromId], fromX, l.x, walk) + l.cost, null)
  while (open.length) {
    const { l, cost } = open.pop()
    if (finish && finish.cost <= cost) break
    if (cost > best.get(l)) continue
    if (l.to === toId) {
      const total = cost + walkCost(graph.nodes[toId], l.toX, toX, walk)
      if (!finish || total < finish.cost) finish = { cost: total, link: l }
    }
    // Straight off again on the other side: there is no time for that while it moves.
    const passing = l.type === 'board' && graph.nodes[l.to].part !== undefined
    for (const n of graph.links[l.to]) if (!passing || n.type !== 'alight') push(n, cost + walkCost(graph.nodes[l.to], l.toX, n.x, walk) + n.cost, l)
  }
  if (!finish) return null
  const links = []
  for (let l = finish.link; l; l = previous.get(l)) links.unshift(l)
  return { cost: finish.cost, links }
}

export function linkKey(l) {
  return `${l.from}>${l.to}:${l.type}:${Math.round(l.x)}`
}

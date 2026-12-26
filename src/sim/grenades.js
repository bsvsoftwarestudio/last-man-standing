import { CONFIG } from '../config.js'
import { bodyHeight, lineIsClear, reachHalf, slopeY } from './collision.js'
import { damage } from './combat.js'
import { liftY } from './movers.js'

const G = CONFIG.grenade

export function throwGrenade(state, player, events) {
  if (player.grenades <= 0) return
  player.grenades--
  const from = player.prone ? G.proneThrow : G.throw
  const grenade = {
    id: state.nextId++,
    owner: player.id,
    x: player.x,
    y: player.y - from.height,
    vx: player.facing * from.speed + player.vx / 2,
    vy: -from.lift,
    fuse: G.fuse,
  }
  state.grenades.push(grenade)
  events.push({ type: 'throw', playerId: player.id, grenadeId: grenade.id })
}

const solidAt = (solids, x, y) => solids.find((s) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h)

function bounceUp(g, y) {
  g.y = y
  g.vy = g.vy > 1.5 ? -g.vy * G.bounce : 0
  g.vx *= G.grip
}

export function fly(g, geom, solids, tick) {
  if (solidAt(solids, g.x, g.y)) return // a door closed on it
  const x = g.x + g.vx
  if (x < 1 || x > CONFIG.world.width - 1 || solidAt(solids, x, g.y)) g.vx *= -G.bounce
  else g.x = x

  g.vy = Math.min(G.maxFall, g.vy + G.gravity)
  const before = g.y
  g.y += g.vy
  if (g.y < 1) {
    g.y = 1
    g.vy = 0
  }
  const solid = solidAt(solids, g.x, g.y)
  if (solid && g.vy < 0) {
    g.y = solid.y + solid.h
    g.vy = 0
    return
  }
  // Land on the highest thing crossed from above.
  let top = solid ? solid.y : Infinity
  if (g.vy >= 0) {
    for (const s of geom.slopes) {
      const now = slopeY(s, g.x)
      const was = slopeY(s, g.x - g.vx) ?? now
      if (now !== null && before <= was + 1 && g.y >= now) top = Math.min(top, now)
    }
    for (const l of geom.lifts) {
      const now = liftY(l, tick)
      if (g.x > l.x && g.x < l.x + l.w && before <= liftY(l, tick - 1) + 1 && g.y >= now) top = Math.min(top, now)
    }
  }
  if (top < Infinity) bounceUp(g, top)
}

export function moveGrenades(state, geom, solids, events) {
  const kept = []
  for (const g of state.grenades) {
    fly(g, geom, solids, state.tick)
    if (--g.fuse > 0) kept.push(g)
    else explode(state, g, solids, events)
    if (state.phase === 'over') return
  }
  state.grenades = kept
}

// From the grenade to the nearest part of the body.
function gapTo(p, g) {
  const dx = Math.max(0, Math.abs(p.x - g.x) - reachHalf(p))
  const dy = Math.max(0, p.y - bodyHeight(p) - g.y, g.y - p.y)
  return Math.sqrt(dx * dx + dy * dy)
}

// Walls, floors and closed doors shield whoever is behind them. The nearest is hurt first,
// so there is always one winner. The thrower is not spared.
function explode(state, g, solids, events) {
  events.push({ type: 'explosion', x: g.x, y: g.y, grenadeId: g.id })
  const caught = []
  for (const p of state.players) {
    if (!p.alive) continue
    const dx = p.x - g.x
    const dy = p.y - bodyHeight(p) / 2 - g.y
    const distance = Math.sqrt(dx * dx + dy * dy)
    if (distance >= G.radius) continue
    const seen = [2, bodyHeight(p) / 2, bodyHeight(p) - 2].some((up) => lineIsClear(solids, g.x, g.y - 2, p.x, p.y - up))
    if (seen) caught.push({ p, distance })
  }
  caught.sort((a, b) => a.distance - b.distance)
  for (const { p, distance } of caught) {
    const amount = gapTo(p, g) <= G.killRange
      ? p.health
      : Math.round(G.maxDamage + (G.minDamage - G.maxDamage) * (distance / G.radius))
    damage(state, p, g.owner, amount, { part: 'blast', x: p.x, y: p.y - bodyHeight(p) / 2 }, events)
    if (state.phase === 'over') return
  }
}

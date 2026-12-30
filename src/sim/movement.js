import { CONFIG } from '../config.js'
import { bodyHeight, bodyIsClear, bodyOverlaps, slopeY } from './collision.js'
import { escalatorDx, liftMove, liftY } from './movers.js'

const P = CONFIG.player
const HALF = P.width / 2
const EPS = 0.01

// What a character is standing on.
export const SUPPORT = { NONE: 0, SOLID: 1, SLOPE: 2, LIFT: 3 }

// The health a character moves as if it had: leg wounds count extra.
export const mobility = (body) => body.health - body.legWounds * CONFIG.health.legSlowdown

// 0 when crippled, 1 at full health.
function fitness(health) {
  const { start, crippled } = CONFIG.health
  return Math.min(1, Math.max(0, (health - crippled) / (start - crippled)))
}

export function moveSpeed(health) {
  const min = CONFIG.health.minSpeedFactor
  return P.speed * (min + (1 - min) * fitness(health))
}

export function jumpHeight(health) {
  const min = CONFIG.health.minJumpHeightFactor
  return P.jumpHeight * (min + (1 - min) * fitness(health))
}

// Health lost by falling this far, where falling hurts.
export function fallDamage(height) {
  const { safe, deadly } = CONFIG.fall
  return height <= safe ? 0 : Math.min(CONFIG.health.start, Math.ceil(((height - safe) / (deadly - safe)) * CONFIG.health.start))
}

// Launch speed that reaches exactly `height` with this step size.
export function jumpSpeed(health) {
  const g = P.gravity
  return g / 2 + Math.sqrt((g * g) / 4 + 2 * g * jumpHeight(health))
}

export function createBody(x, y, health = CONFIG.health.start) {
  return {
    x, y, vx: 0, vy: 0, facing: 1, health, legWounds: 0, prone: false,
    grounded: true, support: SUPPORT.NONE, supportIndex: -1,
    airTime: 0, jumpBuffer: 0, jumpHeld: false,
    portal: -1, // the portal they are standing in, having just come out of it
  }
}

function moveX(body, dx, solids) {
  if (!dx) return
  const height = bodyHeight(body)
  body.x = Math.min(CONFIG.world.width - HALF, Math.max(HALF, body.x + dx))
  for (const s of solids) {
    if (!bodyOverlaps(s, body.x, body.y, height)) continue
    if (body.grounded && body.y - s.y <= P.stepUp && bodyIsClear(solids, body.x, s.y, height)) {
      body.y = s.y
      continue
    }
    body.x = dx > 0 ? s.x - HALF : s.x + s.w + HALF
    body.vx = 0
  }
}

function ride(body, geom, solids, tick) {
  if (body.support === SUPPORT.LIFT) {
    const lift = geom.lifts[body.supportIndex]
    const y = body.y + liftMove(lift, tick)
    if (bodyIsClear(solids, body.x, y, bodyHeight(body))) body.y = y
  } else if (body.support === SUPPORT.SLOPE) {
    moveX(body, escalatorDx(geom.slopes[body.supportIndex]), solids)
  }
}

function stand(body, y, support, index) {
  body.y = y
  body.vy = 0
  body.grounded = true
  body.support = support
  body.supportIndex = index
  body.airTime = 0
}

// Highest surface within reach of the feet of somebody already on the ground.
// Where a lift is level with the floor, whoever is on either one stays on it.
function findFooting(body, geom, solids, down, tick) {
  let best = null
  const offer = (y, support, index) => {
    if (y > body.y + P.snapDown) return
    if (!best || y < best.y || (y === best.y && support === SUPPORT.LIFT && body.support !== SUPPORT.SOLID)) best = { y, support, index }
  }
  solids.forEach((s, i) => {
    if (body.x + HALF > s.x && body.x - HALF < s.x + s.w && s.y >= body.y - EPS) offer(s.y, SUPPORT.SOLID, i)
  })
  if (down) {
    // Down drops through slopes, but on a lift it means lying down.
    if (body.support === SUPPORT.LIFT) {
      const l = geom.lifts[body.supportIndex]
      const y = liftY(l, tick)
      if (body.x + HALF > l.x && body.x - HALF < l.x + l.w && y >= body.y - P.stepUp && (!best || y < best.y - EPS)) offer(y, SUPPORT.LIFT, body.supportIndex)
    }
    if (best) return best // otherwise they are leaving what they were on, perhaps for a lift
  } else {
    geom.slopes.forEach((s, i) => {
      const y = slopeY(s, body.x)
      if (y !== null && y >= body.y - P.slopeCatch) offer(y, SUPPORT.SLOPE, i)
    })
  }
  geom.lifts.forEach((l, i) => {
    const y = liftY(l, tick)
    if (body.x + HALF > l.x && body.x - HALF < l.x + l.w && y >= body.y - P.stepUp) offer(y, SUPPORT.LIFT, i)
  })
  return best
}

function fall(body, geom, solids, down, tick, before) {
  const height = bodyHeight(body)
  body.vy = Math.min(P.maxFall, body.vy + P.gravity)
  body.y += body.vy
  if (body.y - height < 0) {
    body.y = height
    body.vy = Math.max(0, body.vy)
  }

  let landing = null
  solids.forEach((s, i) => {
    if (!bodyOverlaps(s, body.x, body.y, height)) return
    if (body.vy < 0) {
      body.y = s.y + s.h + height
      body.vy = 0
    } else if (!landing || s.y < landing.y) {
      landing = { y: s.y, support: SUPPORT.SOLID, index: i }
    }
  })
  // Slopes and lifts only catch feet that cross them from above. Down falls past slopes, but never through a lift.
  const offer = (was, now, support, index) => {
    if (before.y > was + EPS || body.y < now || (landing && now >= landing.y)) return
    if (bodyIsClear(solids, body.x, now, height)) landing = { y: now, support, index }
  }
  if (!down) {
    geom.slopes.forEach((s, i) => {
      const now = slopeY(s, body.x)
      if (now !== null) offer(slopeY(s, before.x) ?? now, now, SUPPORT.SLOPE, i)
    })
  }
  geom.lifts.forEach((l, i) => {
    if (body.x + HALF > l.x && body.x - HALF < l.x + l.w) {
      const now = liftY(l, tick)
      offer(now - liftMove(l, tick), now, SUPPORT.LIFT, i)
    }
  })
  if (landing && bodyIsClear(solids, body.x, landing.y, height)) {
    stand(body, landing.y, landing.support, landing.index)
    return true
  }
  return false
}

// Down lies down, except on a slope, where it drops through. Getting up needs headroom.
function chooseStance(body, down, solids) {
  if (down && body.grounded && body.support !== SUPPORT.SLOPE) body.prone = true
  else if (body.prone && !(down && body.grounded)) body.prone = !bodyIsClear(solids, body.x, body.y)
}

const inPortal = (body, { x, y }) => Math.abs(body.x - x) < CONFIG.portal.reach && body.y <= y + 1 && body.y > y - CONFIG.portal.height

// Whoever walks or falls into a portal comes out of its partner at once. That one does not
// take them back until they have stepped out of it.
function passPortal(body, geom) {
  if (body.portal >= 0 && inPortal(body, geom.portals[body.portal])) return false
  const entered = geom.portals.findIndex((p) => inPortal(body, p))
  if (entered < 0) {
    body.portal = -1
    return false
  }
  body.portal = geom.portals[entered].to
  const exit = geom.portals[body.portal]
  body.x = Math.min(CONFIG.world.width - HALF, Math.max(HALF, exit.x))
  stand(body, exit.y, SUPPORT.SOLID, exit.floor)
  return true
}

// Moves one character by one step. Used by the game and by the route finder,
// so routes are always based on what characters can really do.
// Returns 'jump', 'land', 'portal' or null.
export function moveBody(body, input, geom, solids, tick) {
  const move = moveOnce(body, input, geom, solids, tick)
  return passPortal(body, geom) ? 'portal' : move
}

function moveOnce(body, input, geom, solids, tick) {
  const before = { x: body.x, y: body.y }
  const wasGrounded = body.grounded

  if (body.grounded) ride(body, geom, solids, tick)
  chooseStance(body, input.down, solids)

  const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0)
  if (direction) body.facing = direction
  const target = direction * moveSpeed(mobility(body)) * (body.prone ? P.crawlFactor : 1)
  const accel = body.grounded ? P.groundAccel : P.airAccel
  body.vx += Math.max(-accel, Math.min(accel, target - body.vx))
  const ridden = { x: body.x, y: body.y }
  moveX(body, body.vx, solids)

  if (input.jump && !body.jumpHeld) body.jumpBuffer = P.jumpBuffer
  else if (body.jumpBuffer > 0) body.jumpBuffer--
  body.jumpHeld = !!input.jump

  let jumped = false
  if (body.jumpBuffer > 0 && !body.prone && (body.grounded || body.airTime <= P.coyote)) {
    body.vy = -jumpSpeed(mobility(body))
    body.jumpBuffer = 0
    body.airTime = P.coyote + 1
    body.grounded = false
    jumped = true
  }

  if (body.grounded) {
    const footing = findFooting(body, geom, solids, input.down, tick)
    if (footing && bodyIsClear(solids, body.x, footing.y, bodyHeight(body))) {
      stand(body, footing.y, footing.support, footing.index)
      return null
    }
    if (footing) {
      // No headroom further up the slope: stay put.
      body.x = ridden.x
      body.y = ridden.y
      body.vx = 0
      return null
    }
    body.grounded = false
    body.vy = 0
    body.airTime = 0
  }

  body.support = SUPPORT.NONE
  body.supportIndex = -1
  body.airTime++
  const landed = fall(body, geom, solids, input.down, tick, before)
  if (jumped) return 'jump'
  return landed && !wasGrounded ? 'land' : null
}

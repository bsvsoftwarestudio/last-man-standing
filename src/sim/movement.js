import { CONFIG } from '../config.js'
import { bodyIsClear, bodyOverlaps, slopeY } from './collision.js'
import { escalatorDx, liftY } from './movers.js'

const P = CONFIG.player
const HALF = P.width / 2
const EPS = 0.01

// What a character is standing on.
export const SUPPORT = { NONE: 0, SOLID: 1, SLOPE: 2, LIFT: 3 }

// 0 at the last hit before elimination, 1 at full health.
function fitness(health) {
  const { start, hitDamage } = CONFIG.health
  return Math.min(1, Math.max(0, (health - hitDamage) / (start - hitDamage)))
}

export function moveSpeed(health) {
  const min = CONFIG.health.minSpeedFactor
  return P.speed * (min + (1 - min) * fitness(health))
}

export function jumpHeight(health) {
  const min = CONFIG.health.minJumpHeightFactor
  return P.jumpHeight * (min + (1 - min) * fitness(health))
}

// Launch speed that reaches exactly `height` with this step size.
export function jumpSpeed(health) {
  const g = P.gravity
  return g / 2 + Math.sqrt((g * g) / 4 + 2 * g * jumpHeight(health))
}

export function createBody(x, y, health = CONFIG.health.start) {
  return {
    x, y, vx: 0, vy: 0, facing: 1, health,
    grounded: true, support: SUPPORT.NONE, supportIndex: -1,
    airTime: 0, jumpBuffer: 0, jumpHeld: false,
  }
}

function moveX(body, dx, solids) {
  if (!dx) return
  body.x = Math.min(CONFIG.world.width - HALF, Math.max(HALF, body.x + dx))
  for (const s of solids) {
    if (!bodyOverlaps(s, body.x, body.y)) continue
    if (body.grounded && body.y - s.y <= P.stepUp && bodyIsClear(solids, body.x, s.y)) {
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
    const y = body.y + liftY(lift, tick) - liftY(lift, tick - 1)
    if (bodyIsClear(solids, body.x, y)) body.y = y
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
function findFooting(body, geom, solids, down, tick) {
  let best = null
  const offer = (y, support, index) => {
    if (y > body.y + P.snapDown) return
    if (!best || y < best.y || (y === best.y && support === SUPPORT.LIFT)) best = { y, support, index }
  }
  solids.forEach((s, i) => {
    if (body.x + HALF > s.x && body.x - HALF < s.x + s.w && s.y >= body.y - EPS) offer(s.y, SUPPORT.SOLID, i)
  })
  if (down) return best
  geom.slopes.forEach((s, i) => {
    const y = slopeY(s, body.x)
    if (y !== null && y >= body.y - P.slopeCatch) offer(y, SUPPORT.SLOPE, i)
  })
  geom.lifts.forEach((l, i) => {
    const y = liftY(l, tick)
    if (body.x + HALF > l.x && body.x - HALF < l.x + l.w && y >= body.y - P.stepUp) offer(y, SUPPORT.LIFT, i)
  })
  return best
}

function fall(body, geom, solids, down, tick, before) {
  body.vy = Math.min(P.maxFall, body.vy + P.gravity)
  body.y += body.vy
  if (body.y - P.height < 0) {
    body.y = P.height
    body.vy = Math.max(0, body.vy)
  }

  let landing = null
  solids.forEach((s, i) => {
    if (!bodyOverlaps(s, body.x, body.y)) return
    if (body.vy < 0) {
      body.y = s.y + s.h + P.height
      body.vy = 0
    } else if (!landing || s.y < landing.y) {
      landing = { y: s.y, support: SUPPORT.SOLID, index: i }
    }
  })
  // Slopes and lifts only catch feet that cross them from above.
  if (!down) {
    const offer = (was, now, support, index) => {
      if (before.y > was + EPS || body.y < now || (landing && now >= landing.y)) return
      if (bodyIsClear(solids, body.x, now)) landing = { y: now, support, index }
    }
    geom.slopes.forEach((s, i) => {
      const now = slopeY(s, body.x)
      if (now !== null) offer(slopeY(s, before.x) ?? now, now, SUPPORT.SLOPE, i)
    })
    geom.lifts.forEach((l, i) => {
      if (body.x + HALF > l.x && body.x - HALF < l.x + l.w) {
        offer(liftY(l, tick - 1), liftY(l, tick), SUPPORT.LIFT, i)
      }
    })
  }
  if (landing && bodyIsClear(solids, body.x, landing.y)) {
    stand(body, landing.y, landing.support, landing.index)
    return true
  }
  return false
}

// Moves one character by one step. Used by the game and by the route finder,
// so routes are always based on what characters can really do.
// Returns 'jump', 'land' or null.
export function moveBody(body, input, geom, solids, tick) {
  const before = { x: body.x, y: body.y }
  const wasGrounded = body.grounded

  if (body.grounded) ride(body, geom, solids, tick)

  const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0)
  if (direction) body.facing = direction
  const target = direction * moveSpeed(body.health)
  const accel = body.grounded ? P.groundAccel : P.airAccel
  body.vx += Math.max(-accel, Math.min(accel, target - body.vx))
  const ridden = { x: body.x, y: body.y }
  moveX(body, body.vx, solids)

  if (input.jump && !body.jumpHeld) body.jumpBuffer = P.jumpBuffer
  else if (body.jumpBuffer > 0) body.jumpBuffer--
  body.jumpHeld = !!input.jump

  let jumped = false
  if (body.jumpBuffer > 0 && (body.grounded || body.airTime <= P.coyote)) {
    body.vy = -jumpSpeed(body.health)
    body.jumpBuffer = 0
    body.airTime = P.coyote + 1
    body.grounded = false
    jumped = true
  }

  if (body.grounded) {
    const footing = findFooting(body, geom, solids, input.down, tick)
    if (footing && bodyIsClear(solids, body.x, footing.y)) {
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

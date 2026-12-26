import { CONFIG } from '../config.js'
import { bodyHeight, reachHalf } from './collision.js'

// Lift position depends only on the step count, so every computer agrees on it.
// Cycle: wait at the bottom, rise, wait at the top, descend.
// The platforms of a one-way lift never wait, and start again as soon as they arrive.
export function liftPeriod(lift) {
  if (lift.loop) return lift.travel / lift.speed
  return 2 * (Math.ceil(lift.travel / lift.speed) + lift.pause)
}

export function liftY(lift, tick) {
  if (lift.loop) {
    const along = (((tick * lift.speed + lift.offset) % lift.travel) + lift.travel) % lift.travel
    return lift.direction === 'up' ? lift.y + lift.travel - along : lift.y + along
  }
  const move = Math.ceil(lift.travel / lift.speed)
  const half = move + lift.pause
  const period = half * 2
  const start = lift.direction === 'down' ? half : 0
  const t = (((tick + start) % period) + period) % period
  const bottom = lift.y + lift.travel
  if (t < lift.pause) return bottom
  if (t < half) return Math.max(lift.y, bottom - (t - lift.pause) * lift.speed)
  if (t < half + lift.pause) return lift.y
  return Math.min(bottom, lift.y + (t - half - lift.pause) * lift.speed)
}

// How far it moved in this step. Going back to the start is not moving: nobody is taken along.
export function liftMove(lift, tick) {
  const move = liftY(lift, tick) - liftY(lift, tick - 1)
  return Math.abs(move) > lift.speed * 2 ? 0 : move
}

// Sideways carry of an escalator; positive is right.
export function escalatorDx(slope) {
  if (slope.type !== 'escalator') return 0
  const uphill = slope.direction === 'right' ? 1 : -1
  return slope.travel === 'up' ? uphill * slope.speed : -uphill * slope.speed
}

const inDoorway = (state, door) => state.players.some((p) => {
  const half = reachHalf(p)
  return p.alive && p.x + half > door.x && p.x - half < door.x + door.w &&
    p.y > door.y && p.y - bodyHeight(p) < door.y + door.h
})

// Once somebody has gone through, a closed door cannot be opened again for a while.
function closeDoor(state, i) {
  state.doors[i] = false
  state.doorTimers[i] = 0
  state.doorLocks[i] = state.doorUsed[i] ? CONFIG.door.lockFor : 0
  state.doorUsed[i] = false
}

// Opened doors close by themselves: soon after somebody has gone through, or later if nobody does.
// A door that the level starts open stays open until it is first used.
export function updateDoors(state, geom, events) {
  geom.doors.forEach((door, i) => {
    if (!state.doors[i]) {
      if (state.doorLocks[i] > 0) state.doorLocks[i]--
      return
    }
    if (inDoorway(state, door)) {
      state.doorTimers[i] = CONFIG.door.closeDelay
      state.doorUsed[i] = true
    } else if (state.doorTimers[i] > 0 && --state.doorTimers[i] === 0) {
      closeDoor(state, i)
      events.push({ type: 'door', door: i, open: false, playerId: null })
    }
  })
}

// The nearest door a player could use from here, or -1.
export function doorInReach(geom, player) {
  const { doorReach } = CONFIG.player
  let best = -1
  let bestDistance = doorReach
  geom.doors.forEach((door, i) => {
    const distance = Math.abs(door.x + door.w / 2 - player.x)
    const level = player.y > door.y && player.y - bodyHeight(player) < door.y + door.h
    if (level && distance <= bestDistance) {
      best = i
      bestDistance = distance
    }
  })
  return best
}

export function interactWithDoor(state, geom, player, events) {
  const best = doorInReach(geom, player)
  if (best < 0) return
  if (state.doors[best] && inDoorway(state, geom.doors[best])) return
  if (state.doorLocks[best] > 0) {
    events.push({ type: 'locked', door: best, playerId: player.id })
    return
  }
  if (state.doors[best]) closeDoor(state, best)
  else {
    state.doors[best] = true
    state.doorTimers[best] = CONFIG.door.openFor
  }
  events.push({ type: 'door', door: best, open: state.doors[best], playerId: player.id })
}

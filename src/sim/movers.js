import { CONFIG } from '../config.js'

// Lift position depends only on the step count, so every computer agrees on it.
// Cycle: wait at the bottom, rise, wait at the top, descend.
export function liftPeriod(lift) {
  return 2 * (Math.ceil(lift.travel / lift.speed) + lift.pause)
}

export function liftY(lift, tick) {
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

// Sideways carry of an escalator; positive is right.
export function escalatorDx(slope) {
  if (slope.type !== 'escalator') return 0
  const uphill = slope.direction === 'right' ? 1 : -1
  return slope.travel === 'up' ? uphill * slope.speed : -uphill * slope.speed
}

export function interactWithDoor(state, geom, player, events) {
  const { doorReach, height, width } = CONFIG.player
  let best = -1
  let bestDistance = doorReach
  geom.doors.forEach((door, i) => {
    const distance = Math.abs(door.x + door.w / 2 - player.x)
    const level = player.y > door.y && player.y - height < door.y + door.h
    if (level && distance <= bestDistance) {
      best = i
      bestDistance = distance
    }
  })
  if (best < 0) return
  const door = geom.doors[best]
  if (state.doors[best]) {
    const blocked = state.players.some((p) => p.alive &&
      p.x + width / 2 > door.x && p.x - width / 2 < door.x + door.w &&
      p.y > door.y && p.y - height < door.y + door.h)
    if (blocked) return
  }
  state.doors[best] = !state.doors[best]
  events.push({ type: 'door', door: best, open: state.doors[best], playerId: player.id })
}

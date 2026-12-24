import { CONFIG } from '../config.js'
import { randomInt } from './rng.js'

export function updateAmmo(state, geom, events) {
  const { interval, maxOnMap, amount, pickupRadius } = CONFIG.ammo

  if (--state.ammoTimer <= 0) {
    state.ammoTimer = interval
    const free = geom.ammoPoints.map((_, i) => i).filter((i) => !state.pickups.some((p) => p.point === i))
    if (free.length && state.pickups.length < maxOnMap) {
      const pickup = { id: state.nextId++, point: free[randomInt(state, free.length)] }
      state.pickups.push(pickup)
      events.push({ type: 'ammoSpawned', pickup: { ...pickup } })
    }
  }

  state.pickups = state.pickups.filter((pickup) => {
    const point = geom.ammoPoints[pickup.point]
    const taker = state.players.find((p) => p.alive && p.ammo < CONFIG.gun.maxAmmo &&
      Math.abs(p.x - point.x) < pickupRadius && Math.abs(p.y - point.y) < pickupRadius)
    if (!taker) return true
    taker.ammo = Math.min(CONFIG.gun.maxAmmo, taker.ammo + amount)
    events.push({ type: 'pickup', playerId: taker.id, x: point.x, y: point.y })
    return false
  })
}

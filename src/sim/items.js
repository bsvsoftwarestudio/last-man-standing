import { CONFIG } from '../config.js'
import { random, randomInt } from './rng.js'

export const ITEM_KINDS = ['ammo', 'health', 'grenade', 'machineGun']

// What each kind does. `room` is how much more of it the player could use.
const EFFECTS = {
  ammo: {
    room: (p) => CONFIG.gun.maxAmmo - p.ammo,
    give: (p, amount) => { p.ammo += amount },
  },
  health: {
    room: (p) => CONFIG.health.start - p.health,
    give: (p, amount) => {
      p.health += amount
      p.legWounds = Math.max(0, p.legWounds - 1)
    },
  },
  grenade: {
    room: (p) => CONFIG.grenade.maxCarried - p.grenades,
    give: (p, amount) => { p.grenades += amount },
  },
  machineGun: {
    room: (p) => CONFIG.machineGun.maxRounds - p.machineGunRounds,
    give: (p, amount) => { p.machineGunRounds += amount },
  },
}

export const canUse = (player, kind) => EFFECTS[kind].room(player) > 0

// Anywhere from half to one and a half times the usual wait, so nobody can time it.
const nextWait = (state, kind) => Math.round(CONFIG.items[kind].every * (0.5 + random(state)))

function place(state, geom, kind, events) {
  const free = geom.itemPoints.map((_, i) => i).filter((i) => !state.pickups.some((p) => p.point === i))
  if (!free.length || state.pickups.filter((p) => p.kind === kind).length >= CONFIG.items[kind].max) return
  const pickup = { id: state.nextId++, kind, point: free[randomInt(state, free.length)] }
  state.pickups.push(pickup)
  events.push({ type: 'itemSpawned', pickup: { ...pickup } })
}

export function createItems(state, geom) {
  for (const kind of ITEM_KINDS) {
    const { atStart, from } = CONFIG.items[kind]
    for (let i = 0; i < atStart; i++) place(state, geom, kind, [])
    state.itemTimers[kind] = from ? from[0] + randomInt(state, from[1] - from[0]) : nextWait(state, kind)
  }
}

export function updateItems(state, geom, events) {
  for (const kind of ITEM_KINDS) {
    if (--state.itemTimers[kind] > 0) continue
    state.itemTimers[kind] = nextWait(state, kind)
    place(state, geom, kind, events)
  }

  const reach = CONFIG.items.pickupRadius
  state.pickups = state.pickups.filter((pickup) => {
    const { kind } = pickup
    const point = geom.itemPoints[pickup.point]
    const taker = state.players.find((p) => p.alive && canUse(p, kind) &&
      Math.abs(p.x - point.x) < reach && Math.abs(p.y - point.y) < reach)
    if (!taker) return true
    const amount = Math.min(EFFECTS[kind].room(taker), CONFIG.items[kind].amount)
    EFFECTS[kind].give(taker, amount)
    events.push({ type: 'pickup', kind, amount, playerId: taker.id, x: point.x, y: point.y })
    return false
  })
}

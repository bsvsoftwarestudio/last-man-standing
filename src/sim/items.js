import { CONFIG } from '../config.js'
import { bodyIsClear, getGeometry, slopeY } from './collision.js'
import { random, randomInt } from './rng.js'

export const ITEM_KINDS = ['ammo', 'health', 'grenade', 'machineGun', 'shotgun']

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
    give: (p, amount) => {
      if (!p.machineGunRounds) p.gun = 'machineGun' // a new gun goes straight into the hand
      p.machineGunRounds += amount
    },
  },
  shotgun: {
    room: (p) => CONFIG.shotgun.maxRounds - p.shotgunRounds,
    give: (p, amount) => {
      if (!p.shotgunRounds) p.gun = 'shotgun'
      p.shotgunRounds += amount
    },
  },
}

export const canUse = (player, kind) => EFFECTS[kind].room(player) > 0

// Anywhere from half to one and a half times the usual wait, so nobody can time it.
const nextWait = (state, kind) => Math.round(CONFIG.items[kind].every * (0.5 + random(state)))

function place(state, geom, kind, events) {
  const free = geom.itemPoints.map((_, i) => i).filter((i) => !state.pickups.some((p) => p.point === i))
  if (!free.length || state.pickups.filter((p) => p.kind === kind && p.point >= 0).length >= CONFIG.items[kind].max) return
  const point = free[randomInt(state, free.length)]
  const { x, y } = geom.itemPoints[point]
  const pickup = { id: state.nextId++, kind, point, x, y, amount: CONFIG.items[kind].amount }
  state.pickups.push(pickup)
  events.push({ type: 'itemSpawned', pickup: { ...pickup } })
}

// The first floor or slope at or below a height.
function groundBelow(geom, x, y) {
  let best = CONFIG.world.height
  for (const s of geom.solids) if (x >= s.x && x <= s.x + s.w && s.y >= y && s.y < best) best = s.y
  for (const s of geom.slopes) {
    const top = slopeY(s, x)
    if (top !== null && top >= y && top < best) best = top
  }
  return best
}

// Whoever is out leaves everything they carried where they were, side by side, for anybody to take.
export function dropItems(state, player) {
  const geom = getGeometry(state.level)
  const left = [['ammo', 'ammo'], ['grenade', 'grenades'], ['machineGun', 'machineGunRounds'], ['shotgun', 'shotgunRounds']]
    .filter(([, field]) => player[field] > 0)
  const floor = groundBelow(geom, player.x, player.y - 2)
  left.forEach(([kind, field], i) => {
    let x = player.x + (i - (left.length - 1) / 2) * CONFIG.items.dropSpacing
    let y = groundBelow(geom, x, floor - CONFIG.player.stepUp)
    // Not over an edge or inside a wall: then it lies where they were.
    if (Math.abs(y - floor) > CONFIG.player.stepUp || !bodyIsClear(geom.solids, x, y)) [x, y] = [player.x, floor]
    state.pickups.push({ id: state.nextId++, kind, point: -1, x: Math.round(x), y: Math.round(y), amount: player[field], ...(state.respawn && { until: state.tick + CONFIG.respawn.dropsLast }) })
    player[field] = 0
  })
  // A round without an end would fill up.
  const drops = state.pickups.filter((p) => p.point < 0)
  const excess = new Set(state.respawn ? drops.slice(0, Math.max(0, drops.length - CONFIG.respawn.maxDrops)) : [])
  if (excess.size) state.pickups = state.pickups.filter((p) => !excess.has(p))
}

export function createItems(state, geom) {
  for (const kind of ITEM_KINDS) {
    for (let i = 0; i < CONFIG.items[kind].atStart; i++) place(state, geom, kind, [])
    state.itemTimers[kind] = nextWait(state, kind)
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
    if (state.tick >= pickup.until) return false
    const { kind } = pickup
    const taker = state.players.find((p) => p.alive && canUse(p, kind) &&
      Math.abs(p.x - pickup.x) < reach && Math.abs(p.y - pickup.y) < reach)
    if (!taker) return true
    const amount = Math.min(EFFECTS[kind].room(taker), pickup.amount)
    EFFECTS[kind].give(taker, amount)
    events.push({ type: 'pickup', kind, amount, playerId: taker.id, x: pickup.x, y: pickup.y })
    return false
  })
}

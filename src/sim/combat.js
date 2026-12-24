import { CONFIG } from '../config.js'
import { lineDistance } from './collision.js'

export function shoot(state, player, pressed, events) {
  if (player.cooldown > 0) return
  if (player.ammo <= 0) {
    if (pressed) events.push({ type: 'empty', playerId: player.id })
    return
  }
  player.ammo--
  player.shots++
  player.cooldown = CONFIG.gun.cooldown
  const bullet = {
    id: state.nextId++,
    owner: player.id,
    x: player.x,
    y: player.y - CONFIG.gun.bulletHeight,
    vx: player.facing * CONFIG.gun.bulletSpeed,
  }
  state.bullets.push(bullet)
  events.push({ type: 'shot', playerId: player.id, bullet: { ...bullet } })
}

export function eliminate(state, player, byId, events) {
  player.alive = false
  player.health = 0
  player.place = state.players.filter((p) => p.alive).length + 1
  player.eliminatedBy = byId
  events.push({ type: 'eliminated', playerId: player.id, by: byId, x: player.x, y: player.y })
}

// Bullets are resolved in the order they were fired. When two would eliminate the last
// two players on the same step, the older bullet decides, so there is always one winner.
export function moveBullets(state, solids, events) {
  const half = CONFIG.player.width / 2
  const kept = []
  for (const b of state.bullets) {
    const next = b.x + b.vx
    const wall = lineDistance(solids, b.x, next, b.y)
    let victim = null
    let nearest = Math.min(Math.abs(b.vx), wall)
    for (const p of state.players) {
      if (!p.alive || p.id === b.owner) continue
      if (b.y >= p.y || b.y <= p.y - CONFIG.player.height) continue
      const edge = b.vx > 0 ? p.x - half - b.x : b.x - (p.x + half)
      if (edge < -CONFIG.player.width) continue // already behind the bullet
      const distance = Math.max(0, edge)
      if (distance <= nearest && (!victim || distance < nearest)) {
        victim = p
        nearest = distance
      }
    }
    if (victim) {
      hit(state, b, victim, events)
      if (state.phase === 'over') return
    } else if (wall <= Math.abs(b.vx)) {
      events.push({ type: 'impact', x: b.x + Math.sign(b.vx) * wall, y: b.y, bulletId: b.id })
    } else if (next > 0 && next < CONFIG.world.width) {
      b.x = next
      kept.push(b)
    }
  }
  state.bullets = kept
}

function hit(state, bullet, victim, events) {
  victim.health = Math.max(0, victim.health - CONFIG.health.hitDamage)
  const shooter = state.players.find((p) => p.id === bullet.owner)
  if (shooter) shooter.hits++
  events.push({ type: 'hit', playerId: victim.id, by: bullet.owner, health: victim.health, x: victim.x, y: bullet.y, bulletId: bullet.id })
  if (victim.health > 0) return
  if (shooter) shooter.kills++
  eliminate(state, victim, bullet.owner, events)
  checkWinner(state, events)
}

export function checkWinner(state, events) {
  if (state.phase === 'over') return
  const alive = state.players.filter((p) => p.alive)
  if (alive.length > 1) return
  state.phase = 'over'
  state.winnerId = alive[0]?.id ?? null
  if (alive[0]) alive[0].place = 1
  state.bullets = []
  events.push({ type: 'over', winnerId: state.winnerId })
}

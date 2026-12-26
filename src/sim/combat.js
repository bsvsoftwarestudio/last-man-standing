import { CONFIG } from '../config.js'
import { bodyHeight, lineDistance, muzzleHeight, reachHalf } from './collision.js'

// The machine gun takes over for as long as it has rounds.
export const weapon = (player) => (player.machineGunRounds > 0 ? 'machineGun' : 'gun')
export const canShoot = (player) => player.ammo > 0 || player.machineGunRounds > 0

export function shoot(state, player, pressed, events) {
  if (player.cooldown > 0) return
  if (!canShoot(player)) {
    if (pressed) events.push({ type: 'empty', playerId: player.id })
    return
  }
  const gun = weapon(player)
  if (gun === 'machineGun') player.machineGunRounds--
  else player.ammo--
  player.shots++
  player.cooldown = CONFIG[gun].cooldown
  const bullet = {
    id: state.nextId++,
    owner: player.id,
    gun,
    x: player.x,
    y: player.y - muzzleHeight(player.prone),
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
  const kept = []
  for (const b of state.bullets) {
    const next = b.x + b.vx
    const wall = lineDistance(solids, b.x, next, b.y)
    let victim = null
    let nearest = Math.min(Math.abs(b.vx), wall)
    for (const p of state.players) {
      if (!p.alive || p.id === b.owner) continue
      if (b.y >= p.y || b.y <= p.y - bodyHeight(p)) continue
      const half = reachHalf(p)
      const edge = b.vx > 0 ? p.x - half - b.x : b.x - (p.x + half)
      if (edge < -2 * half) continue // already behind the bullet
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

// Standing, height decides. Lying down, a shot from behind reaches the legs first.
function partHit(bullet, victim) {
  const legs = victim.prone ? bullet.vx * victim.facing > 0 : victim.y - bullet.y < CONFIG.player.legHeight
  return legs ? 'legs' : 'body'
}

function hit(state, bullet, victim, events) {
  const part = partHit(bullet, victim)
  const { legDamage, bodyDamage, legWound } = CONFIG[bullet.gun]
  if (part === 'legs') victim.legWounds += legWound
  const shooter = state.players.find((p) => p.id === bullet.owner)
  if (shooter) shooter.hits++
  damage(state, victim, bullet.owner, part === 'legs' ? legDamage : bodyDamage, { part, x: victim.x, y: bullet.y, bulletId: bullet.id }, events)
}

// Takes health away, whatever the cause. `about` is added to the event for drawing.
export function damage(state, victim, byId, amount, about, events) {
  // Somebody practising alone can be hurt by their own grenade, but never out of the round.
  const least = state.players.length === 1 ? CONFIG.health.crippled : 0
  victim.health = Math.max(least, victim.health - amount)
  events.push({ type: 'hit', playerId: victim.id, by: byId, damage: amount, health: victim.health, ...about })
  if (victim.health > 0) return
  const killer = state.players.find((p) => p.id === byId)
  if (killer && killer !== victim) killer.kills++
  eliminate(state, victim, byId, events)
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
  state.grenades = []
  events.push({ type: 'over', winnerId: state.winnerId })
}

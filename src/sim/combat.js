import { CONFIG } from '../config.js'
import { dropItems } from './items.js'
import { comeBackLater, countKnockout, endRound, finish } from './respawn.js'
import { bodyHeight, lineDistance, muzzleHeight, reachHalf } from './collision.js'

// What each gun uses up. 'gun' is the pistol everybody has.
const ROUNDS = { gun: 'ammo', machineGun: 'machineGunRounds', shotgun: 'shotgunRounds' }
export const GUNS = Object.keys(ROUNDS)
export const loadedGuns = (player) => GUNS.filter((gun) => player[ROUNDS[gun]] > 0)
export const canShoot = (player) => loadedGuns(player).length > 0

// The gun in hand: the chosen one, or once that is empty the first that is not.
export function weapon(player) {
  const loaded = loadedGuns(player)
  return loaded.includes(player.gun) ? player.gun : loaded[0] ?? 'gun'
}

// Goes round the guns that have rounds left, one for each press.
export function swapGun(player, pressed) {
  if (pressed && !player.swapHeld) {
    const loaded = loadedGuns(player)
    if (loaded.length) player.gun = loaded[(loaded.indexOf(weapon(player)) + 1) % loaded.length]
  }
  player.swapHeld = !!pressed
}

export function shoot(state, player, pressed, events) {
  if (player.cooldown > 0) return
  if (!canShoot(player)) {
    if (pressed) events.push({ type: 'empty', playerId: player.id })
    return
  }
  const gun = weapon(player)
  player[ROUNDS[gun]]--
  player.shots++
  player.safe = 0
  player.cooldown = CONFIG[gun].cooldown
  const bullet = {
    id: state.nextId++,
    owner: player.id,
    gun,
    x: player.x,
    y: player.y - muzzleHeight(player.prone),
    vx: player.facing * CONFIG.gun.bulletSpeed,
    from: player.x,
    age: 0, // steps in flight
    end: null, // how far it got, once it has hit something solid or left the arena
    spent: false, // no longer flying, but somebody has yet to see it arrive
    unsure: 0, // until this step it is not known whether it hit somebody; drawn as if it did
  }
  state.bullets.push(bullet)
  events.push({ type: 'shot', playerId: player.id, bullet: { ...bullet } })
}

// byId is null when nobody did it. Then cause is 'fall' or 'hazard', or null for somebody who left.
export function eliminate(state, player, byId, events, cause = null) {
  dropItems(state, player)
  player.alive = false
  player.health = 0
  if (!state.respawn) player.place = state.players.filter((p) => p.alive).length + 1
  player.eliminatedBy = byId
  countKnockout(state.players, { playerId: player.id, by: byId })
  if (state.respawn) comeBackLater(state, player)
  events.push({ type: 'eliminated', playerId: player.id, by: byId, cause, x: player.x, y: player.y })
}

// Bullets are resolved in the order they were fired. When two would eliminate the last
// two players on the same step, the older bullet decides, so there is always one winner.
// Somebody playing over the internet sees bullets a little late, so for them each bullet is judged
// where they saw it: `delay` steps behind. A bullet that has hit a wall is kept, spent, until then.
export function moveBullets(state, solids, events) {
  const kept = []
  const longest = Math.max(0, ...state.players.map((p) => (p.alive ? p.delay : 0)))
  for (const b of state.bullets) {
    b.age++
    const speed = Math.abs(b.vx)
    const way = Math.sign(b.vx)
    let impact = null
    if (!b.spent) {
      const next = b.x + b.vx
      const wall = lineDistance(solids, b.x, next, b.y)
      if (wall <= speed) {
        b.end = (b.age - 1) * speed + wall
        impact = { type: 'impact', x: b.x + way * wall, y: b.y, bulletId: b.id }
      } else if (next <= 0 || next >= CONFIG.world.width) b.end = b.age * speed
      else b.x = next
      b.spent = b.end !== null
    }
    let victim = null
    let nearest = Infinity
    for (const p of state.players) {
      if (!p.alive || p.safe || p.id === b.owner) continue
      if (b.y >= p.y || b.y <= p.y - bodyHeight(p)) continue
      const half = reachHalf(p)
      const edge = (p.x - b.from) * way - half // distance along its path at which it touches them
      const meets = (age, slack) => {
        const reached = Math.min(age * speed, b.end ?? Infinity)
        return age > 0 && edge <= reached && edge >= (age - 1 - slack) * speed - 2 * half
      }
      if (p.delay && !b.spent && meets(b.age, 0)) b.unsure = state.tick + p.delay
      // One step of slack, because the delay may shrink by a step at a time.
      if (!meets(b.age - p.delay, p.delay ? 1 : 0)) continue
      const distance = Math.max(0, edge - (b.age - p.delay - 1) * speed)
      if (!victim || distance < nearest) {
        victim = p
        nearest = distance
      }
    }
    if (impact && !victim) events.push(impact)
    if (victim) {
      hit(state, b, victim, events)
      if (state.phase === 'over') return
    } else if (!b.spent || (b.age - longest) * speed < b.end) kept.push(b)
  }
  state.bullets = kept
}

// Standing, height decides. Lying down, a shot from behind reaches the legs first.
function partHit(bullet, victim) {
  const legs = victim.prone ? bullet.vx * victim.facing > 0 : victim.y - bullet.y < CONFIG.player.legHeight
  return legs ? 'legs' : 'body'
}

// A fixed number, or for a shotgun [close up, far away].
function strength(damage, gun, distance) {
  if (!Array.isArray(damage)) return damage
  const { near, far } = CONFIG[gun]
  const part = Math.min(1, Math.max(0, (distance - near) / (far - near)))
  return Math.round(damage[0] + (damage[1] - damage[0]) * part)
}

function hit(state, bullet, victim, events) {
  const part = partHit(bullet, victim)
  const { legDamage, bodyDamage, legWound } = CONFIG[bullet.gun]
  if (part === 'legs') victim.legWounds += legWound
  const shooter = state.players.find((p) => p.id === bullet.owner)
  if (shooter) shooter.hits++
  const amount = strength(part === 'legs' ? legDamage : bodyDamage, bullet.gun, Math.abs(victim.x - bullet.from))
  damage(state, victim, bullet.owner, amount, { part, x: victim.x, y: bullet.y, bulletId: bullet.id }, events)
}

// Takes health away, whatever the cause. `about` is added to the event for drawing.
export function damage(state, victim, byId, amount, about, events) {
  if (victim.safe) return
  // Somebody practising alone can be hurt by their own grenade, but never out of the round.
  const least = state.players.length === 1 ? CONFIG.health.crippled : 0
  victim.health = Math.max(least, victim.health - amount)
  events.push({ type: 'hit', playerId: victim.id, by: byId, damage: amount, health: victim.health, ...about })
  if (victim.health > 0) return
  eliminate(state, victim, byId, events, ['fall', 'hazard'].includes(about.part) ? about.part : null)
  checkWinner(state, events)
}

export function checkWinner(state, events) {
  if (state.phase === 'over') return
  if (state.respawn) {
    if (state.players.filter((p) => !p.left).length <= 1) endRound(state, events)
    return
  }
  const alive = state.players.filter((p) => p.alive)
  if (alive.length > 1) return
  if (alive[0]) alive[0].place = 1
  finish(state, alive[0]?.id ?? null, events)
}

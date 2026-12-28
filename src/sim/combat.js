import { CONFIG } from '../config.js'
import { dropItems } from './items.js'
import { comeBackLater, countKnockout, endRound, finish } from './respawn.js'
import { bodyHeight, lineDistance, lineIsClear, muzzleHeight, reachHalf } from './collision.js'
import { ROUNDS, weapon } from './weapons.js'

// pressed: whether the key went down on this step. Uses whatever is in hand. For the knife it only pushes the
// event 'stab'; whom that hurts is up to `stab`, once everybody has moved.
export function shoot(state, player, pressed, events) {
  if (player.cooldown > 0) return
  const gun = weapon(player)
  if (CONFIG[gun].single && !pressed) return
  player.safe = 0
  player.cooldown = CONFIG[gun].cooldown
  if (gun === 'knife') {
    events.push({ type: 'stab', playerId: player.id })
    return
  }
  player[ROUNDS[gun]]--
  player.gun = weapon(player) // now, so that finding another later does not bring back an old choice
  player.shots++
  const bullet = {
    id: state.nextId++,
    owner: player.id,
    gun,
    x: player.x,
    y: player.y - muzzleHeight(player.prone),
    vx: player.facing * (CONFIG[gun].bulletSpeed ?? CONFIG.gun.bulletSpeed),
    from: player.x,
    age: 0, // steps in flight
    end: null, // how far it got, once it has hit something solid or left the arena
    spent: false, // no longer flying, but somebody has yet to see it arrive
    unsure: 0, // until this step it is not known whether it hit somebody; drawn as if it did
  }
  state.bullets.push(bullet)
  events.push({ type: 'shot', playerId: player.id, bullet: { ...bullet } })
}

// Hurts the nearest one in front within reach. Somebody playing over the internet sees the others a little
// late, so for them it goes by where the others were then: `trail` holds that, the newest last.
export function stab(state, player, solids, events) {
  if (!player.alive || state.phase === 'over') return
  const { reach, damage: amount } = CONFIG.knife
  const middle = (body) => body.y - bodyHeight(body) / 2
  let victim = null
  let nearest = Infinity
  for (const p of state.players) {
    if (p === player || !p.alive || p.safe) continue
    const seen = p.trail[p.trail.length - 1 - player.delay] ?? p
    const ahead = (seen.x - player.x) * player.facing
    const gap = Math.max(0, Math.abs(ahead) - reachHalf(seen))
    if (ahead < -reachHalf(seen) || gap > reach || gap >= nearest) continue
    if (seen.y - bodyHeight(seen) >= player.y || seen.y <= player.y - bodyHeight(player)) continue
    if (!lineIsClear(solids, player.x, middle(player), seen.x, middle(seen))) continue
    victim = p
    nearest = gap
  }
  if (victim) damage(state, victim, player.id, amount, { part: 'knife', x: victim.x, y: middle(victim) }, events)
}

// Remembers where everybody was, for as far back as the slowest connection needs.
export function keepTrails(state) {
  const longest = Math.max(0, ...state.players.map((p) => p.delay))
  for (const p of state.players) {
    if (longest) p.trail.push({ x: p.x, y: p.y, prone: p.prone })
    while (p.trail.length > (longest && longest + 1)) p.trail.shift()
  }
}

// Something goes off. The blast hurts nobody yet: see `hurt` in grenades.js. `id` is the grenade's or the rocket's.
export function explode(state, { id, owner, x, y, rocket = false }, events) {
  events.push({ type: 'explosion', playerId: owner, x, y, grenadeId: id })
  const blast = { x, y, owner, rocket, tick: state.tick, waiting: state.players.filter((p) => p.alive).map((p) => p.id) }
  state.blasts.push(blast)
  return blast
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
// A rocket goes off where it is, for everybody; its blast waits for them, as a grenade's does.
export function moveBullets(state, solids, events) {
  const kept = []
  const longest = Math.max(0, ...state.players.map((p) => (p.alive ? p.delay : 0)))
  for (const b of state.bullets) {
    b.age++
    const speed = Math.abs(b.vx)
    const way = Math.sign(b.vx)
    const rocket = CONFIG[b.gun].explodes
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
      const delay = rocket ? 0 : p.delay
      const edge = (p.x - b.from) * way - half // distance along its path at which it touches them
      const meets = (age, slack) => {
        const reached = Math.min(age * speed, b.end ?? Infinity)
        return age > 0 && edge <= reached && edge >= (age - 1 - slack) * speed - 2 * half
      }
      if (delay && !b.spent && meets(b.age, 0)) b.unsure = state.tick + delay
      // One step of slack, because the delay may shrink by a step at a time.
      if (!meets(b.age - delay, delay ? 1 : 0)) continue
      const distance = Math.max(0, edge - (b.age - delay - 1) * speed)
      if (!victim || distance < nearest) {
        victim = p
        nearest = distance
      }
    }
    if (rocket) {
      const edge = way > 0 ? CONFIG.world.width - b.from : b.from
      const flown = victim ? (victim.x - b.from) * way - reachHalf(victim) : Math.min(b.end, edge)
      // Just short of what it hit, so that nobody on this side of a wall is shielded by it.
      if (victim || b.spent) explode(state, { id: b.id, owner: b.owner, x: b.from + way * Math.max(0, flown - 1), y: b.y, rocket }, events)
      else kept.push(b)
      continue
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
  const { deadly, legDamage, bodyDamage, legWound } = CONFIG[bullet.gun]
  if (part === 'legs' && !deadly) victim.legWounds += legWound
  const shooter = state.players.find((p) => p.id === bullet.owner)
  if (shooter) shooter.hits++
  const amount = deadly ? victim.health : strength(part === 'legs' ? legDamage : bodyDamage, bullet.gun, Math.abs(victim.x - bullet.from))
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
    if (!state.open && state.players.filter((p) => !p.left).length <= 1) endRound(state, events)
    return
  }
  const alive = state.players.filter((p) => p.alive)
  if (alive.length > 1) return
  if (alive[0]) alive[0].place = 1
  finish(state, alive[0]?.id ?? null, events)
}

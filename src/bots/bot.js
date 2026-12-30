// A bot looks at the state and returns an input object, exactly like a human's keyboard does.
// Its memory is plain data. Difficulty only changes how fast and how well it reacts.
import { CONFIG } from '../config.js'
import { findRoute, floorAt, getNavGraph, LEAVE_ABOVE, linkKey, nodeUnder, steer, survives } from '../level/navgraph.js'
import { activeSolids, bodyHeight, bodyOverlaps, getGeometry, lineDistance, lineIsClear, muzzleHeight, reachHalf, slopeY } from '../sim/collision.js'
import { emptyInput } from '../sim/input.js'
import { hazardNow } from '../sim/hazards.js'
import { canUse } from '../sim/items.js'
import { jumpHeight, mobility, SUPPORT } from '../sim/movement.js'
import { liftPeriod, liftY } from '../sim/movers.js'
import { random, randomInt } from '../sim/rng.js'
import { canShoot, loadedGuns, weapon } from '../sim/weapons.js'

const P = CONFIG.player
const B = CONFIG.bots
const STUCK_AFTER = 100
const DODGE_JUMP = 48 // a jump lower than this will not clear a bullet at chest height

export function createBot(id, difficulty, seed) {
  return {
    id,
    difficulty,
    rng: seed | 0,
    nodeId: -1, // last place stood on
    route: [], // links still to travel
    goal: null, // { kind, nodeId, x, targetId }. kind: 'item', 'hunt', 'wander', or 'leave' for getting out of a crowd
    replanAt: 0,
    avoid: [], // links that recently failed
    avoidUntil: 0,
    leaving: false, // committed to the first link of the route
    flying: false, // has left the ground since committing
    link: { key: '', since: 0 }, // how long the current link has been tried
    spotted: {}, // enemy id -> tick first seen in the line of fire
    nextShotAt: 0,
    judged: {}, // bullet id -> tick at which to dodge, or -1
    noticed: {}, // grenade id -> 1 spotted, -1 missed
    heeded: {}, // hazard number -> 1 seen coming, -1 missed, until it is over
    still: { x: 0, y: 0, since: 0 },
    wanderUntil: 0,
    leaveUntil: 0, // getting out of a crowd takes no longer than this
    leaveAgain: 0, // and does not start again before this
    closeSince: 0, // when somebody came within reach of the knife; 0 for nobody
    backUntil: 0, // stepping back from somebody too close
    backAgain: 0, // not again before this, so there is time to shoot
  }
}

export function botInput(bot, state) {
  const input = emptyInput()
  const me = state.players.find((p) => p.id === bot.id)
  if (me && !me.alive && bot.nodeId >= 0) Object.assign(bot, createBot(bot.id, bot.difficulty, bot.rng)) // comes back somewhere else
  if (!me?.alive || state.phase !== 'playing' || state.tick < state.startTick) return input

  const geom = getGeometry(state.level)
  const graph = getNavGraph(state.level)
  const skill = B[bot.difficulty]

  if (me.grounded) {
    const node = nodeUnder(graph.nodes, me.support, me.supportIndex, me.x, me.y)
    if (node) arrive(bot, node.id)
    // Landed back where it started: that jump did not work out.
    if (bot.leaving && bot.flying) giveUp(bot, state)
    bot.flying = false
  } else bot.flying = true
  if (bot.nodeId < 0) return input

  noticeStuck(bot, state, me, geom)
  // Hurt since the route was chosen: it may no longer be possible.
  if (bot.route.some((l) => l.needs > Math.max(CONFIG.health.crippled, mobility(me)) || (state.fallDamage && !survives(l, me.health)))) {
    bot.route = []
    bot.replanAt = 0
  }
  if (me.grounded && !bot.leaving && state.tick >= bot.replanAt) plan(bot, state, me, graph)

  const solids = activeSolids(geom, state.doors)
  const enemy = enemyInSights(bot, state, me, solids)
  const stance = keepDistance(bot, state, me, geom, graph, solids, input)
  if (!stance) travel(bot, state, me, geom, graph, input)
  openDoors(bot, state, me, geom, input)
  if (!stabNearby(bot, state, me, solids, skill, input) && enemy && stance !== 'back') attack(bot, state, me, enemy, skill, input)
  // Picking something up does not put it in hand.
  else if (weapon(me) === 'knife' && canShoot(me) && !bot.closeSince) input.swap = !me.swapHeld
  dodge(bot, state, me, skill, input)
  fleeGrenades(bot, state, me, graph, input)
  if (state.hazards) avoidHazards(bot, state, me, geom, graph, input)
  return input
}

function arrive(bot, nodeId) {
  if (nodeId === bot.nodeId) return
  bot.nodeId = nodeId
  const at = bot.route.findIndex((l) => l.to === nodeId)
  bot.leaving = false
  if (at >= 0) bot.route = bot.route.slice(at + 1)
  else {
    bot.route = []
    bot.replanAt = 0
  }
}

function giveUp(bot, state) {
  if (bot.route[0]) {
    bot.avoid = [...bot.avoid, linkKey(bot.route[0])].slice(-6)
    bot.avoidUntil = state.tick + 600
  }
  bot.route = []
  bot.leaving = false
  bot.replanAt = 0
}

function noticeStuck(bot, state, me, geom) {
  const { still } = bot
  const key = bot.route[0] ? linkKey(bot.route[0]) : ''
  if (key !== bot.link.key) bot.link = { key, since: state.tick }
  else if (key && me.grounded && state.tick - bot.link.since > bot.route[0].cost * 3 + 900) giveUp(bot, state)
  if (Math.abs(me.x - still.x) > 6 || Math.abs(me.y - still.y) > 6) {
    bot.still = { x: me.x, y: me.y, since: state.tick }
    return
  }
  const link = bot.route[0]
  // Waiting for a lift is normal, and so is riding one while it pauses. Standing around otherwise is not.
  const { nodes } = getNavGraph(state.level)
  const lift = geom.lifts[[link && nodes[link.to], nodes[bot.nodeId]].find((n) => n?.kind === 'lift')?.index]
  const atLockedDoor = geom.doors.some((door, i) => state.doorLocks[i] > 0 &&
    Math.abs(door.x + door.w / 2 - me.x) < 34 && bodyOverlaps(door, door.x, me.y))
  if (atLockedDoor) bot.still.since = state.tick
  const patience = lift ? liftPeriod(lift) + 300 : STUCK_AFTER
  if (state.tick - still.since < patience) return
  giveUp(bot, state)
  bot.wanderUntil = state.tick + 180
  bot.still = { x: me.x, y: me.y, since: state.tick }
  bot.goal = null
}

// How much further away than an enemy an item may seem before it stops being worth fetching:
// low when badly needed, Infinity when not wanted at all.
function itemReluctance(me, kind) {
  if (!canUse(me, kind)) return Infinity
  if (kind === 'health') return me.health <= B.lowHealth ? (me.health - CONFIG.health.crippled) * 8 : Infinity
  if (kind === 'grenade') return 60
  if (!canShoot(me)) return 0
  if (kind === 'gun') return me.ammo < B.lowAmmo ? me.ammo * 90 : Infinity
  return loadedGuns(me).includes(kind) ? Infinity : 60
}

// How many of `others` are around a place.
const crowdAt = (others, { x, y }) => others.filter((p) => Math.abs(p.x - x) < B.crowd.across && Math.abs(p.y - y) < B.crowd.up).length

function plan(bot, state, me, graph) {
  bot.replanAt = state.tick + B.replanEvery + randomInt(bot, 20)
  if (state.tick > bot.avoidUntil) bot.avoid = []
  const routeTo = (nodeId, x) => findRoute(graph, bot.nodeId, me.x, nodeId, x, bot.avoid, Math.max(CONFIG.health.crippled, mobility(me)), state.fallDamage ? me.health : Infinity)

  // One against one is best: getting out comes before anything else when several are around.
  const others = state.players.filter((p) => p.alive && p.id !== bot.id)
  const around = crowdAt(others, me)
  if (bot.goal?.kind === 'leave' && around && state.tick < bot.leaveUntil && bot.route.length) return
  if (around >= 2 && others.length > 2 && state.tick >= bot.leaveAgain) {
    const floors = graph.nodes.filter((n) => n.kind === 'floor' && n.x1 - n.x0 > 60)
    let quiet = null
    for (let i = 0; i < 6; i++) {
      const node = floors[randomInt(bot, floors.length)]
      const x = (node.x0 + node.x1) / 2
      const route = routeTo(node.id, x)
      const cost = route && route.cost + crowdAt(others, { x, y: node.y }) * B.crowd.cost
      if (route?.links.length && (!quiet || cost < quiet.cost)) quiet = { cost, route, goal: { kind: 'leave', nodeId: node.id, x } }
    }
    bot.leaveAgain = state.tick + B.crowd.again
    bot.leaveUntil = state.tick + B.crowd.leaveFor
    if (quiet) {
      bot.goal = quiet.goal
      bot.route = quiet.route.links
      return
    }
  }

  const wandering = state.tick < bot.wanderUntil
  if (wandering && bot.goal?.kind === 'wander') return

  let best = null
  const consider = (route, goal, bias = 0) => {
    if (route && (!best || route.cost + bias < best.cost)) best = { cost: route.cost + bias, route, goal }
  }

  if (!wandering) {
    for (const pickup of state.pickups) {
      const reluctance = itemReluctance(me, pickup.kind)
      if (reluctance === Infinity) continue
      const node = floorAt(graph, pickup.x, pickup.y)
      if (node) consider(routeTo(node.id, pickup.x), { kind: 'item', item: pickup.kind, nodeId: node.id, x: pickup.x }, reluctance + crowdAt(others, pickup) * B.crowd.itemCost)
    }
    for (const p of others) {
      if (!p.grounded) continue
      const node = nodeUnder(graph.nodes, p.support, p.supportIndex, p.x, p.y)
      // Sticking with the current target avoids dithering between two. Those on their own are the best ones,
      // and with only a knife it is better to look for a gun first.
      const bias = (bot.goal?.targetId === p.id ? -80 : 0) + (crowdAt(others, p) - 1) * B.crowd.cost + (canShoot(me) ? 0 : B.knifeOnly)
      if (node) consider(routeTo(node.id, p.x), { kind: 'hunt', nodeId: node.id, x: p.x, targetId: p.id }, bias)
    }
  }

  if (!best) {
    if (bot.goal?.kind === 'wander' && (bot.route.length || Math.abs(me.x - bot.goal.x) > 12)) return
    const floors = graph.nodes.filter((n) => n.kind === 'floor' && n.x1 - n.x0 > 60)
    const node = floors[randomInt(bot, floors.length)]
    if (!node) return
    const x = node.x0 + 10 + random(bot) * (node.x1 - node.x0 - 20)
    consider(routeTo(node.id, x), { kind: 'wander', nodeId: node.id, x })
  }
  if (!best) return
  bot.goal = best.goal
  bot.route = best.route.links
}

function walkTo(me, x, input, slack = 4) {
  const gap = x - me.x
  if (Math.abs(gap) <= slack) return true
  input.left = gap < 0
  input.right = gap > 0
  return false
}

function atSlopeFoot(geom, me, wanted) {
  return geom.slopes.some((s, i) => i !== wanted && [-12, 0, 12].some((dx) => {
    const y = slopeY(s, me.x + dx)
    return y !== null && y <= me.y && y >= me.y - P.slopeCatch - 2
  }))
}

// Once somebody is in the line of fire there is no need to go nearer, and room to spare gives
// both sides time to dodge. Returns 'hold', 'back' or null when it is free to travel.
function keepDistance(bot, state, me, geom, graph, solids, input) {
  if (bot.leaving || usingLift(bot) || !canShoot(me) || bot.goal?.item || bot.goal?.kind === 'leave') return null
  const here = graph.nodes[bot.nodeId]
  if (here.kind !== 'floor') return null
  let near = null
  for (const p of state.players) {
    if (p.alive && bot.spotted[p.id] !== undefined && (!near || Math.abs(p.x - me.x) < Math.abs(near.x - me.x))) near = p
  }
  const distance = near ? Math.abs(near.x - me.x) : Infinity
  const { preferredDistance, minDistance } = me.shotgunRounds > 0 ? B.shotgun : B
  if (distance > preferredDistance) return null
  // Standing here is deliberate, not being stuck.
  bot.still = { x: me.x, y: me.y, since: state.tick }
  bot.link.since = state.tick
  if (!me.grounded || distance >= minDistance) return 'hold'
  // Face to face in a doorway they fight. Backing away would shut the door between them, again and again.
  if (distance < 80 && geom.doors.some((door) => Math.abs(door.x + door.w / 2 - me.x) < 60 && bodyOverlaps(door, door.x, me.y))) return 'hold'

  const way = near.x > me.x ? -1 : near.x < me.x ? 1 : -me.facing
  const edge = way > 0 ? here.x1 - me.x : me.x - here.x0
  const room = Math.min(edge, lineDistance(solids, me.x, me.x + way * 200, me.y - P.height / 2))
  if (room < 30) {
    bot.backUntil = 0
    return 'hold' // cornered: stand and fight
  }
  if (state.tick >= bot.backAgain) {
    bot.backUntil = state.tick + 30 + randomInt(bot, 20)
    bot.backAgain = bot.backUntil + 40 + randomInt(bot, 30)
  }
  if (state.tick >= bot.backUntil) return 'hold'
  input.left = way < 0
  input.right = way > 0
  input.down = atSlopeFoot(geom, me, -1)
  return 'back'
}

const canBoard = (lift, y, tick) => Math.abs(liftY(lift, tick) - y) <= P.stepUp - 2

// Of the platforms in this lift, the one nearest to somebody's height.
function nearestCar(geom, node, y, tick) {
  const away = (i) => Math.abs(liftY(geom.lifts[i], tick) - y)
  return geom.lifts[node.cars.reduce((best, i) => (away(i) < away(best) ? i : best))]
}

// Where on a lift to wait for the floor this link leads to.
function besideFloor(lift, link) {
  const side = P.width / 2 + 3
  if (link.under) return link.x
  return link.toX < link.x ? lift.x + side : lift.x + lift.w - side
}

function travel(bot, state, me, geom, graph, input) {
  const link = bot.route[0]
  const here = graph.nodes[bot.nodeId]
  const next = link && graph.nodes[link.to]

  if (!me.grounded) {
    if (!link) return
    // Hold down in the air to fall past slopes that are not the destination. A lift in between catches them all the same.
    input.down = next.kind === 'floor' && (link.down || link.type === 'walk' || link.type === 'alight')
    const way = steer(me, link.type === 'portal' ? link.x : link.toX)
    input.left = way < 0
    input.right = way > 0
    return
  }

  // Crawling past the foot of stairs it does not want keeps the bot from walking up them.
  if (here.kind === 'floor') input.down = atSlopeFoot(geom, me, next?.kind === 'slope' ? next.index : -1)

  if (!link) {
    if (!bot.goal || bot.goal.nodeId !== bot.nodeId) return
    if (bot.goal.kind === 'hunt') {
      const target = state.players.find((p) => p.id === bot.goal.targetId)
      if (!target?.alive) {
        bot.replanAt = 0
        return
      }
      // Right up to a closed door between them, which opens it.
      const apart = !lineIsClear(activeSolids(geom, state.doors), me.x, me.y - P.height / 2, target.x, target.y - bodyHeight(target) / 2)
      walkTo(me, target.x, input, apart ? 4 : canShoot(me) ? 40 : 20)
    } else if (walkTo(me, bot.goal.x, input) && bot.goal.kind === 'wander') bot.replanAt = 0
    return
  }

  const lift = me.support === SUPPORT.LIFT ? geom.lifts[me.supportIndex] : next.kind === 'lift' ? nearestCar(geom, next, me.y, state.tick) : null
  const liftNow = lift && liftY(lift, state.tick)

  if (link.type === 'walk') {
    walkTo(me, link.toX, input, 1)
  } else if (link.type === 'portal') {
    // Having just come out of it, step away first: only then does it work again.
    walkTo(me, me.portal === link.portal ? (here.x0 + here.x1) / 2 : link.x, input, 1)
  } else if (link.type === 'board') {
    const near = next.cars.some((i) => canBoard(geom.lifts[i], me.y, state.tick))
    if (bot.leaving || walkTo(me, link.x, input)) {
      if (near) bot.leaving = true
      if (bot.leaving) {
        // Missed it: step back and wait for the next one.
        if (!near && Math.abs(me.x - link.x) < 8) bot.leaving = false
        else walkTo(me, link.toX, input, 2)
      }
    }
  } else if (link.type === 'ride') {
    // Already on the side to get off at, when that comes next.
    const off = bot.route.find((l) => l.type !== 'ride')
    walkTo(me, off?.type === 'alight' ? besideFloor(lift, off) : link.x, input, 2)
  } else if (link.type === 'alight') {
    const offset = liftNow - link.y // positive while the lift is below the floor
    if (link.drop) walkTo(me, link.toX, input, 1)
    else if (link.under) {
      if (offset > -6) input.down = true
      else walkTo(me, link.x, input, 10)
    } else if (offset <= P.stepUp - 2 && offset >= -LEAVE_ABOVE) walkTo(me, link.toX, input, 1)
    else {
      // Wait at the side to get off at: a hurt bot has little time to step across.
      walkTo(me, besideFloor(lift, link), input, 2)
    }
  } else if (bot.leaving || walkTo(me, link.x, input)) {
    // Jump or fall.
    bot.leaving = true
    input.down = here.kind === 'slope' && link.type === 'fall' && link.down
    if (link.type === 'jump') {
      input.jump = !me.jumpHeld
      const way = steer(me, link.toX)
      input.left = way < 0
      input.right = way > 0
    } else {
      input.left = link.dir < 0
      input.right = link.dir > 0
    }
  }
}

// Not at once each time: two bots, one on either side, would open and shut it on the same step for ever.
function openDoors(bot, state, me, geom, input) {
  const way = (input.right ? 1 : 0) - (input.left ? 1 : 0)
  if (!way || me.interactHeld) return
  geom.doors.forEach((door, i) => {
    if (state.doors[i] || state.doorLocks[i] > 0) return
    const ahead = (door.x + door.w / 2 - me.x) * way
    if (ahead > 0 && ahead < 34 && bodyOverlaps(door, door.x, me.y) && random(bot) < 0.3) input.interact = true
  })
}

// The nearest enemy a level shot could hit, once this bot has had time to notice it.
// `prone` says whether the shot has to be fired lying down.
function enemyInSights(bot, state, me, solids) {
  const canHit = (p, distance, prone) => {
    const y = me.y - muzzleHeight(prone)
    return y < p.y - 2 && y > p.y - bodyHeight(p) + 2 && lineDistance(solids, me.x, p.x, y) >= distance
  }
  const spotted = {}
  let best = null
  const range = me.sniperRounds > 0 ? B.sniper.range : B.range
  let bestDistance = range
  for (const p of state.players) {
    if (p.id === bot.id || !p.alive || p.safe) continue
    const distance = Math.abs(p.x - me.x)
    if (distance > range) continue
    // The stance it is already in comes first. Otherwise two bots can go on swapping stances for ever.
    const stances = me.grounded ? [me.prone, !me.prone] : [me.prone]
    const prone = stances.find((stance) => canHit(p, distance, stance))
    if (prone === undefined) continue
    const since = bot.spotted[p.id] ?? state.tick
    spotted[p.id] = since
    if (state.tick - since >= B[bot.difficulty].reaction && distance < bestDistance) {
      best = { x: p.x, prone, distance, since }
      bestDistance = distance
    }
  }
  bot.spotted = spotted
  return best
}

// The shotgun close by, the bazooka only from where its blast does not reach back, and the sniper rifle at
// any distance. Undefined when none will do from here.
function bestGun(me, distance) {
  const loaded = loadedGuns(me)
  if (distance > B.range) return 'sniper'
  if (loaded.includes('shotgun') && distance <= B.shotgun.range) return 'shotgun'
  if (loaded.includes('bazooka') && distance >= B.bazooka.nearest) return 'bazooka'
  return ['sniper', 'machineGun', 'gun', 'shotgun'].find((gun) => loaded.includes(gun))
}

// Stabs whoever is within reach, unless a shotgun is at hand. Returns whether it is busy doing so.
function stabNearby(bot, state, me, solids, skill, input) {
  const middle = (p) => p.y - bodyHeight(p) / 2
  const near = me.shotgunRounds > 0 ? null : state.players.find((p) => p.id !== bot.id && p.alive && !p.safe &&
    Math.abs(p.x - me.x) - reachHalf(p) < CONFIG.knife.reach - 4 && p.y - bodyHeight(p) < me.y && p.y > me.y - bodyHeight(me) &&
    lineIsClear(solids, me.x, middle(me), p.x, middle(p)))
  if (!near) {
    bot.closeSince = 0
    return false
  }
  bot.closeSince ||= state.tick
  if (state.tick - bot.closeSince < skill.reaction) return false
  const way = Math.abs(near.x - me.x) < 8 ? me.facing : near.x > me.x ? 1 : -1
  if (me.facing !== way) {
    if (bot.leaving || !me.grounded || usingLift(bot)) return false
    input.left = way < 0
    input.right = way > 0
    return true
  }
  if (weapon(me) !== 'knife') input.swap = !me.swapHeld
  else if (me.cooldown <= 0 && state.tick >= bot.nextShotAt) {
    input.shoot = true
    bot.nextShotAt = state.tick + CONFIG.knife.cooldown + B.knifePause + randomInt(bot, skill.reaction * 2)
  }
  return true
}

function attack(bot, state, me, enemy, skill, input) {
  if (!canShoot(me)) return
  // Right on top of each other, a shot either way hits; turning round and round would not.
  const way = Math.abs(enemy.x - me.x) < 8 ? me.facing : enemy.x >= me.x ? 1 : -1
  // Shoots only at what is already ahead while in the middle of a move, or hurrying to a health pack.
  const onTheMove = bot.leaving || !me.grounded || usingLift(bot) || bot.goal?.item === 'health' || bot.goal?.kind === 'leave'
  if (me.facing !== way) {
    if (onTheMove) return
    input.left = way < 0
    input.right = way > 0
    return // turned by the next step
  }
  // Pressing the other way this step would turn the gun around.
  if ((way > 0 && input.left) || (way < 0 && input.right)) {
    if (onTheMove) return
    input.left = false
    input.right = false
  }
  const best = bestGun(me, enemy.distance)
  if (!best) return
  if (weapon(me) !== best) {
    input.swap = !me.swapHeld
    return
  }
  if (enemy.prone !== me.prone) {
    if (onTheMove) return
    input.down = enemy.prone
    return
  }
  if (enemy.prone) {
    input.down = true
    input.left = input.right = false
  }
  if (me.cooldown > 0 || state.tick < bot.nextShotAt) return
  const { cooldown, single } = CONFIG[best]
  if (single && me.shootHeld) return
  if (best === 'sniper' && state.tick - enemy.since < B.sniper.aim) return // gives them a chance to move
  const [near, far] = B.grenadeRange
  if (me.grenades > 0 && !onTheMove && !me.throwHeld && enemy.distance > near && enemy.distance < far && random(bot) < 0.3) {
    input.throw = true
    bot.nextShotAt = state.tick + CONFIG.gun.cooldown
    return
  }
  if (best === 'machineGun') {
    // Bursts: a misjudgement ends one.
    input.shoot = true
    if (random(bot) < skill.missChance / 3) bot.nextShotAt = state.tick + 30 + randomInt(bot, 30)
    return
  }
  if (random(bot) < skill.missChance) {
    // Misjudged it: hesitate and lose the moment.
    bot.nextShotAt = state.tick + cooldown + randomInt(bot, 30)
    return
  }
  input.shoot = true
  bot.nextShotAt = state.tick + cooldown + randomInt(bot, skill.reaction)
}

// Getting on or off a lift should not be interrupted to turn round and shoot.
function usingLift(bot) {
  const type = bot.route[0]?.type
  return type === 'board' || type === 'alight' || type === 'ride'
}

function dodge(bot, state, me, skill, input) {
  const judged = {}
  for (const b of state.bullets) {
    if (b.owner === bot.id || b.spent) continue
    const gap = (me.x - b.x) * Math.sign(b.vx)
    if (gap < -reachHalf(me) - 10 || b.y >= me.y || b.y <= me.y - P.height) continue
    const time = gap / Math.abs(b.vx)
    if (time > 45) continue
    // One decision per bullet, acted on when jumping or lying down would avoid it.
    judged[b.id] = bot.judged[b.id] ?? (random(bot) < skill.dodgeChance ? 1 : -1)
    if (judged[b.id] < 0 || time >= 14 || !me.grounded || bot.leaving || usingLift(bot)) continue
    if (me.y - b.y > P.proneHeight && (me.prone || jumpHeight(mobility(me)) < DODGE_JUMP)) input.down = true
    else if (gap >= 0) {
      input.down = false
      input.jump = !me.jumpHeld
    }
  }
  bot.judged = judged
}

// Runs from a grenade lying nearby, unless busy with a jump or a lift. Slower bots notice later,
// and some grenades are not noticed at all.
function fleeGrenades(bot, state, me, graph, input) {
  const noticed = {}
  for (const g of state.grenades) noticed[g.id] = bot.noticed[g.id] ?? (random(bot) < B[bot.difficulty].noticeGrenade ? 1 : -1)
  bot.noticed = noticed
  if (!me.grounded || bot.leaving || usingLift(bot)) return
  const { radius, fuse } = CONFIG.grenade
  const near = state.grenades.find((g) => noticed[g.id] > 0 && fuse - g.fuse > B[bot.difficulty].reaction &&
    Math.abs(g.x - me.x) < radius && Math.abs(g.y - me.y) < 60)
  if (!near) return
  const way = me.x >= near.x ? 1 : -1
  // Where falling hurts, the edge of a floor is a corner too.
  const { x0, x1 } = state.fallDamage ? graph.nodes[bot.nodeId] : { x0: 0, x1: CONFIG.world.width }
  const cornered = way > 0 ? me.x > x1 - 40 : me.x < x0 + 40
  input.down = input.shoot = input.throw = false
  input.right = cornered ? way < 0 : way > 0
  input.left = !input.right
}

// Steps out of a place that is about to be struck, or waits beside it until it is over.
function avoidHazards(bot, state, me, geom, graph, input) {
  const heeded = {}
  const here = graph.nodes[bot.nodeId]
  geom.hazards.forEach((h, i) => {
    if (hazardNow(h, state.tick).phase === 'idle') return
    heeded[i] = bot.heeded[i] ?? (random(bot) < B[bot.difficulty].heedHazard ? 1 : -1)
    if (heeded[i] < 0 || !me.grounded || here.kind !== 'floor' || bot.leaving || usingLift(bot)) return
    if (me.y <= h.y || me.y > h.y + h.h + 1) return
    const [x0, x1] = [h.x - 16, h.x + h.w + 16]
    if (me.x > x0 && me.x < x1) {
      const left = x1 > here.x1 || (x0 >= here.x0 && me.x - x0 < x1 - me.x)
      input.left = left
      input.right = !left
      input.down = input.jump = false
      return
    }
    const way = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    const ahead = way > 0 ? x0 - me.x : me.x - x1
    if (!way || ahead < 0 || ahead > 14) return
    input.left = input.right = false
    // Waiting here is deliberate, not being stuck.
    bot.still = { x: me.x, y: me.y, since: state.tick }
  })
  bot.heeded = heeded
}

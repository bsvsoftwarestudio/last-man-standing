// A bot looks at the state and returns an input object, exactly like a human's keyboard does.
// Its memory is plain data. Difficulty only changes how fast and how well it reacts.
import { CONFIG } from '../config.js'
import { findRoute, getNavGraph, linkKey, nodeUnder, steer } from '../level/navgraph.js'
import { activeSolids, bodyOverlaps, getGeometry, lineDistance } from '../sim/collision.js'
import { emptyInput } from '../sim/input.js'
import { liftY } from '../sim/movers.js'
import { random, randomInt } from '../sim/rng.js'

const P = CONFIG.player
const B = CONFIG.bots
const STUCK_AFTER = 100

export function createBot(id, difficulty, seed) {
  return {
    id,
    difficulty,
    rng: seed | 0,
    nodeId: -1, // last place stood on
    route: [], // links still to travel
    goal: null, // { kind, nodeId, x, targetId }
    replanAt: 0,
    avoid: [], // links that recently failed
    avoidUntil: 0,
    leaving: false, // committed to the first link of the route
    flying: false, // has left the ground since committing
    link: { key: '', since: 0 }, // how long the current link has been tried
    spotted: {}, // enemy id -> tick first seen in the line of fire
    nextShotAt: 0,
    judged: {}, // bullet id -> tick at which to dodge, or -1
    still: { x: 0, y: 0, since: 0 },
    wanderUntil: 0,
  }
}

export function botInput(bot, state) {
  const input = emptyInput()
  const me = state.players.find((p) => p.id === bot.id)
  if (!me?.alive || state.phase !== 'playing' || state.tick < state.startTick) return input

  const geom = getGeometry(state.level)
  const graph = getNavGraph(state.level)
  const skill = B[bot.difficulty]

  if (me.grounded) {
    const node = nodeUnder(graph.nodes, me.support, me.supportIndex, me.x)
    if (node) arrive(bot, node.id)
    // Landed back where it started: that jump did not work out.
    if (bot.leaving && bot.flying) giveUp(bot, state)
    bot.flying = false
  } else bot.flying = true
  if (bot.nodeId < 0) return input

  noticeStuck(bot, state, me)
  if (me.grounded && !bot.leaving && state.tick >= bot.replanAt) plan(bot, state, me, geom, graph)

  const solids = activeSolids(geom, state.doors)
  const enemy = enemyInSights(bot, state, me, solids)
  travel(bot, state, me, geom, graph, input, enemy)
  openDoors(state, me, geom, input)
  if (enemy) attack(bot, state, me, enemy, skill, input)
  dodge(bot, state, me, skill, input)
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

function noticeStuck(bot, state, me) {
  const { still } = bot
  const key = bot.route[0] ? linkKey(bot.route[0]) : ''
  if (key !== bot.link.key) bot.link = { key, since: state.tick }
  else if (key && me.grounded && state.tick - bot.link.since > bot.route[0].cost * 3 + 900) giveUp(bot, state)
  if (Math.abs(me.x - still.x) > 6 || Math.abs(me.y - still.y) > 6) {
    bot.still = { x: me.x, y: me.y, since: state.tick }
    return
  }
  const link = bot.route[0]
  // Waiting for a lift is normal; standing around otherwise is not.
  const patience = link?.type === 'board' ? 900 : STUCK_AFTER
  if (state.tick - still.since < patience) return
  giveUp(bot, state)
  bot.wanderUntil = state.tick + 180
  bot.still = { x: me.x, y: me.y, since: state.tick }
  bot.goal = null
}

function plan(bot, state, me, geom, graph) {
  bot.replanAt = state.tick + B.replanEvery + randomInt(bot, 20)
  if (state.tick > bot.avoidUntil) bot.avoid = []
  const routeTo = (nodeId, x) => findRoute(graph, bot.nodeId, me.x, nodeId, x, bot.avoid)

  const wandering = state.tick < bot.wanderUntil
  if (wandering && bot.goal?.kind === 'wander') return

  let best = null
  const consider = (route, goal, bias = 0) => {
    if (route && (!best || route.cost + bias < best.cost)) best = { cost: route.cost + bias, route, goal }
  }

  if (!wandering) {
    if (me.ammo < CONFIG.gun.startAmmo) {
      // The emptier the gun, the further it is worth going.
      const reluctance = me.ammo * 90
      for (const pickup of state.pickups) {
        const point = geom.ammoPoints[pickup.point]
        const node = graph.nodes.find((n) => n.kind === 'floor' && Math.abs(n.y - point.y) <= 1 && point.x >= n.x0 && point.x <= n.x1)
        if (node) consider(routeTo(node.id, point.x), { kind: 'ammo', nodeId: node.id, x: point.x }, reluctance)
      }
    }
    if (me.ammo > 0) {
      for (const p of state.players) {
        if (p.id === bot.id || !p.alive || !p.grounded) continue
        const node = nodeUnder(graph.nodes, p.support, p.supportIndex, p.x)
        // Sticking with the current target avoids dithering between two.
        const bias = bot.goal?.targetId === p.id ? -80 : 0
        if (node) consider(routeTo(node.id, p.x), { kind: 'hunt', nodeId: node.id, x: p.x, targetId: p.id }, bias)
      }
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

function travel(bot, state, me, geom, graph, input, enemy) {
  const link = bot.route[0]
  const here = graph.nodes[bot.nodeId]
  const next = link && graph.nodes[link.to]

  if (!me.grounded) {
    if (!link) return
    // Hold down in the air to fall past slopes and lifts that are not the destination.
    input.down = next.kind === 'floor' && (link.down || link.type === 'walk' || link.type === 'alight')
    const way = steer(me, link.toX)
    input.left = way < 0
    input.right = way > 0
    return
  }

  // Down keeps the bot on the floor when it walks past the foot of some stairs.
  if (here.kind === 'floor') input.down = !next || next.kind === 'floor'

  if (!link) {
    if (!bot.goal || bot.goal.nodeId !== bot.nodeId) return
    if (bot.goal.kind === 'hunt') {
      const target = state.players.find((p) => p.id === bot.goal.targetId)
      if (!target?.alive) {
        bot.replanAt = 0
        return
      }
      const distance = Math.abs(target.x - me.x)
      if (enemy && distance < B.preferredDistance) return
      walkTo(me, target.x, input, 40)
    } else if (walkTo(me, bot.goal.x, input) && bot.goal.kind === 'wander') bot.replanAt = 0
    return
  }

  const lift = next.kind === 'lift' ? geom.lifts[next.index] : here.kind === 'lift' ? geom.lifts[here.index] : null
  const liftNow = lift && liftY(lift, state.tick)

  if (link.type === 'walk') {
    walkTo(me, link.toX, input, 1)
  } else if (link.type === 'board') {
    const near = Math.abs(liftNow - me.y) <= P.stepUp - 2
    if (bot.leaving || walkTo(me, link.x, input)) {
      if (near) bot.leaving = true
      if (bot.leaving) {
        // Missed it: step back and wait for the next one.
        if (!near && Math.abs(me.x - link.x) < 8) bot.leaving = false
        else walkTo(me, link.toX, input, 2)
      }
    }
  } else if (link.type === 'alight') {
    const offset = liftNow - link.y // positive while the lift is below the floor
    if (link.under) {
      if (offset > -6) input.down = true
      else walkTo(me, link.x, input, 10)
    } else if (offset <= P.stepUp - 2 && offset >= -30) walkTo(me, link.toX, input, 1)
    else {
      const l = geom.lifts[here.index]
      walkTo(me, l.x + l.w / 2, input, 10)
    }
  } else if (bot.leaving || walkTo(me, link.x, input)) {
    // Jump or fall.
    bot.leaving = true
    input.down = here.kind === 'slope' ? link.down : input.down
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

function openDoors(state, me, geom, input) {
  const way = (input.right ? 1 : 0) - (input.left ? 1 : 0)
  if (!way || me.interactHeld) return
  geom.doors.forEach((door, i) => {
    if (state.doors[i]) return
    const ahead = (door.x + door.w / 2 - me.x) * way
    if (ahead > 0 && ahead < 34 && bodyOverlaps(door, door.x, me.y)) input.interact = true
  })
}

// The nearest enemy a level shot could hit, once this bot has had time to notice it.
function enemyInSights(bot, state, me, solids) {
  const muzzle = me.y - CONFIG.gun.bulletHeight
  const spotted = {}
  let best = null
  let bestDistance = B.range
  for (const p of state.players) {
    if (p.id === bot.id || !p.alive) continue
    if (muzzle >= p.y - 2 || muzzle <= p.y - P.height + 2) continue
    const distance = Math.abs(p.x - me.x)
    if (distance > B.range || lineDistance(solids, me.x, p.x, muzzle) < distance) continue
    const since = bot.spotted[p.id] ?? state.tick
    spotted[p.id] = since
    if (state.tick - since >= B[bot.difficulty].reaction && distance < bestDistance) {
      best = p
      bestDistance = distance
    }
  }
  bot.spotted = spotted
  return best
}

function attack(bot, state, me, enemy, skill, input) {
  if (me.ammo <= 0) return
  const way = enemy.x >= me.x ? 1 : -1
  const onTheMove = bot.leaving || !me.grounded || usingLift(bot)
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
  if (me.cooldown > 0 || state.tick < bot.nextShotAt) return
  if (random(bot) < skill.missChance) {
    // Misjudged it: hesitate and lose the moment.
    bot.nextShotAt = state.tick + CONFIG.gun.cooldown + randomInt(bot, 30)
    return
  }
  input.shoot = true
  bot.nextShotAt = state.tick + CONFIG.gun.cooldown + randomInt(bot, skill.reaction)
}

// Getting on or off a lift should not be interrupted to turn round and shoot.
function usingLift(bot) {
  const type = bot.route[0]?.type
  return type === 'board' || type === 'alight'
}

function dodge(bot, state, me, skill, input) {
  const judged = {}
  for (const b of state.bullets) {
    if (b.owner === bot.id) continue
    const gap = (me.x - b.x) * Math.sign(b.vx)
    if (gap < 0 || b.y >= me.y || b.y <= me.y - P.height) continue
    const time = gap / Math.abs(b.vx)
    if (time > 45) continue
    // One decision per bullet, acted on when the jump would clear it.
    judged[b.id] = bot.judged[b.id] ?? (random(bot) < skill.dodgeChance ? 1 : -1)
    if (judged[b.id] > 0 && time < 14 && me.grounded && !bot.leaving && !usingLift(bot)) {
      input.jump = !me.jumpHeld
    }
  }
  bot.judged = judged
}

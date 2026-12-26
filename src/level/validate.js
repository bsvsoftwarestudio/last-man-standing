// The one gatekeeper for levels: built-in, edited, imported or received.
// Nothing else in the game checks a level, and nothing uses one that has not passed.
import { CONFIG } from '../config.js'
import { bodyIsClear, getGeometry } from '../sim/collision.js'
import { floorAt, getNavGraph, reachableFrom } from './navgraph.js'
import { BLOCKS, LEVEL_FIELDS, TEXT_LIMITS, THEMES } from './schema.js'

const { world, level: LIMITS, player } = CONFIG

const isPlainObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const fail = (errors) => ({ ok: false, errors, level: null })

// For text from a file or the network.
export function parseLevel(text) {
  if (typeof text !== 'string') return fail([{ message: 'The level is not text.' }])
  if (text.length > LIMITS.maxBytes) return fail([{ message: `The level file is too large. The limit is ${LIMITS.maxBytes / 1000} KB.` }])
  let data
  try {
    data = JSON.parse(text)
  } catch {
    return fail([{ message: 'The file is not a valid level: it is not JSON.' }])
  }
  return validateLevel(data)
}

// Returns { ok, errors: [{ message, block? }], level }. `block` is an index into the level's blocks.
// `level` is a clean copy holding only known fields.
export function validateLevel(data) {
  const errors = []
  const level = checkShape(data, errors)
  if (errors.length) return fail(errors)
  checkLayout(level, errors)
  if (errors.length) return fail(errors)
  return { ok: true, errors: [], level }
}

function checkShape(data, errors) {
  const error = (message, block) => errors.push(block === undefined ? { message } : { message, block })
  if (!isPlainObject(data)) {
    error('The level must be a JSON object.')
    return null
  }
  if (data.formatVersion !== LIMITS.formatVersion) {
    error(Number.isInteger(data.formatVersion) && data.formatVersion > LIMITS.formatVersion
      ? 'This level was made with a newer version of the game. Update the game to use it.'
      : `The level's formatVersion must be ${LIMITS.formatVersion}.`)
    return null
  }
  for (const key of Object.keys(data)) if (!LEVEL_FIELDS.includes(key)) error(`Unknown level field "${key.slice(0, 40)}".`)
  const level = { formatVersion: data.formatVersion }
  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    const value = data[key]
    if (typeof value !== 'string' || !value.trim() || value.length > max) error(`The level's ${key} must be 1 to ${max} characters of text.`)
    level[key] = value
  }
  if (typeof data.id === 'string' && !/^[a-z0-9-]+$/i.test(data.id)) error('The level\'s id may only contain letters, numbers and hyphens.')

  level.theme = Object.hasOwn(data, 'theme') ? data.theme : THEMES[0]
  if (!THEMES.includes(level.theme)) error(`The level's theme must be ${THEMES.join(', ')}.`)

  if (!Array.isArray(data.blocks)) {
    error('The level has no list of blocks.')
    return null
  }
  if (data.blocks.length > LIMITS.maxBlocks) {
    error(`The level has ${data.blocks.length} blocks. The limit is ${LIMITS.maxBlocks}.`)
    return null
  }
  level.blocks = data.blocks.map((block, i) => checkBlock(block, i, error))
  return level
}

function checkBlock(block, i, error) {
  const label = `Block ${i + 1}`
  if (!isPlainObject(block)) return error(`${label} is not an object.`, i)
  if (typeof block.type !== 'string' || !Object.hasOwn(BLOCKS, block.type)) return error(`${label} has an unknown type.`, i)
  const fields = BLOCKS[block.type]
  const name = `${label} (${block.type})`
  const clean = { type: block.type }
  let valid = true
  const bad = (message) => {
    valid = false
    error(`${name}: ${message}`, i)
  }
  for (const key of Object.keys(block)) {
    if (key !== 'type' && !Object.hasOwn(fields, key)) bad(`unknown property "${key.slice(0, 40)}".`)
  }
  for (const [key, rule] of Object.entries(fields)) {
    const value = Object.hasOwn(block, key) ? block[key] : rule.fallback
    clean[key] = value
    if (rule.kind === 'bool') {
      if (typeof value !== 'boolean') bad(`${key} must be true or false.`)
    } else if (rule.kind === 'enum') {
      if (!rule.values.includes(value)) bad(`${key} must be ${rule.values.join(' or ')}.`)
    } else if (typeof value !== 'number' || !Number.isFinite(value) || value < rule.min || value > rule.max ||
      (rule.kind === 'int' && !Number.isInteger(value))) {
      bad(`${key} must be a ${rule.kind === 'int' ? 'whole ' : ''}number from ${rule.min} to ${rule.max}.`)
    }
  }
  if (!valid) return clean
  const width = block.type === 'door' ? CONFIG.door.width : clean.w ?? 0
  const height = clean.h ?? clean.travel ?? 0
  if (clean.x + width > world.width || clean.y + height > world.height) bad('it sticks out of the arena.')
  if ((block.type === 'stairs' || block.type === 'escalator') && clean.h > clean.w) bad('it is too steep. Make it at least as wide as it is high.')
  if (block.type === 'lift' && clean.cars > 1 && clean.travel / clean.cars < LIMITS.carSpacing) bad(`leave ${LIMITS.carSpacing} px between its platforms.`)
  if (block.type === 'lift' && clean.cars > 1 && clean.direction !== 'up') bad('a lift with several platforms can only go up.')
  if (block.type === 'lift' && clean.y < player.height) bad(`leave ${player.height} px above its highest stop.`)
  return clean
}

function checkLayout(level, errors) {
  const spawns = []
  const ammo = []
  level.blocks.forEach((b, i) => {
    if (b.type === 'spawn') spawns.push({ ...b, i })
    if (b.type === 'ammo') ammo.push({ ...b, i })
  })
  if (spawns.length < LIMITS.minSpawns) errors.push({ message: `The level needs at least ${LIMITS.minSpawns} player spawns. It has ${spawns.length}.` })
  if (!ammo.length) errors.push({ message: 'The level needs at least one ammo point.' })
  if (!level.blocks.some((b) => b.type === 'platform')) errors.push({ message: 'The level needs at least one platform.' })
  const count = (...types) => level.blocks.filter((b) => types.includes(b.type)).length
  if (count('stairs', 'escalator') > LIMITS.maxSlopes) errors.push({ message: `The level has too many stairs and escalators. The limit is ${LIMITS.maxSlopes}.` })
  if (count('hazard') > LIMITS.maxHazards) errors.push({ message: `The level has too many hazards. The limit is ${LIMITS.maxHazards}.` })
  if (count('lift') > LIMITS.maxLifts) errors.push({ message: `The level has too many lifts. The limit is ${LIMITS.maxLifts}.` })
  level.blocks.forEach((b, i) => {
    if (b.type !== 'portal') return
    const others = level.blocks.filter((o) => o !== b && o.type === 'portal' && o.pair === b.pair).length
    if (others !== 1) errors.push({ message: `The portal at x ${b.x}, y ${b.y} needs exactly one other with pair ${b.pair}. It has ${others}.`, block: i })
  })
  if (errors.length) return

  const graph = getNavGraph(level)
  for (const p of graph.problems) errors.push({ message: p.message, block: level.blocks.indexOf(p.block) })

  const closedDoors = getGeometry(level).doors
  const place = (item, what) => {
    const node = floorAt(graph, item.x, item.y)
    if (!node) errors.push({ message: `The ${what} at x ${item.x}, y ${item.y} must be on top of a platform or box, with room to stand.`, block: item.i })
    else if (!bodyIsClear(closedDoors, item.x, item.y)) errors.push({ message: `The ${what} at x ${item.x}, y ${item.y} is inside a door.`, block: item.i })
    return node
  }
  level.blocks.forEach((b, i) => {
    if (b.type !== 'hazard') return
    const floor = floorAt(graph, b.x + b.w / 2, b.y + b.h)
    const geom = getGeometry(level)
    const inTheWay = [...geom.solids, ...geom.doors].some((s) => s.x < b.x + b.w && s.x + s.w > b.x && s.y < b.y + b.h && s.y + s.h > b.y)
    if (!floor || inTheWay) errors.push({ message: `The hazard at x ${b.x}, y ${b.y} must reach down to a floor, with nothing solid in between.`, block: i })
  })
  const spawnNodes = spawns.map((s) => place(s, 'player spawn'))
  const ammoNodes = ammo.map((a) => place(a, 'ammo point'))
  if (errors.length) return

  const start = spawnNodes[0].id
  const reached = reachableFrom(graph, start)
  const canReturn = reachableFrom(graph, start, true)
  const at = (n) => `at x ${Math.round(n.x0)} to ${Math.round(n.x1)}, y ${n.y}`

  spawnNodes.forEach((n, k) => {
    if (!reached.has(n.id) || !canReturn.has(n.id)) errors.push({ message: `The player spawn at x ${spawns[k].x}, y ${spawns[k].y} is cut off from the others.`, block: spawns[k].i })
  })
  ammoNodes.forEach((n, k) => {
    if (!reached.has(n.id)) errors.push({ message: `The ammo point at x ${ammo[k].x}, y ${ammo[k].y} cannot be reached.`, block: ammo[k].i })
  })
  for (const n of graph.nodes) {
    const block = level.blocks.indexOf(n.kind === 'floor' ? getGeometry(level).solids[n.index] : null)
    const where = block >= 0 ? { block } : {}
    if (n.block === 'platform' && !reached.has(n.id)) {
      errors.push({ message: `The floor ${at(n)} cannot be reached. Add stairs, a lift or a platform within reach.`, ...where })
    } else if (reached.has(n.id) && !canReturn.has(n.id)) {
      errors.push({ message: `Players can get stuck ${at(n)}. Add a way out.`, ...where })
    }
  }
}

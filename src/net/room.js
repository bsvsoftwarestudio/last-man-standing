// A room: who is in it, and starting rounds together. Works over any Link (see transport.js).
import { CONFIG, PLAYER_COLORS } from '../config.js'
import { parseLevel } from '../level/validate.js'
import { BOT_LEVELS } from '../score/points.js'
import { cleanMinutes } from '../sim/respawn.js'
import { createClientTransport } from './clientTransport.js'
import { createHostTransport } from './hostTransport.js'

const BOT_NAMES = ['Rusty', 'Pixel', 'Bolt', 'Nova', 'Ziggy', 'Moss', 'Ember', 'Dash', 'Quill']
const HOST_ID = 'p1'
const COUNTDOWN = 180
const MAX_TEXT = 2000 // from a player to the host
const NAME_LENGTH = 12
const { maxPlayers, minPlayers } = CONFIG.match

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)

function parse(text, limit) {
  if (typeof text !== 'string' || text.length > limit) return null
  try {
    const message = JSON.parse(text)
    return isObject(message) ? message : null
  } catch {
    return null
  }
}

const cleanName = (name) => (typeof name === 'string' ? [...name.replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, NAME_LENGTH).join('').trim() : '')

// What the room's creator can turn on for everybody.
const cleanRules = (rules) => ({
  fallDamage: rules?.fallDamage === true, hazards: rules?.hazards === true, respawn: rules?.respawn === true, minutes: cleanMinutes(rules?.minutes),
})

// Everybody's name is different, and nobody is called "You": that is the setting's starting value.
function uniqueName(wanted, members, number) {
  const taken = members.map((m) => m.name.toLowerCase())
  const name = cleanName(wanted)
  const base = !name || name.toLowerCase() === 'you' ? `Player ${number}` : name
  let result = base
  for (let n = 2; taken.includes(result.toLowerCase()); n++) result = `${base.slice(0, NAME_LENGTH - 3)} ${n}`
  return result
}

export function addBots(players, count, difficulty) {
  const colors = PLAYER_COLORS.map((_, i) => i).filter((c) => !players.some((p) => p.color === c))
  return [...players, ...BOT_NAMES.slice(0, Math.min(count, maxPlayers - players.length))
    .map((name, i) => ({ id: `bot${i + 1}`, name, color: colors[i], bot: difficulty }))]
}

// Players carry the number of their colour; the game wants the colour itself.
export const withColors = (players) => players.map((p) => ({ ...p, color: PLAYER_COLORS[p.color] }))

// The room creator's side.
// onChange(members): somebody came or went.
export function createHostRoom({ version, name, level, rules, onChange }) {
  const members = [{ id: HOST_ID, name: uniqueName(name, [], 1), color: 0 }]
  const links = new Map()
  let current = cleanRules(rules)
  let levelText = JSON.stringify(level)
  let nextNumber = 2
  let round = 0
  let transport = null

  const tell = (link, message) => link.send(JSON.stringify(message))
  function changed() {
    for (const link of links.values()) tell(link, { t: 'room', members, rules: current })
    onChange([...members])
  }

  function join(link, hello) {
    const refuse = (reason) => {
      tell(link, { t: 'no', reason, version })
      return null
    }
    if (hello.version !== version) return refuse('version')
    if (members.length >= maxPlayers) return refuse('full')
    const number = nextNumber++
    const id = `p${number}`
    members.push({
      id,
      name: uniqueName(hello.name, members, number),
      color: PLAYER_COLORS.findIndex((_, c) => !members.some((m) => m.color === c)),
    })
    links.set(id, link)
    tell(link, { t: 'welcome', id, level: levelText })
    changed()
    return id
  }

  return {
    playerId: HOST_ID,
    members: () => [...members],
    // A new connection. It becomes a member once it has said hello properly.
    connect(link) {
      let id = null
      let refused = false
      link.onText = (text) => {
        const message = parse(text, MAX_TEXT)
        if (id || refused || message?.t !== 'hello') return
        id = join(link, message)
        refused = !id
      }
      link.onFast = (bytes) => { if (id) transport?.receive(id, bytes) }
      link.onClose = () => {
        if (!id) return
        links.delete(id)
        members.splice(members.findIndex((m) => m.id === id), 1)
        transport?.drop(id)
        id = null
        refused = true
        changed()
      }
    },
    // Another arena, from the next round on.
    setLevel(next) {
      if (next === level) return
      level = next
      levelText = JSON.stringify(level)
      for (const link of links.values()) tell(link, { t: 'level', level: levelText })
    },
    // { fallDamage, hazards, respawn, minutes }, from the next round on.
    setRules(next) {
      current = cleanRules(next)
      changed()
    },
    // Starts a round for everybody here. Returns what this browser needs to play it, or null if there are too few.
    start({ bots, difficulty, seed }) {
      const players = addBots(members, bots, difficulty)
      if (players.length < minPlayers) return null
      transport?.close()
      round = (round + 1) % 256
      transport = createHostTransport({ playerId: HOST_ID, links, round, level, players: withColors(players), seed, countdown: COUNTDOWN, ...current })
      const list = players.map(({ id, name, color }) => ({ id, name, color }))
      for (const link of links.values()) tell(link, { t: 'start', round, countdown: COUNTDOWN, players: list, rules: current, difficulty })
      return { transport, players: withColors(players) }
    },
    close() {
      transport?.close()
      for (const link of links.values()) link.close()
      links.clear()
    },
  }
}

function cleanPlayers(list) {
  if (!Array.isArray(list) || !list.length || list.length > maxPlayers) return null
  const players = list.map((p) => (isObject(p) && typeof p.id === 'string' && /^(p\d{1,6}|bot\d)$/.test(p.id) && PLAYER_COLORS[p.color]
    ? { id: p.id, name: cleanName(p.name) || 'Player', color: p.color } : null))
  return players.every(Boolean) && new Set(players.map((p) => p.id)).size === players.length ? players : null
}

// Everybody else's side.
// onRoom(members, playerId, rules), onStart({ transport, players }) once the round can be drawn,
// onLevel(level): the arena of the next round.
// checkLevel(text, done): calls done with what parseLevel says of the text, now or later.
// onEnd(reason): 'version' | 'full' | 'level' | 'gone', with the room's version.
export function joinHostRoom(link, { version, name, onRoom, onStart, onEnd, onLevel = () => {}, checkLevel = (text, done) => done(parseLevel(text)) }) {
  let playerId = null
  let level = null
  let transport = null
  let waiting = null // a round whose first snapshot has not come yet
  let ended = false
  let held = null // messages that came while the level was being checked

  function end(reason, theirs) {
    if (ended) return
    ended = true
    transport?.close()
    link.close()
    onEnd(reason, typeof theirs === 'string' ? theirs.slice(0, 20) : '')
  }

  // Whatever comes while it is being checked waits.
  function changeLevel(text) {
    held = []
    checkLevel(text, (result) => {
      if (ended) return
      if (!result.ok) return end('level')
      level = result.level
      onLevel(level)
      const later = held
      held = null
      later.forEach(take)
    })
  }

  const handlers = {
    no: ({ reason, version: theirs }) => end(reason === 'version' || reason === 'full' ? reason : 'gone', theirs),
    welcome(message) {
      if (playerId || typeof message.id !== 'string') return
      playerId = message.id
      changeLevel(message.level)
    },
    level(message) {
      if (playerId) changeLevel(message.level)
    },
    room({ members, rules }) {
      const clean = cleanPlayers(members)
      if (playerId && clean) onRoom(clean, playerId, cleanRules(rules))
    },
    start({ round, countdown, players, rules, difficulty }) {
      const list = cleanPlayers(players)
      if (!level || !list?.some((p) => p.id === playerId) || list.length < minPlayers) return
      if (!Number.isInteger(round) || !Number.isInteger(countdown) || countdown < 0 || countdown > 600) return
      transport?.close()
      // Only for the points: it does not change the round here.
      const strength = BOT_LEVELS.includes(difficulty) ? difficulty : BOT_LEVELS[0]
      const colored = withColors(list).map((p) => (p.id.startsWith('bot') ? { ...p, bot: strength } : p))
      transport = createClientTransport({ playerId, players: colored, level, round, countdown, link, ...cleanRules(rules) })
      waiting = { transport, players: colored }
    },
    events: (message) => transport?.receiveEvents(message),
  }

  function take(text) {
    if (ended) return
    if (held) {
      held.push(text)
      return
    }
    const message = parse(text, CONFIG.level.maxBytes * 3)
    if (message && Object.hasOwn(handlers, message.t)) handlers[message.t](message)
  }
  link.onText = take
  link.onFast = (bytes) => {
    transport?.receive(bytes)
    if (!waiting || !transport.started) return
    const ready = waiting
    waiting = null
    onStart(ready)
  }
  link.onClose = () => end('gone')
  link.send(JSON.stringify({ t: 'hello', version, name }))

  return {
    // How steady the connection has been in this round, or was in the last one.
    connection: () => transport?.connection ?? null,
    leave() {
      ended = true
      transport?.close()
      link.close()
    },
  }
}

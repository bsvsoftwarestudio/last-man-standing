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
const { maxPlayers, minPlayers, mostInRound } = CONFIG.match

// In a round with respawning people can join at any time, so one is enough to begin.
export const fewestFor = (rules) => (rules.respawn ? 1 : minPlayers)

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

export const cleanName = (name) => (typeof name === 'string' ? [...name.replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, NAME_LENGTH).join('').trim() : '')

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

// The handle somebody is signed in with, whatever its capitals, or null.
const cleanHandle = (handle) => (typeof handle === 'string' && /^\w{3,12}$/.test(handle) ? handle.toLowerCase() : null)

// The room creator's side. handle: what they are signed in with, or null.
// onChange(members, playing): somebody came or went, or a round began or ended.
export function createHostRoom({ version, name, handle, level, rules, onChange }) {
  const members = [{ id: HOST_ID, name: uniqueName(name, [], 1), color: 0 }]
  const links = new Map()
  const handles = new Map([[HOST_ID, cleanHandle(handle)]]) // nobody plays against themselves on another device
  let current = cleanRules(rules)
  let levelText = JSON.stringify(level)
  let nextNumber = 2
  let round = 0
  let transport = null
  let running = null // the round being played: { rules, difficulty }

  const tell = (link, message) => link.send(JSON.stringify(message))
  function changed() {
    for (const link of links.values()) tell(link, { t: 'room', members, rules: current, playing: !!running })
    onChange([...members], !!running)
  }

  function join(link, hello) {
    const refuse = (reason) => {
      tell(link, { t: 'no', reason, version })
      return null
    }
    if (hello.version !== version) return refuse('version')
    const theirs = cleanHandle(hello.handle)
    if (theirs && [...handles.values()].includes(theirs)) return refuse('twice')
    if (members.length >= maxPlayers) return refuse('full')
    const number = nextNumber++
    const id = `p${number}`
    members.push({
      id,
      name: uniqueName(hello.name, members, number),
      color: PLAYER_COLORS.findIndex((_, c) => !members.some((m) => m.color === c)),
    })
    links.set(id, link)
    handles.set(id, theirs)
    tell(link, { t: 'welcome', id, level: levelText })
    changed()
    return id
  }

  // Lets a member into the round being played, if it is one that can be joined.
  function enter(id) {
    const { name, color } = members.find((m) => m.id === id)
    const added = running && transport.enter({ id, name, color: PLAYER_COLORS[color] }, links.get(id))
    if (!added) return
    const { players } = transport.state
    const numbered = (p) => ({ id: p.id, name: p.name, color: PLAYER_COLORS.indexOf(p.color) })
    for (const [other, link] of links) if (other !== id) tell(link, { t: 'enter', round, player: numbered(added) })
    tell(links.get(id), {
      t: 'start', round, countdown: COUNTDOWN, players: players.map(numbered), ...running,
      soFar: { players: players.map(({ kills, deaths, streak, credit, left }) => ({ kills, deaths, streak, credit, left })), backAt: added.respawnAt },
    })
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
        // They have the arena and can play.
        if (id && message?.t === 'ready') enter(id)
        if (id || refused || message?.t !== 'hello') return
        id = join(link, message)
        refused = !id
      }
      link.onFast = (bytes) => { if (id) transport?.receive(id, bytes) }
      link.onClose = () => {
        if (!id) return
        links.delete(id)
        handles.delete(id)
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
      if (players.length < fewestFor(current)) return null
      transport?.close()
      round = (round + 1) % 256
      running = { rules: current, difficulty }
      const over = () => {
        running = null
        changed()
      }
      transport = createHostTransport({ playerId: HOST_ID, links, round, level, players: withColors(players), seed, countdown: COUNTDOWN, ...current, open: current.respawn, onOver: over })
      const list = players.map(({ id, name, color }) => ({ id, name, color }))
      for (const link of links.values()) tell(link, { t: 'start', round, countdown: COUNTDOWN, players: list, ...running })
      changed()
      return { transport, players: withColors(players) }
    },
    close() {
      transport?.close()
      for (const link of links.values()) link.close()
      links.clear()
    },
  }
}

function cleanPlayers(list, most = maxPlayers) {
  if (!Array.isArray(list) || !list.length || list.length > most) return null
  const players = list.map((p) => (isObject(p) && typeof p.id === 'string' && /^(p\d{1,6}|bot\d)$/.test(p.id) && PLAYER_COLORS[p.color]
    ? { id: p.id, name: cleanName(p.name) || 'Player', color: p.color } : null))
  return players.every(Boolean) && new Set(players.map((p) => p.id)).size === players.length ? players : null
}

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v)

// How a round has gone so far, for somebody who joins it, or null if it makes no sense.
function cleanSoFar(soFar, count) {
  if (!isObject(soFar) || !Number.isInteger(soFar.backAt) || !Array.isArray(soFar.players) || soFar.players.length !== count) return null
  if (!soFar.players.every((p) => isObject(p) && [p.kills, p.deaths, p.streak, p.credit].every(isNumber))) return null
  return { backAt: soFar.backAt, players: soFar.players.map(({ kills, deaths, streak, credit, left }) => ({ kills, deaths, streak, credit, left: left === true })) }
}

// Everybody else's side.
// onRoom(members, playerId, rules, playing), onStart({ transport, players }) once the round can be drawn,
// onLevel(level): the arena of the next round. May return a promise: until then they are not let into a round that is going on.
// checkLevel(text, done): calls done with what parseLevel says of the text, now or later.
// onEnd(reason): 'version' | 'full' | 'twice' | 'level' | 'gone', with the room's version.
export function joinHostRoom(link, { version, name, handle = null, onRoom, onStart, onEnd, onLevel = () => {}, checkLevel = (text, done) => done(parseLevel(text)) }) {
  let playerId = null
  let level = null
  let transport = null
  let waiting = null // a round whose first snapshot has not come yet
  let playing = null // the number of the last round begun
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
      const ready = () => { if (!ended) link.send(JSON.stringify({ t: 'ready' })) }
      const preparing = onLevel(level)
      if (preparing?.then) preparing.then(ready)
      else ready()
      const later = held
      held = null
      later.forEach(take)
    })
  }

  const handlers = {
    no: ({ reason, version: theirs }) => end(['version', 'full', 'twice'].includes(reason) ? reason : 'gone', theirs),
    welcome(message) {
      if (playerId || typeof message.id !== 'string') return
      playerId = message.id
      changeLevel(message.level)
    },
    level(message) {
      if (playerId) changeLevel(message.level)
    },
    room({ members, rules, playing }) {
      const clean = cleanPlayers(members)
      if (playerId && clean) onRoom(clean, playerId, cleanRules(rules), playing === true)
    },
    start({ round, countdown, players, rules, difficulty, soFar: sent }) {
      const list = cleanPlayers(players, mostInRound)
      if (!level || !list?.some((p) => p.id === playerId) || list.length < minPlayers) return
      const soFar = sent === undefined ? null : cleanSoFar(sent, list.length)
      if (sent !== undefined && !soFar) return
      if (!Number.isInteger(round) || !Number.isInteger(countdown) || countdown < 0 || countdown > 600) return
      transport?.close()
      // Only for the points: it does not change the round here.
      const strength = BOT_LEVELS.includes(difficulty) ? difficulty : BOT_LEVELS[0]
      const colored = withColors(list).map((p) => (p.id.startsWith('bot') ? { ...p, bot: strength } : p))
      transport = createClientTransport({ playerId, players: colored, level, round, countdown, link, soFar, ...cleanRules(rules) })
      waiting = { transport, players: colored }
      playing = round
    },
    enter({ round, player }) {
      const list = cleanPlayers([player])
      if (!transport || round !== playing || !list) return
      const [added] = withColors(list)
      transport.enter(added)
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
  link.send(JSON.stringify({ t: 'hello', version, name, handle }))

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

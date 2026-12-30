// Creating, joining and leaving rooms: the link between the interface and src/net/room.js.
import { BUILT_IN, findBuiltIn } from '../level/levels/index.js'
import { checkLevel, loadBuiltIn } from '../game/levels.js'
import { cleanRooms } from '../net/lobby.js'
import { createHostRoom, joinHostRoom } from '../net/room.js'
import { keepScreenOn } from '../online/awake.js'
import { isCode, joinRoom as connect, openRoom, tidyCode } from '../online/peer.js'
import { updateBeforeRound } from '../pwa/update.js'
import { backToMenu, changeSettings, showRoom, playRound, prepareGame, readyToPlay, showLoading } from './actions.js'
import { myHandle, playerName } from './ranking.js'
import { getStore, setStore } from './store.js'

const ENTER_WAIT = 25_000 // ms: a slow phone needs a while to check and draw the arena
const QUICK_WAIT = 12_000 // ms for a room to let somebody in who only wants to play, before looking further
const QUICK_TRIES = 2
const QUICK_BOTS = 5

/* global __VERSION__ */

const PROBLEMS = {
  service: 'Other players cannot be reached. Check your connection and try again, or choose "Play offline" below.',
  missing: 'There is no room with that code. Check the code, and that the room is still open.',
  silent: 'The room exists, but the device that opened it is not answering. The game must be open on its screen: ask them to go back to it, then try again.',
  blocked: 'The room was found, but there is no route between the two networks.',
  settings: 'This version of the game was built with wrong relay settings, so nobody can connect. See "The relay" in the README.',
  unsupported: 'This browser cannot connect to other players. Try a current version of Chrome, Edge, Firefox or Safari.',
  full: 'That room is full.',
  twice: 'You are already in this room on another device. Leave it there first. If you have only just left, wait a few seconds and try again.',
  level: 'The room\'s arena could not be used by this version of the game.',
  gone: 'The room has closed, or the connection to it was lost.',
}

let current = null // { room, close, cancel }

function begin(connecting) {
  readyToPlay()
  const stopLock = keepScreenOn()
  const attempt = { over: false, room: null, cancel: new AbortController(), onEnd: null }
  attempt.end = () => {
    attempt.over = true
    attempt.onEnd?.()
    attempt.cancel.abort()
    attempt.room?.leave?.()
    attempt.room?.close?.()
    attempt.service?.close()
    attempt.listing?.close()
    stopLock()
    if (current === attempt) current = null
  }
  current?.end()
  current = attempt
  setStore({ screen: 'connecting', connecting, error: null, room: null })
  prepareGame() // the arena follows, so that everybody is ready when the round starts
  return attempt
}

const explain = ({ reason, details }) => `${PROBLEMS[reason] ?? PROBLEMS.service}${details ? ` (Details: ${details})` : ''}`

function fail(attempt, message) {
  if (attempt.over) return
  attempt.end()
  backToMenu()
  setStore({ error: message })
}

// Puts the room in the list of open rooms, brings what it says there up to date, or takes it out.
async function announce(attempt) {
  const wanted = () => !attempt.over && attempt.service && getStore().settings.publicRoom
  const listed = (yes) => { if (!attempt.over && getStore().room) setStore({ room: { ...getStore().room, listed: yes } }) }
  if (!wanted() && !attempt.listing) return
  try {
    const { createListing } = await import('../online/lobby.js')
    if (attempt.over) return
    attempt.listing ??= createListing(listed)
  } catch {
    return listed(false)
  }
  const { members, playing } = getStore().room
  const { arena, respawn, minutes } = getStore().settings
  attempt.listing.show(wanted() ? {
    code: attempt.service.code, host: members[0].name, arena: findBuiltIn(arena).id, players: members.length, respawn, minutes, playing, version: __VERSION__,
  } : null)
}

// Those that others have opened. Throws an error with a message for the player.
export async function findRooms() {
  try {
    const { getRooms } = await import('../online/lobby.js')
    return cleanRooms(await getRooms(), { now: Date.now(), version: __VERSION__ })
  } catch (error) {
    throw new Error(error.reason === 'busy' ? 'The list of rooms has been used too much today. You can still join with a code.'
      : 'The list of rooms cannot be reached. Check your connection, or join with a code.', { cause: error })
  }
}

export const changeVisibility = () => { if (current) announce(current) }

// The arena of the next room that "Play now" opens. Made ready ahead of time, so that it can start at once.
let next = null
export function prepareQuick() {
  next = BUILT_IN[Math.floor(Math.random() * BUILT_IN.length)].id
  loadBuiltIn(next)
}

// Straight into a game: a public one that is being played and can be joined, or else one of our own that others can join.
export async function playNow() {
  if (updateBeforeRound('now')) return
  const looking = begin('Looking for a game…')
  const rooms = await findRooms().catch(() => [])
  if (looking.over) return
  for (const { code } of rooms.filter((r) => !r.problem && r.playing && r.respawn).slice(0, QUICK_TRIES)) {
    if (await enterRoom(code, true) !== false) return // in, or called off
  }
  if (!next) prepareQuick()
  changeSettings({ arena: next, respawn: true, publicRoom: true, onlineBots: getStore().settings.onlineBots || QUICK_BOTS })
  await openOwn(true)
  prepareQuick()
}

export async function createRoom() {
  if (!updateBeforeRound('create')) await openOwn(false)
}

// quick: starts the first round at once.
async function openOwn(quick) {
  const attempt = begin(quick ? 'Starting a game…' : 'Opening a room…')
  try {
    const level = await loadBuiltIn(getStore().settings.arena)
    if (attempt.over) return
    prepareGame(level)
    const room = createHostRoom({
      version: __VERSION__,
      name: playerName(),
      handle: myHandle(),
      level,
      rules: getStore().settings,
      onChange(members, playing) {
        if (attempt.over || !getStore().room) return
        setStore({ room: { ...getStore().room, members, playing } })
        announce(attempt)
      },
    })
    const service = await openRoom((link) => { if (!attempt.over) room.connect(link) })
    if (attempt.over) return service.close()
    Object.assign(attempt, { room, service })
    setStore({ ...(!quick && { screen: 'room' }), room: { code: service.code, host: true, playerId: room.playerId, members: room.members(), playing: false, listed: null } })
    announce(attempt)
    if (quick) await startOnline()
  } catch (error) {
    fail(attempt, explain(error))
  }
}

// The arena chosen by whoever opened the room, for the next round.
export async function changeArena() {
  const attempt = current
  if (!attempt?.room?.setLevel) return
  const { arena } = getStore().settings
  const level = await loadBuiltIn(arena)
  if (attempt.over || getStore().settings.arena !== arena) return // something else has been chosen since
  attempt.room.setLevel(level)
  prepareGame(level)
  announce(attempt)
}

export const changeRules = () => current?.room?.setRules?.(getStore().settings)

export async function joinRoom(typed) {
  const code = tidyCode(typed)
  if (!isCode(code)) return setStore({ error: 'A room code has 5 letters and numbers.' })
  if (!updateBeforeRound(`join:${code}`)) await enterRoom(code, false)
}

// Resolves to true once in the room, or to null when the player calls it off. When it does not work out it says why
// on the front page, or if quick, it only resolves to false.
async function enterRoom(code, quick) {
  const attempt = begin(quick ? 'Joining a game…' : `Joining room ${code}…`)
  let inside = false
  let settle = null
  const result = new Promise((resolve) => { settle = resolve })
  attempt.onEnd = () => settle(null)
  const giveUp = (message) => {
    if (attempt.over) return
    if (!quick || inside) return fail(attempt, message)
    settle(false)
    attempt.end()
  }
  if (quick) setTimeout(() => { if (!inside) giveUp() }, QUICK_WAIT)
  connectTo(attempt, code, giveUp, () => {
    inside = true
    settle(true)
  })
  return result
}

async function connectTo(attempt, code, giveUp, onInside) {
  try {
    const link = await connect(code, attempt.cancel.signal)
    if (attempt.over) return link.close()
    attempt.link = link
    attempt.room = joinHostRoom(link, {
      version: __VERSION__,
      name: playerName(),
      handle: myHandle(),
      checkLevel: (text, done) => checkLevel(text).then(done),
      onRoom(members, playerId, rules, playing) {
        if (attempt.over) return
        onInside()
        setStore({ room: { code, host: false, playerId, members, playing, arena: attempt.arena, rules } })
        if (getStore().screen !== 'connecting') return
        // Straight into a game that can be joined. The room is for waiting, or for when they are not let in after all.
        clearTimeout(attempt.entering)
        const show = () => { if (!attempt.over && getStore().screen === 'connecting') setStore({ screen: 'room' }) }
        if (!playing || !rules.respawn) return show()
        setStore({ connecting: 'Joining the game…' })
        attempt.entering = setTimeout(show, ENTER_WAIT)
      },
      onLevel(level) {
        attempt.arena = level.name
        if (getStore().room) setStore({ room: { ...getStore().room, arena: level.name } })
        return prepareGame(level)
      },
      onStart: ({ transport, players }) => { if (!attempt.over) playRound({ transport, players }) },
      onEnd: (reason, theirs) => giveUp(reason === 'version' ? differentVersion(theirs) : PROBLEMS[reason]),
    })
  } catch (error) {
    giveUp(explain(error))
  }
}

function differentVersion(theirs) {
  const number = (v) => v.split('.').reduce((n, part) => n * 1000 + (Number(part) || 0), 0)
  return number(theirs) > number(__VERSION__)
    ? `The room uses a newer version of the game (${theirs}). Reload this page to update, then join again.`
    : `The room uses an older version of the game (${theirs}). Ask whoever opened it to reload the page and open a new room.`
}

export async function startOnline() {
  const attempt = current
  if (!attempt?.room?.start || getStore().screen === 'loading') return
  readyToPlay()
  await showLoading()
  await changeArena()
  await prepareGame()
  if (attempt.over) return
  const { onlineBots: bots, difficulty } = getStore().settings
  const round = attempt.room.start({ bots, difficulty, seed: Math.floor(Math.random() * 2 ** 31) })
  if (round) playRound(round)
  else showRoom() // somebody left just now
}

export function leaveRoom() {
  current?.end()
  backToMenu()
}

// For those who joined: { ms, relay, protocol, uneven, late }, or null when it is not known.
// The last two only once a round has been played.
export async function connectionQuality() {
  const attempt = current
  const quality = await attempt?.link?.quality?.()
  return quality ? { ...quality, ...attempt.room?.connection?.() } : null
}

export const inviteLink = (code) => `${window.location.origin}/?room=${code}`

// The code in an invitation's address, once.
export function invitedTo() {
  const code = tidyCode(new URLSearchParams(window.location.search).get('room') ?? '')
  if (window.location.search) window.history.replaceState(null, '', window.location.pathname)
  return isCode(code) ? code : ''
}

// Say goodbye when the page closes, so others need not wait to find out.
window.addEventListener('pagehide', () => current?.end())

// The global ranking, for the interface: counting rounds, sending them, and the handle of whoever plays here.
import { randomCode } from '../online/codes.js'
import { FIREBASE } from '../online/firebaseSettings.js'
import { createOutbox } from '../score/outbox.js'
import { asRounds, roundPoints } from '../score/points.js'
import { getStore, setStore } from './store.js'

const KEYS = { box: 'lms-rounds', who: 'lms-handle', board: 'lms-board-' }
const CODE_LENGTH = 8
export const KEPT_FOR = 10 // minutes
const FRESH = KEPT_FOR * 60_000 // ms that a list is kept, to stay within the free plan
const AGAIN = 45_000 // ms until another try when the ranking will not take more just now

const PROBLEMS = {
  taken: 'That name is taken. Try another one.',
  wrong: 'That name and code do not belong together.',
  busy: 'The ranking is busy. Your rounds are safe on this device: try again later.',
  offline: 'The ranking cannot be reached. Your rounds are safe on this device until it can.',
  refused: 'The ranking did not accept this. Try again in a few minutes.',
  fixed: 'Names cannot be changed at the moment.',
  closed: 'The global ranking is not open yet. Your rounds are counted on this device until it is.',
}
export const explain = (error) => PROBLEMS[error.reason] ?? PROBLEMS.offline

export const isOpen = !!FIREBASE || !!import.meta.env.VITE_RANKING_EMULATOR
export const isHandle = (text) => /^[A-Za-z0-9_]{3,12}$/.test(text)
export const showCode = (code) => `${code.slice(0, 4)}-${code.slice(4)}`
const tidyCode = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '')

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be blocked. Then nothing outlives this page.
  }
}

const box = createOutbox({ load: () => read(KEYS.box), save: (v) => write(KEYS.box, v), now: Date.now, newId: () => randomCode(16) })
let who = read(KEYS.who) // { handle, code, next? }. next: a new handle that was asked for, until the answer is known
if (!isHandle(who?.handle ?? '') || typeof who.code !== 'string') who = null
let trying = null // a handle being taken, until the answer is known
let changing = false // a change of name is on its way
let service = null
let timer = 0

const say = (changes) => setStore({ ranking: { ...getStore().ranking, ...changes } })
say({ handle: who?.handle ?? null, waiting: box.waiting })

export const myCode = () => who?.code ?? ''
export const myHandle = () => who?.handle ?? null
// What others see in a round.
export const playerName = () => who?.handle ?? getStore().settings.name

// Nobody plays without a name, so that everybody is in the ranking. Asks for one first if need be, except where it
// cannot be had: without a connection, or before the ranking is open.
export function withName(action) {
  if (who || !isOpen || navigator.onLine === false) action()
  else setStore({ asking: action })
}

async function getService() {
  if (!isOpen) throw Object.assign(new Error('Not open yet'), { reason: 'closed' })
  service ??= await import('../online/ranking.js')
  return service
}

function become(handle) {
  who = { handle, code: who.code }
  write(KEYS.who, who)
  forgetBoards()
  say({ handle, me: null, problem: null })
}

// Signs in again if need be. If only the answer to a change of name got lost, the new one is already ours.
async function signedIn(service) {
  const { handle, code, next } = who
  if (next) {
    const changed = await service.signIn(next, code).then(() => true, (error) => {
      if (error.reason !== 'wrong') throw error
      return false
    })
    if (who?.next !== next) return
    if (changed) return become(next)
    who = { handle, code }
    write(KEYS.who, who)
  }
  await service.resume(handle, code)
}

// played: { players, you, beaten, kills, shots, hits, won, credit }. For every round that counts, wherever it was played.
export function countRound({ won, ...played }) {
  const points = roundPoints(played)
  for (const round of asRounds({ ...played, points, wins: won ? 1 : 0 })) box.add(round)
  setStore({ score: { points, sent: false } })
  say({ waiting: box.waiting })
  sync()
}

// Sends what is waiting, and finds out this player's place. Quietly: whatever fails is tried again later.
export async function sync() {
  clearTimeout(timer)
  if (!who || !isOpen || changing) return
  let { handle } = who
  try {
    const service = await getService()
    const { mine, add, placeOf } = service
    await signedIn(service)
    if (!who) return
    handle = who.handle
    const before = box.waiting
    const done = await box.send({ mine: () => mine('all'), add: (batch) => add(handle, batch) })
    if (who?.handle !== handle) return
    if (before !== box.waiting) forgetBoards()
    const me = getStore().ranking.me
    if (before !== box.waiting || !me || Date.now() - me.at > FRESH) {
      const own = await mine('month')
      const place = own && await placeOf('month', own.points)
      if (who?.handle !== handle) return
      say({ me: { at: Date.now(), points: own?.points ?? 0, place } })
    }
    if (done && getStore().score) setStore({ score: { ...getStore().score, sent: true } })
    say({ waiting: box.waiting, problem: null })
    if (!done) timer = setTimeout(sync, AGAIN)
  } catch (error) {
    if (who?.handle !== handle) return // changed meanwhile, which starts this anew
    say({ waiting: box.waiting, problem: explain(error) })
    if (error.reason !== 'wrong') timer = setTimeout(sync, AGAIN * 2)
  }
}

function enter(handle, code) {
  who = { handle, code }
  write(KEYS.who, who)
  forgetBoards()
  say({ handle, me: null, problem: null })
  navigator.storage?.persist?.().catch(() => {}) // asks the browser not to clear it by itself
  sync()
}

// Returns the private code.
export async function signUp(handle) {
  const { signUp: take, signIn: open } = await getService()
  // If only the answer got lost last time, the handle is already ours, with the code from then.
  const before = trying?.handle.toLowerCase() === handle.toLowerCase() ? trying : null
  trying = { handle, code: before?.code ?? randomCode(CODE_LENGTH) }
  const { code } = trying
  try {
    await take(handle, code)
  } catch (error) {
    if (error.reason !== 'taken' || !before) throw error
    await open(handle, code).catch(() => { throw error })
  }
  trying = null
  enter(handle, code)
  return code
}

export async function signIn(typed, typedCode) {
  const code = tidyCode(typedCode)
  if (!isHandle(typed) || code.length !== CODE_LENGTH) throw Object.assign(new Error('Not a handle and code'), { reason: 'wrong' })
  const { signIn: open, mine } = await getService()
  await open(typed, code)
  // With the capitals it was made with.
  const known = await mine('all').catch(() => null)
  enter(known?.name ?? typed, code)
}

// The score and the code stay the same.
export async function changeName(next) {
  changing = true // nothing else signs in or sends meanwhile
  try {
    const service = await getService()
    await signedIn(service)
    if (!who || who.handle === next) return
    const { handle, code } = who
    who = { handle, code, next }
    write(KEYS.who, who)
    try {
      await service.rename(handle, code, next)
    } catch (error) {
      // Without an answer it may have been changed after all: signedIn finds out.
      if (error.reason !== 'offline' && who?.next === next) {
        who = { handle, code }
        write(KEYS.who, who)
      }
      throw error
    }
    if (who?.next === next) become(next) // not signed out meanwhile
  } finally {
    changing = false
    sync()
  }
}

function forget() {
  who = null
  write(KEYS.who, null)
  forgetBoards()
  clearTimeout(timer)
  say({ handle: null, me: null, problem: null })
}

export async function signOut() {
  forget()
  await getService().then((s) => s.signOut()).catch(() => {}) // the next sign-in replaces it anyway
}

export async function removeMe() {
  const { remove } = await getService()
  await remove(who.handle, who.code)
  forget()
}

const forgetBoards = () => ['month', 'all'].forEach((period) => write(KEYS.board + period, null))

// The best, and this player if they are not among them: { at, rows, me, old }. old: could not be brought up to date.
export async function getBoard(period) {
  const saved = read(KEYS.board + period)
  const usable = Array.isArray(saved?.rows) && saved.month === new Date().toISOString().slice(0, 7)
  if (usable && Date.now() - saved.at < FRESH) return saved
  try {
    const service = await getService()
    const { best, mine, placeOf } = service
    const rows = await best(period)
    rows.forEach((row, i) => { row.place = i && rows[i - 1].points === row.points ? rows[i - 1].place : i + 1 })
    let me = null
    if (who) {
      const { handle } = who
      me = rows.find((r) => r.name.toLowerCase() === handle.toLowerCase()) ?? null
      if (!me) {
        await signedIn(service)
        me = await mine(period)
        if (me) me.place = await placeOf(period, me.points)
      }
    }
    const board = { at: Date.now(), month: new Date().toISOString().slice(0, 7), rows, me }
    write(KEYS.board + period, board)
    return board
  } catch (error) {
    if (usable) return { ...saved, old: true }
    throw error
  }
}

globalThis.addEventListener?.('online', sync)

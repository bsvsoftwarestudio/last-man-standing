// The list of open rooms, kept in Firebase's database. No account is needed to be in it. Instead each entry holds
// the fingerprint of a key that only its room knows. Changing the entry takes that key, and leaves the fingerprint
// of the next one. So nobody can change or remove somebody else's room: see firestore.rules.
import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, where } from 'firebase/firestore/lite'
import { STALE } from '../net/lobby.js'
import { randomCode } from './codes.js'
import { connect, guarded } from './firebase.js'

const MOST = 30 // rooms read at a time; firestore.rules allows no more
const BEAT = 90_000 // ms between signs of life
const PAUSE = 2000 // ms to gather changes
const AGAIN = 30_000 // ms until another try after a failure
const OLD = 3_600_000 // ms after which anybody may clear an entry away

const rooms = () => collection(connect().db, 'rooms')

export const getRooms = guarded(async () => {
  const found = await getDocs(query(rooms(), where('time', '>', Timestamp.fromMillis(Date.now() - STALE)), orderBy('time', 'desc'), limit(MOST)))
  return found.docs.map((d) => ({ ...d.data(), time: d.data().time?.toMillis?.() ?? 0 }))
})

// Rooms whose browser went away without a word.
async function clearOld() {
  const found = await getDocs(query(rooms(), where('time', '<', Timestamp.fromMillis(Date.now() - OLD * 1.1)), limit(10)))
  await Promise.all(found.docs.map((d) => deleteDoc(d.ref)))
}

async function newKey() {
  const key = randomCode(24)
  const print = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return { key, lock: [...new Uint8Array(print)].map((b) => b.toString(16).padStart(2, '0')).join('') }
}

// One room's place in the list. onState(true or false): whether it is in there now, as far as is known.
export function createListing(onState) {
  let wanted = null // what the entry should say; null for not being in the list
  let last = null // what it said last
  let entry = null // { ref, key, next }
  let timer = 0
  let busy = false
  let again = false

  const plan = (wait) => {
    clearTimeout(timer)
    timer = setTimeout(send, wait)
  }

  const write = guarded(async () => {
    if (!entry) {
      entry = { ref: doc(rooms()), key: '', next: await newKey() }
      clearOld().catch(() => {})
    }
    const { ref, key, next } = entry
    // Without players it is no longer open.
    last = wanted ?? { ...last, players: 0 }
    const sent = setDoc(ref, { ...last, key, lock: next.lock, time: serverTimestamp() })
    const following = await newKey()
    await sent
    entry = wanted || last.players ? { ref, key: next.key, next: following } : null
  })

  async function send() {
    if (busy) {
      again = true
      return
    }
    if (!wanted && !entry) return
    busy = true
    try {
      await write()
      onState(!!entry)
      if (wanted) plan(wanted === last ? BEAT : PAUSE) // it may have changed while this was on its way
    } catch {
      // Perhaps it did arrive, and only the answer got lost. Then the key has changed, so start a new entry; the old one goes stale.
      entry = null
      onState(false)
      if (wanted) plan(AGAIN)
    }
    busy = false
    if (!again) return
    again = false
    plan(0)
  }

  return {
    // info: { code, host, arena, players, respawn, minutes, playing, version }, or null to leave the list.
    show(info) {
      if (JSON.stringify(info) === JSON.stringify(wanted)) return
      const first = !entry || !info
      wanted = info
      plan(first ? 0 : PAUSE)
    },
    // At once, because the page may be about to close.
    close() {
      wanted = null
      clearTimeout(timer)
      send()
    },
  }
}

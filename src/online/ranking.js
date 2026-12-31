// The global ranking's store, in Firebase. A handle is an account: its address is made up from the handle, so there
// can be only one of each, and the private code is its password.
import {
  browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, initializeAuth,
  signInWithEmailAndPassword, signOut as leave, updateEmail,
} from 'firebase/auth'
import { collection, doc, getCount, getDoc, getDocs, increment, limit, orderBy, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore/lite'
import { connect, guarded as guard, pretend } from './firebase.js'
import { HANDLE_DOMAIN } from './firebaseSettings.js'

const FIRST_MONTH = [2026, 12]
const TOP = 50

let auth = null
let db = null
const guarded = (work) => guard((...values) => {
  if (!auth) {
    const connection = connect()
    db = connection.db
    auth = initializeAuth(connection.app, { persistence: browserLocalPersistence })
    if (pretend) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  }
  return work(...values)
})

const address = (handle) => `${handle.toLowerCase()}@${HANDLE_DOMAIN}`
const monthOf = (time) => new Date(time).toISOString().slice(0, 7)
const list = (period) => (period === 'all' ? collection(db, 'players') : collection(db, 'months', monthOf(Date.now()), 'players'))
const entry = (period) => doc(list(period), auth.currentUser.uid)
const tidy = (shot) => {
  const { time, ...rest } = shot.data()
  return { ...rest, id: shot.id, time: time?.toMillis() ?? 0 }
}

export const signUp = guarded(async (handle, code) => { await createUserWithEmailAndPassword(auth, address(handle), code) })
export const signIn = guarded(async (handle, code) => { await signInWithEmailAndPassword(auth, address(handle), code) })
export const signOut = guarded(() => leave(auth))

// Signs in again if the browser has forgotten.
export const resume = guarded(async (handle, code) => {
  await auth.authStateReady()
  if (auth.currentUser?.email !== address(handle)) await signIn(handle, code)
})

// This player's own numbers, or null: { name, points, rounds, wins, kills, shots, hits, time, last }.
export const mine = guarded(async (period) => {
  const found = await getDoc(entry(period))
  return found.exists() ? tidy(found) : null
})

// Adds a batch of rounds to both lists, or to neither.
export const add = guarded(async (handle, { id, ...counts }) => {
  const batch = writeBatch(db)
  const values = Object.fromEntries(Object.entries(counts).map(([key, n]) => [key, increment(n)]))
  for (const period of ['all', 'month']) batch.set(entry(period), { ...values, name: handle, last: id, time: serverTimestamp() }, { merge: true })
  await batch.commit()
})

// Another handle for the same account, so its scores and code stay. Lists that cannot be changed now follow with the next round.
export const rename = guarded(async (handle, code, next) => {
  await signIn(handle, code) // only possible soon after signing in
  if (address(next) !== address(handle)) {
    await updateEmail(auth.currentUser, address(next))
    await auth.currentUser.getIdToken(true).catch(() => {}) // firestore.rules look at the address in it
  }
  await Promise.allSettled(['all', 'month'].map((period) => updateDoc(entry(period), { name: next })))
})

export const best = guarded(async (period) => (await getDocs(query(list(period), orderBy('points', 'desc'), limit(TOP)))).docs.map(tidy))

export const placeOf = guarded(async (period, points) => (await getCount(query(list(period), where('points', '>', points)))).data().count + 1)

// Deletes the scores, of every month, and then the handle itself.
export const remove = guarded(async (handle, code) => {
  await signIn(handle, code) // only possible soon after signing in
  const { uid } = auth.currentUser
  const batch = writeBatch(db)
  batch.delete(doc(db, 'players', uid))
  const [year, month] = monthOf(Date.now()).split('-').map(Number)
  for (let [y, m] = FIRST_MONTH; y < year || (y === year && m <= month); [y, m] = m === 12 ? [y + 1, 1] : [y, m + 1]) {
    batch.delete(doc(db, 'months', `${y}-${String(m).padStart(2, '0')}`, 'players', uid))
  }
  await batch.commit()
  await deleteUser(auth.currentUser)
})

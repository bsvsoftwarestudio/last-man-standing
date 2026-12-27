// The global ranking's store: Firebase, on its free plan. This is the only file that knows about it, and it is
// loaded when first needed. A handle is an account: its address is made up from the handle, so there can be only
// one of each, and the private code is its password.
import { initializeApp } from 'firebase/app'
import {
  browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, initializeAuth,
  signInWithEmailAndPassword, signOut as leave,
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, doc, getCount, getDoc, getDocs, getFirestore, increment, limit, orderBy,
  query, serverTimestamp, where, writeBatch,
} from 'firebase/firestore/lite'
import { FIREBASE, HANDLE_DOMAIN } from './firebaseSettings.js'

const FIRST_MONTH = [2026, 12]
const TOP = 50

// For trying it out against Firebase's emulator on this computer.
const pretend = import.meta.env.VITE_RANKING_EMULATOR
const settings = pretend ? { projectId: 'demo-lms', apiKey: 'none' } : FIREBASE

let auth = null
let db = null
function connect() {
  if (auth) return
  if (!settings) throw problem('closed')
  const app = initializeApp(settings)
  auth = initializeAuth(app, { persistence: browserLocalPersistence })
  db = getFirestore(app)
  if (!pretend) return
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

// reason: 'taken' | 'wrong' | 'busy' | 'offline' | 'refused' | 'closed'
const problem = (reason, cause) => Object.assign(new Error(`Ranking: ${reason}`, { cause }), { reason, refused: reason === 'refused' })
const REASONS = {
  'auth/email-already-in-use': 'taken',
  'auth/invalid-credential': 'wrong', 'auth/wrong-password': 'wrong', 'auth/user-not-found': 'wrong', 'auth/user-disabled': 'wrong',
  'auth/too-many-requests': 'busy', 'resource-exhausted': 'busy',
  'permission-denied': 'refused',
}

const guarded = (work) => async (...values) => {
  try {
    connect()
    return await work(...values)
  } catch (error) {
    throw error.reason ? error : problem(REASONS[error.code] ?? 'offline', error)
  }
}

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

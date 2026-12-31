// What the ranking and the list of rooms share: the connection to Firebase, on its free plan. Only this file,
// ranking.js and lobby.js know about it, and they are loaded when first needed.
import { initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore/lite'
import { FIREBASE } from './firebaseSettings.js'

// For trying things out against Firebase's emulator on this computer.
export const pretend = !!import.meta.env.VITE_RANKING_EMULATOR
const settings = pretend ? { projectId: 'demo-lms', apiKey: 'none' } : FIREBASE

// reason: 'taken' | 'wrong' | 'busy' | 'offline' | 'refused' | 'closed' | 'fixed'
export const problem = (reason, cause) => Object.assign(new Error(`Firebase: ${reason}`, { cause }), { reason, refused: reason === 'refused' })
const REASONS = {
  'auth/email-already-in-use': 'taken',
  'auth/invalid-credential': 'wrong', 'auth/wrong-password': 'wrong', 'auth/user-not-found': 'wrong', 'auth/user-disabled': 'wrong',
  'auth/too-many-requests': 'busy', 'resource-exhausted': 'busy',
  'auth/operation-not-allowed': 'fixed', // changing a name, while the project protects against looking up addresses
  'permission-denied': 'refused',
}

let connection = null // { app, db }
export function connect() {
  if (connection) return connection
  if (!settings) throw problem('closed')
  const app = initializeApp(settings)
  const db = getFirestore(app)
  if (pretend) connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connection = { app, db }
  return connection
}

// Whatever goes wrong in `work` gets a reason.
export const guarded = (work) => async (...values) => {
  try {
    return await work(...values)
  } catch (error) {
    throw error.reason ? error : problem(REASONS[error.code] ?? 'offline', error)
  }
}

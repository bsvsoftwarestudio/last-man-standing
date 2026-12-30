// Gets new versions to players without ever interrupting a round.
// A new version downloads in the background and waits. It takes over when this tab is on the
// menu, or when the player leaves the results screen. If another tab switches versions while a
// round is running here, this tab carries on with the code it already has and reloads afterwards.
const CHECK_EVERY = 30 * 60 * 1000
const RESUME_KEY = 'lms-resume'

let registration = null
let menu = true // whether it is safe to reload at any moment
let reloadDue = false
let reloading = false

export async function startUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  let controlled = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The very first install also lands here; that is not an update.
    if (!controlled) {
      controlled = true
      return
    }
    reloadDue = true
    if (menu) reload()
  })
  try {
    registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
  } catch {
    return // the game still works, just not offline
  }
  registration.addEventListener('updatefound', () => {
    registration.installing?.addEventListener('statechange', () => { if (menu) applyWaiting() })
  })
  if (menu) applyWaiting()
  setInterval(check, CHECK_EVERY)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check() })
}

function check() {
  registration?.update().catch(() => {}) // offline is fine
}

function reload() {
  if (reloading) return
  reloading = true
  window.location.reload()
}

function applyWaiting() {
  if (reloadDue) {
    reload()
    return true
  }
  // Without a controller this is the first visit, and the page is already up to date.
  if (!registration?.waiting || !navigator.serviceWorker.controller) return false
  registration.waiting.postMessage({ type: 'SKIP_WAITING' }) // ends in controllerchange
  return true
}

export function enterMenu() {
  menu = true
  if (!applyWaiting()) check()
}

// Call before a round. Returns true if the page is about to reload into a new version,
// in which case it carries on by itself afterwards: `resume` says with what ('play', 'now', 'create' or 'join:CODE').
export function updateBeforeRound(resume) {
  if (applyWaiting()) {
    menu = true
    sessionStorage.setItem(RESUME_KEY, resume)
    setTimeout(reload, 4000) // in case the new version is slow to take over
    return true
  }
  menu = false
  return false
}

export function whatToResume() {
  const resume = sessionStorage.getItem(RESUME_KEY) ?? ''
  sessionStorage.removeItem(RESUME_KEY)
  return resume
}

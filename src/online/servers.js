// Helpers for connecting two browsers.
// STUN servers tell a browser its own address on the internet. They are free and carry no game data.
const STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478']

// When two networks cannot connect directly, which is common on mobile data, a TURN server passes the
// game along. PeerJS's own have been switched off, so without one here such players cannot connect.
// The values come from .env.local (see README), which stays out of git, although anybody can read
// them in the finished page. That is how TURN works in a browser.
// Takes addresses as providers show them, such as "example.com:3478". Browsers refuse to connect at all
// without the "turn:". Unless the address says which, it is tried over both UDP and TCP.
export function relayUrls(text = '') {
  return text.split(',').map((url) => url.trim()).filter(Boolean).flatMap((url) => {
    const full = /^turns?:/i.test(url) ? url : `turn:${url.replace(/^\w+:\/\//, '')}`
    if (full.includes('?')) return [full]
    return /^turns:/i.test(full) ? [`${full}?transport=tcp`] : [`${full}?transport=udp`, `${full}?transport=tcp`]
  })
}

const RELAY_PATIENCE = 3000 // ms
const MOST_URLS = 8

// What a relay helper (relay/worker.js) answers, cleaned: only the relays. Null if there is nothing useful in it.
export function cleanRelays(answer) {
  const list = Array.isArray(answer?.iceServers) ? answer.iceServers : [answer?.iceServers]
  const relays = list.flatMap((server) => {
    const { username, credential } = server ?? {}
    if (typeof username !== 'string' || typeof credential !== 'string' || !username || !credential) return []
    // Browsers refuse port 53, and lose time over it.
    const urls = [server.urls].flat().filter((url) => typeof url === 'string' && /^turns?:[\w.-]+(:\d+)?(\?transport=(udp|tcp))?$/.test(url) && !/:53(\?|$)/.test(url))
    return urls.length ? [{ urls: urls.slice(0, MOST_URLS), username, credential }] : []
  })
  return relays.length ? relays.slice(0, 2) : null
}

// Relays whose passwords last a day or so, from a helper on the internet. Null if it does not answer properly in time.
export async function fetchRelays(url, { get = fetch, patience = RELAY_PATIENCE } = {}) {
  try {
    const response = await get(url, { signal: AbortSignal.timeout(patience), cache: 'no-store', credentials: 'omit' })
    return response.ok ? cleanRelays(await response.json()) : null
  } catch {
    return null
  }
}

const { VITE_TURN_URLS, VITE_TURN_USERNAME, VITE_TURN_PASSWORD, VITE_TURN_ONLY, VITE_RELAY_URL } = import.meta.env
const urls = relayUrls(VITE_TURN_URLS)
const TURN = urls.length ? [{ urls, username: VITE_TURN_USERNAME?.trim() ?? '', credential: VITE_TURN_PASSWORD?.trim() ?? '' }] : []

// The settings for a new connection. The helper is only asked if .env.local names one; the relay above is the reserve.
export async function findServers() {
  const helper = VITE_RELAY_URL?.trim()
  const relays = (helper && await fetchRelays(helper)) || TURN
  return {
    iceServers: [{ urls: STUN }, ...relays],
    // For testing the relay: never connect directly.
    iceTransportPolicy: VITE_TURN_ONLY ? 'relay' : 'all',
  }
}

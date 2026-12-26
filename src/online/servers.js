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

const { VITE_TURN_URLS, VITE_TURN_USERNAME, VITE_TURN_PASSWORD, VITE_TURN_ONLY } = import.meta.env
const urls = relayUrls(VITE_TURN_URLS)
const TURN = urls.length ? [{ urls, username: VITE_TURN_USERNAME?.trim() ?? '', credential: VITE_TURN_PASSWORD?.trim() ?? '' }] : []

export const connection = {
  iceServers: [{ urls: STUN }, ...TURN],
  // For testing the relay: never connect directly.
  iceTransportPolicy: VITE_TURN_ONLY ? 'relay' : 'all',
}

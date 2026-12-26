// Helpers for connecting two browsers.
// STUN servers tell a browser its own address on the internet. They are free and carry no game data.
const STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478']

// When two networks cannot connect directly, which is common on mobile data, a TURN server passes the
// game along. PeerJS's own have been switched off, so without one here such players cannot connect.
// The values come from .env.local (see README), which stays out of git, although anybody can read
// them in the finished page. That is how TURN works in a browser.
const { VITE_TURN_URLS, VITE_TURN_USERNAME, VITE_TURN_PASSWORD, VITE_TURN_ONLY } = import.meta.env
const TURN = VITE_TURN_URLS
  ? [{ urls: VITE_TURN_URLS.split(',').map((url) => url.trim()), username: VITE_TURN_USERNAME, credential: VITE_TURN_PASSWORD }]
  : []

export const connection = {
  iceServers: [{ urls: STUN }, ...TURN],
  // For testing the relay: never connect directly.
  iceTransportPolicy: VITE_TURN_ONLY ? 'relay' : 'all',
}

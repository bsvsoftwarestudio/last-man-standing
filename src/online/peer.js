// Connects browsers directly to each other (WebRTC). PeerJS's free public service only introduces
// them: the game itself does not pass through it. This is the only file that knows about PeerJS,
// so another way of connecting needs just these two functions, returning Links (src/net/transport.js).
import { randomCode } from './codes.js'
import { findServers } from './servers.js'

const PREFIX = 'last-man-standing-'
const CODE_LENGTH = 5
const BEAT = 2000
const SILENCE = 15_000 // without a word for this long, the other side has gone
const PATIENCE = 20_000

export const tidyCode = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)
export const isCode = (code) => code.length === CODE_LENGTH

// Errors carry a `reason` for the interface: 'service' | 'missing' | 'silent' | 'blocked' | 'unsupported' |
// 'settings', and sometimes `details` for finding out why.
function problem(reason, details = '') {
  return Object.assign(new Error(`Could not connect: ${reason}`), { reason, details })
}

// Why a connection to a room came to nothing. Either the other browser never answered, or it did and
// no route was found. The details list the kinds of address each side offered: host (its own network),
// srflx (the internet) and relay.
async function whyNot(pc) {
  if (!pc?.remoteDescription) return problem('silent')
  const kinds = { 'local-candidate': new Set(), 'remote-candidate': new Set() }
  try {
    for (const item of (await pc.getStats()).values()) kinds[item.type]?.add(item.candidateType)
  } catch {
    // Closed already: the reason alone will have to do.
  }
  const list = (type) => [...kinds[type]].sort().join('+') || 'none'
  return problem('blocked', `${list('local-candidate')} / ${list('remote-candidate')}`)
}

const loadPeer = async () => {
  try {
    return (await import('peerjs')).Peer
  } catch {
    throw problem('service')
  }
}

// The browser refuses wrong server settings only when a connection is made, where PeerJS hides the reason.
function checkSettings(connection) {
  try {
    new RTCPeerConnection(connection).close()
  } catch (error) {
    throw typeof RTCPeerConnection === 'undefined' ? problem('unsupported') : problem('settings', error.message)
  }
}

function createLink(conn, onGone = () => {}) {
  const link = { onText() {}, onFast() {}, onClose() {} }
  let heard = performance.now()
  let checked = heard
  let open = true

  // PeerJS's own channel resends what is lost. Updates 20 times a second are better lost than late.
  const fast = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 })
  fast.binaryType = 'arraybuffer'
  fast.onmessage = ({ data }) => {
    heard = performance.now()
    if (open && data instanceof ArrayBuffer) link.onFast(new Uint8Array(data))
  }

  const finish = (tell) => {
    if (!open) return
    open = false
    clearInterval(beat)
    conn.close()
    onGone()
    if (tell) link.onClose()
  }
  const beat = setInterval(() => {
    const now = performance.now()
    // If this computer was asleep, the silence says nothing about the other one.
    if (now - checked > BEAT * 2) heard = now
    checked = now
    if (now - heard > SILENCE) finish(true)
    else conn.send('')
  }, BEAT)

  conn.on('data', (data) => {
    heard = performance.now()
    if (open && data !== '') link.onText(data)
  })
  conn.on('close', () => finish(true))
  conn.on('error', () => {})

  link.send = (text) => { if (open) conn.send(text) }
  // When the connection is held up, messages wait here. Old ones would only delay the newest, which
  // says it all, so leave out what comes while about two like it are still waiting.
  link.sendFast = (bytes) => { if (open && fast.readyState === 'open' && fast.bufferedAmount <= bytes.length * 2) fast.send(bytes) }
  link.quality = async () => {
    try {
      const stats = await conn.peerConnection.getStats()
      const all = [...stats.values()]
      const pair = stats.get(all.find((s) => s.type === 'transport')?.selectedCandidatePairId) ??
        all.find((s) => s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded')
      if (pair?.currentRoundTripTime === undefined) return null
      const relays = [pair.localCandidateId, pair.remoteCandidateId].map((id) => stats.get(id)).filter((c) => c?.candidateType === 'relay')
      // How this browser reaches its own relay. Over TCP, one lost packet holds up all that follow.
      const protocol = relays.find((c) => c.relayProtocol)?.relayProtocol?.toUpperCase() ?? null
      return { ms: Math.round(pair.currentRoundTripTime * 1000), relay: relays.length > 0, protocol }
    } catch {
      return null
    }
  }
  link.close = () => {
    // Let the last message out first.
    if (open) setTimeout(() => conn.close(), 200)
    open = false
    clearInterval(beat)
    onGone()
  }
  return link
}

// Opens a room that others can find by its code. onLink is called for each new connection.
export async function openRoom(onLink) {
  const [Peer, connection] = await Promise.all([loadPeer(), findServers()])
  checkSettings(connection)
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode(CODE_LENGTH)
    const peer = new Peer(PREFIX + code, { debug: 0, config: connection })
    const result = await new Promise((resolve) => {
      peer.on('open', () => resolve('open'))
      peer.on('error', (e) => resolve(e.type))
      setTimeout(() => resolve('timeout'), PATIENCE)
    })
    if (result === 'open') {
      peer.on('connection', (conn) => conn.on('open', () => onLink(createLink(conn))))
      // Losing the service only stops new people from joining. Keep trying to get it back.
      let retry = 0
      peer.on('disconnected', () => {
        clearTimeout(retry)
        retry = setTimeout(() => { if (peer.disconnected && !peer.destroyed) peer.reconnect() }, 3000)
      })
      return {
        code,
        close() {
          clearTimeout(retry)
          setTimeout(() => peer.destroy(), 400) // after the links have said goodbye
        },
      }
    }
    peer.destroy()
    if (result === 'browser-incompatible') throw problem('unsupported')
    if (result !== 'unavailable-id') break // that code is in use: try another
  }
  throw problem('service')
}

// signal: an AbortSignal, for giving up early.
export async function joinRoom(code, signal) {
  const [Peer, connection] = await Promise.all([loadPeer(), findServers()])
  checkSettings(connection)
  try {
    return await tryJoin(Peer, connection, code, signal)
  } catch (error) {
    // Once more, straight through the relay: a hiccup should not send people back to the menu.
    if (error.reason !== 'blocked' || signal?.aborted || connection.iceServers.length < 2) throw error
    return tryJoin(Peer, { ...connection, iceTransportPolicy: 'relay' }, code, signal)
  }
}

async function tryJoin(Peer, connection, code, signal) {
  const peer = new Peer({ debug: 0, config: connection })
  try {
    const conn = await new Promise((resolve, reject) => {
      let pc = null
      const giveUp = async () => reject(pc ? await whyNot(pc) : problem('service'))
      signal?.addEventListener('abort', () => reject(problem('cancelled')))
      setTimeout(giveUp, PATIENCE)
      peer.on('error', ({ type }) => reject(problem({ 'peer-unavailable': 'missing', 'browser-incompatible': 'unsupported', webrtc: 'blocked' }[type] ?? 'service')))
      peer.on('open', () => {
        const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'raw' })
        pc = c.peerConnection
        // Ask before PeerJS tidies the failed connection away.
        pc.addEventListener('iceconnectionstatechange', () => { if (pc.iceConnectionState === 'failed') giveUp() })
        c.on('open', () => resolve(c))
        c.on('close', giveUp)
      })
      if (signal?.aborted) reject(problem('cancelled'))
    })
    return createLink(conn, () => setTimeout(() => peer.destroy(), 400))
  } catch (error) {
    peer.destroy()
    throw error
  }
}

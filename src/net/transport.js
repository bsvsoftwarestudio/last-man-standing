/**
 * The only link between a player's game and whoever referees it. The game never knows which
 * kind it has: localTransport.js (this browser), hostTransport.js (this browser, for others too)
 * or clientTransport.js (somebody else's browser).
 *
 * @typedef {object} Transport
 * @property {string} playerId            the player on this computer
 * @property {object} state               latest state to draw (see src/sim/index.js)
 * @property {(input: object) => void} sendInput   this player's keys for the next step
 * @property {() => object[]} advance     called once per fixed step; returns the events since the last call
 * @property {number} [rate]              how fast to run, near 1: keeps in time with a referee elsewhere
 * @property {boolean} [stalled]          true while nothing arrives from the referee
 * @property {{ uneven: number, late: number } | null} [connection]   how steady it has been: the steps
 *   that updates are held up, and the share of them that came too late
 * @property {() => void} [end]           only where the referee is: ends a round with respawning
 * @property {() => void} close           leaves the round
 */

/**
 * A connection to one other computer, however it was made (src/online/peer.js uses WebRTC).
 * The receiver sets the three `on` functions.
 *
 * @typedef {object} Link
 * @property {(text: string) => void} send          always arrives, in order
 * @property {(bytes: Uint8Array) => void} sendFast  may be lost, left out or arrive out of order
 * @property {() => void} close
 * @property {() => Promise<{ ms: number, relay: boolean, protocol: string | null } | null>} [quality]
 *   round trip time, whether a relay is used, and how it is reached, if known
 * @property {(text: unknown) => void} onText
 * @property {(bytes: Uint8Array) => void} onFast
 * @property {() => void} onClose         the other side has gone; not called after close()
 */
export {}

import { Host } from './host.js'

/** Referee and player in the same browser. @returns {import('./transport.js').Transport} */
export function createLocalTransport({ playerId, ...round }) {
  const host = new Host(round)
  return {
    playerId,
    get state() { return host.state },
    sendInput: (input) => host.setInput(playerId, input),
    advance: () => host.step(),
    end: () => host.end(),
    close: () => host.leave(playerId),
  }
}

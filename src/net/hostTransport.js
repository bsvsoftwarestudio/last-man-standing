import { ONCE, packInput, unpackInput } from '../sim/input.js'
import { Host } from './host.js'
import { eventsFor, NO_LEAD, readInputs, SNAPSHOT_EVERY, writeEvents, writeSnapshot } from './wire.js'

const MAX_EARLY = 120 // inputs for further ahead than this are ignored
const FORGET_AFTER = 30 // steps without input before somebody stops walking and shooting

// The inputs of one player elsewhere, each marked with the step it is for.
class RemoteInputs {
  waiting = new Map()
  newest = null
  delay = 0
  last = 0
  missing = 0

  receive({ tick, delay, inputs }, now) {
    if (tick > now + MAX_EARLY) return
    // A little lower is an old message overtaken by a newer one. A lot lower: they have set their clock back.
    const back = this.newest !== null && tick < this.newest - 6
    if (this.newest === null || tick > this.newest || back) this.newest = tick
    // What they sent for later, by the old clock, is no longer what they do then.
    if (back) for (const at of this.waiting.keys()) if (at > tick) this.waiting.delete(at)
    this.delay = delay
    inputs.forEach((bits, i) => {
      const at = tick - inputs.length + 1 + i
      if (at > now) this.waiting.set(at, bits)
    })
  }

  // An input that has not arrived in time is taken to be the same as the one before.
  take(tick) {
    const bits = this.waiting.get(tick)
    this.waiting.delete(tick)
    if (bits !== undefined) {
      this.last = bits
      this.missing = 0
    } else if (++this.missing > FORGET_AFTER) this.last &= ONCE
    return this.last
  }
}

/**
 * Referee and player in the same browser, with other players connected from elsewhere.
 * links: Map of player id -> Link. The caller passes on what arrives with receive().
 * onOver: called once the round is over.
 * @returns {import('./transport.js').Transport}
 */
export function createHostTransport({ playerId, links, round, onOver = () => {}, ...setup }) {
  const host = new Host(setup)
  const remote = new Map([...links].map(([id, link]) => [id, { link, inputs: new RemoteInputs() }]))
  let own = 0
  let closed = false

  const table = () => host.state.players.map(({ id, place, kills, deaths, credit, shots, hits }) => ({ id, place, kills, deaths, credit, shots, hits }))

  return {
    playerId,
    get state() { return host.state },
    sendInput(input) { own = packInput(input) },
    advance() {
      if (closed) return []
      const next = host.state.tick + 1
      host.setInput(playerId, unpackInput(own))
      for (const [id, { inputs }] of remote) {
        host.setInput(id, unpackInput(inputs.take(next)))
        host.setDelay(id, inputs.delay)
      }
      const events = host.step().map((e) => (e.type === 'over' ? { ...e, table: table() } : e))
      for (const [id, { link, inputs }] of remote) {
        const news = eventsFor(id, events)
        if (news.length) {
          const text = JSON.stringify({ t: 'events', round, tick: next, events: news })
          const bytes = writeEvents(text)
          if (bytes) link.sendFast(bytes)
          link.send(text)
        }
        if (next % SNAPSHOT_EVERY === 0) {
          link.sendFast(writeSnapshot(round, host.state, id, inputs.newest === null ? NO_LEAD : inputs.newest - next))
        }
      }
      if (events.some((e) => e.type === 'over')) onOver()
      return events
    },
    receive(id, bytes) {
      const message = readInputs(bytes)
      if (message?.round === round) remote.get(id)?.inputs.receive(message, host.state.tick)
    },
    drop(id) {
      if (!remote.delete(id)) return
      host.leave(id)
    },
    // Somebody joins while the round goes on. Returns the player as added, or null.
    enter(player, link) {
      const added = closed ? null : host.enter(player)
      if (added) remote.set(added.id, { link, inputs: new RemoteInputs() })
      return added
    },
    end() { host.end() },
    close() { closed = true },
  }
}

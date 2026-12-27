// Finished rounds that the global ranking has yet to hear of. They wait here, on this device, for as long as it takes.
// Nothing is lost when a message fails, and nothing is counted twice when only the reply was lost.
const MOST_WAITING = 500
const MOST_AT_ONCE = 50 // rounds in one message; firestore.rules refuses more
const PER_ROUND = 20_000 // ms: rounds that come faster than this are refused as well
const SLACK = 2000

const FIELDS = ['points', 'wins', 'kills', 'shots', 'hits']
const isCount = (v) => Number.isInteger(v) && v >= 0
const isRound = (r) => !!r && FIELDS.every((key) => isCount(r[key]))

// What was saved, or whatever of it makes sense.
function tidy(saved) {
  const waiting = Array.isArray(saved?.waiting) ? saved.waiting.filter(isRound).slice(-MOST_WAITING) : []
  const { id, count } = saved?.pending ?? {}
  return {
    waiting,
    pending: typeof id === 'string' && isCount(count) && count > 0 && count <= waiting.length ? { id, count } : null,
    sentAt: isCount(saved?.sentAt) ? saved.sentAt : 0,
  }
}

// load(), save(data): where it is kept. now(): ms. newId(): a different text every time.
export function createOutbox({ load, save, now, newId }) {
  let busy = null

  function add(round) {
    const box = tidy(load())
    // While a message is on its way, those it carries must stay at the front.
    if (box.waiting.length >= MOST_WAITING) box.waiting.splice(box.pending?.count ?? 0, 1)
    save({ ...box, waiting: [...box.waiting, round] })
  }

  // server.mine() tells { time, last } of what it has of this player, or null; server.add(batch) adds to it, and
  // throws an error with `refused` when it will not. Returns whether everything has been sent.
  async function deliver(server) {
    let box = tidy(load())
    if (!box.waiting.length) return true
    const known = await server.mine()
    box = tidy(load())
    if (box.pending) {
      // The last message got there after all, or it did not.
      if (known?.last === box.pending.id) box.waiting.splice(0, box.pending.count)
      box.pending = null
      save(box)
    }
    // This device's clock may be wrong. How long ago it last sent something does not depend on that.
    const since = known ? Math.max(now() - known.time, box.sentAt ? now() - box.sentAt : 0) - SLACK : Infinity
    const count = Math.min(box.waiting.length, MOST_AT_ONCE, Math.max(0, Math.floor(since / PER_ROUND)))
    if (!count) return !box.waiting.length
    const pending = { id: newId(), count }
    const batch = { id: pending.id, rounds: count }
    for (const key of FIELDS) batch[key] = box.waiting.slice(0, count).reduce((sum, r) => sum + r[key], 0)
    save({ ...box, pending })
    try {
      await server.add(batch)
    } catch (error) {
      if (error.refused) save({ ...tidy(load()), pending: null })
      throw error
    }
    box = tidy(load())
    save({ waiting: box.waiting.slice(count), pending: null, sentAt: now() })
    return box.waiting.length === count
  }

  return {
    add,
    get waiting() { return tidy(load()).waiting.length },
    // One at a time: whoever asks meanwhile gets the same answer.
    send: (server) => (busy ??= deliver(server).finally(() => { busy = null })),
  }
}

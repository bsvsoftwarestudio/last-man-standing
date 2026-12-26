// Runs one round at a fixed 60 steps per second, whatever the screen's refresh rate.
import { CONFIG } from '../config.js'

const STEP_MS = 1000 / CONFIG.stepsPerSecond
const MAX_CATCH_UP = 100 // after a stall, slow down rather than leap ahead

export function createSession({ transport, keyboard, onEvents, onStep }) {
  let spare = 0
  const session = {
    transport,
    paused: false,
    alpha: 1, // how far the drawing is between the last two steps
    previous: new Map(), // player id -> position one step ago
    grenadesBefore: new Map(), // the same for grenades
    get state() { return transport.state },
    update(deltaMs) {
      if (session.paused) return
      spare += Math.min(deltaMs, MAX_CATCH_UP) * (transport.rate ?? 1)
      while (spare >= STEP_MS) {
        spare -= STEP_MS
        for (const p of transport.state.players) session.previous.set(p.id, { x: p.x, y: p.y })
        session.grenadesBefore = new Map(transport.state.grenades.map((g) => [g.id, { x: g.x, y: g.y }]))
        transport.sendInput(keyboard.read())
        const events = transport.advance()
        if (events.length) onEvents(events)
        onStep(transport.state)
      }
      session.alpha = spare / STEP_MS
    },
    destroy() {
      keyboard.destroy()
      transport.close()
    },
  }
  return session
}

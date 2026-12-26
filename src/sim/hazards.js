// Dangerous spots in the arena itself, for rounds that have them turned on. What each one is doing
// depends only on the step count, so every computer agrees. Two kinds:
// - jet: something bursts out of the floor and fills the whole area for a moment.
// - drop: something comes loose at the top of the area and falls to the bottom.
import { CONFIG } from '../config.js'
import { bodyHeight, bodyOverlaps } from './collision.js'
import { damage } from './combat.js'

const { warn, jet, drop } = CONFIG.hazards

const fallen = (t) => (drop.gravity * t * t) / 2
const lasts = (h) => (h.kind === 'jet' ? jet.on : Math.ceil(Math.sqrt((2 * (h.h - drop.size)) / drop.gravity)))

// phase: 'idle', then 'warn' before it strikes, then 'on'. t: steps since the phase began.
export function hazardNow(h, tick) {
  const at = (((tick + h.offset) % h.every) + h.every) % h.every
  const quiet = h.every - warn - lasts(h)
  if (at < quiet) return { phase: 'idle', t: at }
  if (at < quiet + warn) return { phase: 'warn', t: at - quiet }
  return { phase: 'on', t: at - quiet - warn }
}

// How far a drop has fallen after t steps.
export const dropY = (h, t) => h.y + Math.min(h.h - drop.size, fallen(t))

// The part of it that hurts right now, or null.
export function hazardReach(h, tick) {
  const { phase, t } = hazardNow(h, tick)
  if (phase !== 'on') return null
  if (h.kind === 'jet') return h
  const y = dropY(h, t)
  return { x: h.x, w: h.w, y, h: dropY(h, t + 1) + drop.size - y }
}

// Each burst hurts anybody once.
export function moveHazards(state, geom, events) {
  if (!state.hazards) return
  for (const h of geom.hazards) {
    const reach = hazardReach(h, state.tick)
    if (!reach) continue
    for (const p of state.players) {
      if (state.phase !== 'playing') return
      if (!p.alive || state.tick < p.hazardSafe || !bodyOverlaps(reach, p.x, p.y, bodyHeight(p))) continue
      p.hazardSafe = state.tick + jet.on + 10
      damage(state, p, null, CONFIG.hazards[h.kind].damage, { part: 'hazard', x: p.x, y: p.y - bodyHeight(p) / 2 }, events)
    }
  }
}

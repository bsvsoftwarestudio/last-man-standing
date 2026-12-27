// What connectionQuality() found, in words that are easy to pass on.
import { CONFIG } from '../config.js'

const UNEVEN = 100 // ms

export function describeConnection({ ms, relay, protocol, uneven, late }) {
  const parts = [`${ms} ms`, relay ? `through the relay${protocol ? ` (${protocol})` : ''}` : 'direct']
  if (uneven !== undefined) {
    const held = Math.round((uneven * 1000) / CONFIG.stepsPerSecond)
    parts.push(held > UNEVEN ? `uneven (held up ${held} ms)` : 'steady', `${Math.round(late * 100)}% late`)
  }
  return parts.join(', ')
}

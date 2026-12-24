import { validateLevel } from '../validate.js'
import foundry from './foundry.json' with { type: 'json' }

// Built-in levels go through the same checks as any other.
export function loadBuiltInLevel() {
  const result = validateLevel(foundry)
  if (!result.ok) throw new Error(result.errors.map((e) => e.message).join('\n'))
  return result.level
}

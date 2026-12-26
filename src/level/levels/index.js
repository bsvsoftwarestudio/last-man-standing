import { parseLevel } from '../validate.js'
import foundry from './foundry.json' with { type: 'json' }

export const builtInText = JSON.stringify(foundry)

// Built-in levels go through the same checks as any other. The game itself uses src/game/levels.js,
// which does this in the background.
export function loadBuiltInLevel() {
  const result = parseLevel(builtInText)
  if (!result.ok) throw new Error(result.errors.map((e) => e.message).join('\n'))
  return result.level
}

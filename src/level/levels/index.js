import { parseLevel } from '../validate.js'
import arcade from './arcade.json' with { type: 'json' }
import cave from './cave.json' with { type: 'json' }
import construction from './construction.json' with { type: 'json' }
import foundry from './foundry.json' with { type: 'json' }
import jungle from './jungle.json' with { type: 'json' }
import mall from './mall.json' with { type: 'json' }
import park from './park.json' with { type: 'json' }
import reef from './reef.json' with { type: 'json' }
import retro from './retro.json' with { type: 'json' }
import space from './space.json' with { type: 'json' }

// In the order they are offered. The first is used when nothing else has been chosen.
export const BUILT_IN = [foundry, mall, park, cave, construction, jungle, space, reef, retro, arcade].map((level) => ({ id: level.id, name: level.name, text: JSON.stringify(level) }))

export const findBuiltIn = (id) => BUILT_IN.find((level) => level.id === id) ?? BUILT_IN[0]

// Built-in levels go through the same checks as any other. The game itself uses src/game/levels.js,
// which does this in the background.
export function loadBuiltInLevel(id) {
  const result = parseLevel(findBuiltIn(id).text)
  if (!result.ok) throw new Error(result.errors.map((e) => e.message).join('\n'))
  return result.level
}

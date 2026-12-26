// Levels ready to play: checked, and with their routes worked out, without freezing the page.
import { BUILT_IN, findBuiltIn } from '../level/levels/index.js'
import { keepNavGraph } from '../level/navgraph.js'
import { parseLevel } from '../level/validate.js'

const builtIn = new Map() // id -> promise of the level

// Like parseLevel, but in the background.
function check(text) {
  return new Promise((resolve) => {
    let worker = null
    const finish = (result) => {
      worker?.terminate()
      resolve(result)
    }
    const here = () => finish(parseLevel(text)) // slower to look at, but the same answer
    try {
      worker = new Worker(new URL('./levelWorker.js', import.meta.url), { type: 'module' })
      worker.onerror = here
      worker.onmessage = ({ data: { result, graph } }) => {
        if (result.ok) keepNavGraph(result.level, graph)
        finish(result)
      }
      worker.postMessage(text)
    } catch {
      here()
    }
  })
}

// Each is checked once, starting when it is chosen or the menu opens. Everything worked out for a level is kept for as
// long as the same object is used, so later rounds start at once.
export function loadBuiltIn(wanted) {
  const { id, text } = findBuiltIn(wanted)
  if (!builtIn.has(id)) {
    builtIn.set(id, check(text).then((result) => {
      if (!result.ok) throw new Error(result.errors.map((e) => e.message).join('\n'))
      return result.level
    }))
  }
  return builtIn.get(id)
}

// A level from another player: usually a built-in one, which need not be checked again.
export async function checkLevel(text) {
  if (typeof text !== 'string') return parseLevel(text)
  // Only to choose which to compare it with. The comparison is what counts.
  const like = BUILT_IN.find(({ id }) => text.includes(`"id":"${id}"`))
  const level = like && await loadBuiltIn(like.id)
  return level && text === JSON.stringify(level) ? { ok: true, errors: [], level } : check(text)
}

// Runs the level check on another thread: finding every route takes seconds on a phone.
import { getNavGraph } from '../level/navgraph.js'
import { parseLevel } from '../level/validate.js'

self.onmessage = ({ data }) => {
  const result = parseLevel(data)
  self.postMessage({ result, graph: result.ok ? getNavGraph(result.level) : null })
}

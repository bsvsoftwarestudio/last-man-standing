// What the scripts that draw with the game's own art share: a page in an installed browser that can load the source.
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, normalize } from 'node:path'
import { finish, run, send } from './browser.js'

export const root = new URL('../', import.meta.url)
const TYPES = { '.js': 'text/javascript', '.json': 'application/json' }

const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replaceAll('\\', '/')
  if (path === '/') return response.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>Pictures</title>')
  try {
    if (!path.startsWith('/src/')) throw new Error('Only the source')
    const file = readFileSync(new URL(`.${path}`, root))
    response.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(file)
  } catch {
    response.writeHead(404).end()
  }
})
await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve) })
await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` })
await new Promise((resolve) => { setTimeout(resolve, 500) })

// Runs a function in the page, which can only use what it is given, and returns its result.
export const inPage = (work, given) => run(`(${work})(${JSON.stringify(given)})`)

export async function done() {
  server.close()
  await finish()
}

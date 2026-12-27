// Runs an installed Edge or Chrome without a window, for the scripts that make pictures.
// Set BROWSER to the program's path if it is not found by itself.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const browser = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((path) => path && existsSync(path))
if (!browser) throw new Error('No Edge or Chrome found. Set BROWSER to its path.')

const profile = mkdtempSync(join(tmpdir(), 'pictures-'))
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function retry(attempt) {
  for (let i = 0; i < 50; i++) {
    const result = await attempt().catch(() => null)
    if (result) return result
    await wait(200)
  }
  throw new Error('The browser did not answer.')
}

const program = spawn(browser, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--guest', 'about:blank'], { stdio: 'ignore' })
// As a guest, so that no page about somebody's account opens over ours.
// The browser writes the port it chose here.
const port = await retry(async () => readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0])
const page = await retry(async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page' && t.url === 'about:blank'))
const socket = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((resolve) => { socket.onopen = resolve })
const answers = new Map()
socket.onmessage = ({ data }) => {
  const { id, result } = JSON.parse(data)
  answers.get(id)?.(result)
}
export const send = (method, params = {}) => new Promise((resolve) => {
  const id = answers.size + 1
  answers.set(id, resolve)
  socket.send(JSON.stringify({ id, method, params }))
})

// Runs code in the page and returns what it comes to, waiting for a promise.
export async function run(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
  return result.value
}

// Call at the very end: it also ends the script.
export async function finish() {
  const closed = new Promise((resolve) => program.once('exit', resolve))
  send('Browser.close')
  await Promise.race([closed, wait(3000)])
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  } catch {
    // Still in use; the system clears its temporary folder.
  }
  process.exit()
}

// Turns icon.svg into the PNG icons, using an installed Edge or Chrome. Run: npm run icons
// Set BROWSER to the program's path if it is not found by itself.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

const svg = readFileSync(new URL('./icon.svg', import.meta.url), 'utf8')
const profile = mkdtempSync(join(tmpdir(), 'icons-'))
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
const send = (method, params = {}) => new Promise((resolve) => {
  const id = answers.size + 1
  answers.set(id, resolve)
  socket.send(JSON.stringify({ id, method, params }))
})

// round: rounded corners, see-through outside. zoom: below 1 leaves room around the soldier,
// for devices that cut icons into shapes of their own.
async function save(name, size, { round = false, zoom = 1 }) {
  const art = svg.replace('<g id="art"', `<g id="art" transform="translate(256 256) scale(${zoom}) translate(-256 -256)"`)
  const html = `<style>html,body{margin:0;overflow:hidden}svg{display:block;width:${size}px;height:${size}px;${round ? 'border-radius:21%' : ''}}</style>${art}`
  await send('Emulation.setDeviceMetricsOverride', { width: size, height: size, deviceScaleFactor: 1, mobile: false })
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
  await send('Runtime.evaluate', { expression: `document.documentElement.innerHTML = ${JSON.stringify(html)}` })
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(new URL(`../public/icons/${name}`, import.meta.url), Buffer.from(data, 'base64'))
}

await save('icon-192.png', 192, { round: true })
await save('icon-512.png', 512, { round: true })
await save('icon-maskable-512.png', 512, { zoom: 0.8 })
await save('apple-touch-icon.png', 180, { zoom: 0.94 })

const closed = new Promise((resolve) => program.once('exit', resolve))
send('Browser.close')
await Promise.race([closed, wait(3000)])
try {
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
} catch {
  // Still in use; the system clears its temporary folder.
}
process.exit()

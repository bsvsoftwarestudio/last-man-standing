// Turns icon.svg into the PNG icons, using an installed Edge or Chrome. Run: npm run icons
import { readFileSync, writeFileSync } from 'node:fs'
import { finish, send } from './browser.js'

const svg = readFileSync(new URL('./icon.svg', import.meta.url), 'utf8')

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

await finish()

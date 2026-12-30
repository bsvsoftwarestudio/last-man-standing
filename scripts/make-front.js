// Draws the pictures of the front page, with the game's own soldiers, weapons and scenery.
// Uses an installed Edge or Chrome. Run after changing how those look: npm run front
import { mkdirSync, writeFileSync } from 'node:fs'
import { done, inPage, root } from './pictures.js'

// Runs in the page. The scene fills the screen behind everything; the team stands in front of it, wherever there is room.
async function draw() {
  const load = (path) => import(`/src/${path}`)
  const [{ LOOKS }, { loadBuiltInLevel }, { getGeometry }, { drawSoldier }] = await Promise.all(
    ['game/themes.js', 'level/levels/index.js', 'sim/collision.js', 'game/characterArt.js'].map(load))
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  const look = LOOKS.retro

  const scene = canvas(1920, 1080)
  const back = scene.getContext('2d')
  back.translate(0, -150) // the sun is behind the team, to the right of the title
  back.scale(1.32, 1.32)
  look.backdrop(back, getGeometry(loadBuiltInLevel('retro')))

  const team = canvas(1570, 900)
  const ctx = team.getContext('2d')
  const FLOOR = 790
  // x and y: where they stand; size: times as large as in the game; back: not as brightly lit.
  const soldier = ({ x, y = FLOOR, size, left, back, turn = 0, ...who }) => {
    const small = canvas(1570, 900)
    const c = small.getContext('2d')
    c.translate(x, y)
    c.scale(left ? -size : size, size)
    c.rotate(turn)
    drawSoldier(c, who)
    ctx.save()
    // Light from the sun behind them, all around the edges.
    ctx.shadowColor = back ? 'rgba(255,120,170,0.75)' : 'rgba(255,190,110,0.9)'
    ctx.shadowBlur = back ? 16 : 22
    if (back) ctx.filter = 'brightness(0.72) saturate(0.9)'
    ctx.drawImage(small, 0, 0)
    ctx.restore()
  }
  const ledge = (x, y, size, w) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    look.floor(ctx, { x: 0, y: 0, w, h: 22 })
    ctx.restore()
  }
  // Nobody may hide the face of somebody else: one on a ledge, one in the air, and one lying down behind the two in front.
  ledge(120, FLOOR, 2.6, 512)
  ledge(208, 352, 1.5, 158)
  soldier({ x: 338, y: 352, size: 6, left: true, back: true, gun: 'bazooka', color: '#4fd67a' })
  soldier({ x: 1262, y: 372, size: 5.8, back: true, turn: -0.12, stance: 'jump', gun: 'stab', color: '#ffd23f' })
  soldier({ x: 1137, size: 8, back: true, stance: 'prone', ahead: 6, gun: 'sniper', color: '#c77dff' })
  soldier({ x: 560, size: 10.6, left: true, stance: 'run0_8', gun: 'machineGun', color: '#4da3ff' })
  soldier({ x: 860, size: 11.4, stance: 'run0_7', gun: 'shotgun', color: '#ff5d5d' })
  return { scene: scene.toDataURL('image/webp', 0.8), team: team.toDataURL('image/webp', 0.86) }
}

mkdirSync(new URL('public/front/', root), { recursive: true })
const pictures = await inPage(draw)
for (const name of ['scene', 'team']) {
  const data = Buffer.from(pictures[name].split(',')[1], 'base64')
  writeFileSync(new URL(`public/front/${name}.webp`, root), data)
  console.log(`public/front/${name}.webp ${Math.round(data.length / 1024)} kB`)
}
await done()

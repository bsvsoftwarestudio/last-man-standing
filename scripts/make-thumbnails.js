// Draws a small picture of every built-in arena for the arena picker, with the game's own art.
// Uses an installed Edge or Chrome. Run after adding or changing an arena: npm run thumbnails
import { mkdirSync, writeFileSync } from 'node:fs'
import { done, inPage, root } from './pictures.js'

// Runs in the page.
async function draw(size) {
  const load = (path) => import(`/src/${path}`)
  const [{ BUILT_IN, loadBuiltInLevel }, { getGeometry }, { liftY }, art] = await Promise.all(
    ['level/levels/index.js', 'sim/collision.js', 'sim/movers.js', 'game/arenaArt.js'].map(load))
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  return BUILT_IN.map(({ id }) => {
    const level = loadBuiltInLevel(id)
    const geom = getGeometry(level)
    const large = canvas(1920, 1080)
    const ctx = large.getContext('2d')
    const at = (x, y, paint) => {
      ctx.save()
      ctx.translate(x, y)
      paint()
      ctx.restore()
    }
    art.drawArena(ctx, geom, level.theme)
    for (const lift of geom.lifts) at(lift.x - art.LIFT_SIDE, liftY(lift, 0) - art.LIFT_TOP, () => art.drawLift(ctx, lift.w, level.theme))
    for (const door of geom.doors) if (!door.open) at(door.x, door.y, () => art.drawDoor(ctx, door.h, level.theme))
    // In two halvings, which keeps thin lines better than one step.
    const middle = canvas(size.w * 2, size.h * 2)
    const small = canvas(size.w, size.h)
    for (const [from, to] of [[large, middle], [middle, small]]) {
      const c = to.getContext('2d')
      c.imageSmoothingQuality = 'high'
      c.drawImage(from, 0, 0, to.width, to.height)
    }
    return { id, data: small.toDataURL('image/webp', 0.82).split(',')[1] }
  })
}

mkdirSync(new URL('public/arenas/', root), { recursive: true })
for (const { id, data } of await inPage(draw, { w: 480, h: 270 })) {
  writeFileSync(new URL(`public/arenas/${id}.webp`, root), Buffer.from(data, 'base64'))
  console.log(`public/arenas/${id}.webp`)
}
await done()

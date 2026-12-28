// Short-lived things that only please the eye: flashes, smoke, spent cases, falling bodies and blood.
// Nothing here is part of the rules, so it may differ from one player's screen to the next.
import { CONFIG } from '../config.js'
import { slopeY } from '../sim/collision.js'
import { FRAME } from './characterArt.js'

const { width: W, height: H } = CONFIG.world
const STAIN_LIFE = 12000 // ms that blood stays on the ground
const STAIN_FADE = 3500 // the last part of that, in which it fades away
// How much blood: drops for a hit (and more for each point of damage) and when somebody is knocked out,
// and how many stains there may be at once.
const BLOOD = {
  some: { hit: 5, perDamage: 0.2, out: 22, stains: 90 },
  lots: { hit: 12, perDamage: 0.5, out: 60, stains: 240 },
}

const random = (low, high) => low + Math.random() * (high - low)

export function createEffects(scene, geom, { blood, depth }) {
  const amount = BLOOD[blood] // undefined for none
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const emitter = (image, config, at = depth.effect) => scene.add.particles(0, 0, image, { emitting: false, ...config }).setDepth(at)

  const smoke = emitter('puff', { lifespan: { min: 500, max: 1100 }, speed: { min: 8, max: 70 }, gravityY: -50, rotate: { min: 0, max: 360 }, scale: { start: 0.45, end: 1.5 }, alpha: { start: 0.55, end: 0 }, tint: 0x4a4650 })
  const wisps = emitter('puff', { lifespan: 420, speed: { min: 4, max: 24 }, gravityY: -40, scale: { start: 0.1, end: 0.38 }, alpha: { start: 0.35, end: 0 }, tint: 0xc9ccd4 })
  const dust = emitter('puff', { lifespan: 380, speedX: { min: -50, max: 50 }, speedY: { min: -16, max: 0 }, scale: { start: 0.1, end: 0.34 }, alpha: { start: 0.4, end: 0 }, tint: 0xc4baa8 }, depth.shadow)
  const fire = emitter('puff', { lifespan: { min: 180, max: 460 }, speed: { min: 30, max: 260 }, scale: { start: 1.1, end: 0.2 }, alpha: { start: 0.95, end: 0 }, tint: [0xfff0b8, 0xffb040, 0xff6a20], blendMode: 'ADD' })
  const sparks = emitter('spark', { lifespan: { min: 180, max: 420 }, speed: { min: 40, max: 230 }, gravityY: 500, scale: { start: 0.7, end: 0 } })
  const debris = emitter('spark', { lifespan: { min: 400, max: 900 }, speed: { min: 120, max: 420 }, gravityY: 900, scale: { start: 0.55, end: 0.15 }, tint: 0x2a2226 })
  const sprays = emitter('puff', { lifespan: 260, speed: { min: 10, max: 60 }, scale: { start: 0.12, end: 0.5 }, alpha: { start: 0.5, end: 0 }, tint: 0x8a1015 })
  // Spent cases fly out backwards: one emitter for each way of facing.
  const caseSize = 6 / scene.textures.getFrame('shell').width
  const [casesLeft, casesRight] = [[-90, -30], [30, 90]].map(([min, max]) => emitter('shell', {
    lifespan: 520, speedX: { min, max }, speedY: { min: -190, max: -120 }, gravityY: 900, rotate: { start: 0, end: 700 }, alpha: { start: 1, end: 0.3 }, scale: caseSize,
  }, depth.bullet))

  let drops = []
  let stains = []
  let turn = 0

  // The still surface at x that something moving down from y0 to y1 lands on, or null.
  function landing(x, y0, y1) {
    if (x < 0 || x > W) return null
    let best = null
    const consider = (y, s, slope) => {
      if (y >= y0 - 1 && y <= y1 && (!best || y < best.y)) best = { y, low: s.x, high: s.x + s.w, slope }
    }
    for (const s of geom.solids) if (x >= s.x && x <= s.x + s.w) consider(s.y, s)
    for (const s of geom.slopes) {
      const y = slopeY(s, x)
      if (y !== null) consider(y, s, s)
    }
    return best
  }

  const buried = (x, y) => geom.solids.some((s) => x > s.x && x < s.x + s.w && y > s.y + 2 && y < s.y + s.h)

  function stain(x, y, size, { low, high, slope }) {
    if (slope?.type === 'escalator') return // the steps carry it off
    const half = 15 * size
    if (high - low < half * 2) return
    turn = (turn + 1) % 3
    const image = scene.add.image(Math.max(low + half, Math.min(high - half, x)), y, `stain${turn}`)
      .setOrigin(0.5, 0.42).setFlipX(Math.random() < 0.5).setDepth(depth.stain)
    const wide = slope ? 0.5 : 1
    const full = { x: (size * 30 * wide) / image.width, y: (Math.min(1, 0.45 + size * 0.45) * 12) / image.height }
    image.setScale(full.x * 0.4, full.y)
    stains.push({ image, age: 0, full })
    if (stains.length > amount.stains) stains.shift().image.destroy()
  }

  // way: -1 or 1 for a push to that side, 0 for all around.
  function bleed(x, y, count, way) {
    for (let i = 0; i < count; i++) {
      const image = scene.add.image(x, y, 'drop').setDepth(depth.effect)
      const size = random(0.2, 0.62)
      drops.push({
        image, x, y, size, unit: 8 / image.width,
        vx: way ? way * random(0.3, 5.2) : random(-3.4, 3.4), vy: random(-4.6, 0.8),
      })
    }
    if (count > 10) sprays.explode(Math.min(10, count / 4), x, y)
  }

  function moveBlood(delta) {
    const steps = delta / (1000 / 60)
    drops = drops.filter((d) => {
      const from = d.y
      d.vy = Math.min(12, d.vy + 0.32 * steps)
      d.x += d.vx * steps
      d.y += d.vy * steps
      const floor = d.vy > 0 ? landing(d.x, from, d.y) : null
      if (floor) stain(d.x, floor.y, d.size * random(0.7, 1.5), floor)
      if (floor || d.y > H || buried(d.x, d.y)) {
        d.image.destroy()
        return false
      }
      // Stretched along its path
      const speed = Math.hypot(d.vx, d.vy)
      d.image.setPosition(d.x, d.y).setRotation(Math.atan2(d.vy, d.vx)).setScale(d.unit * d.size * (1 + speed * 0.13), d.unit * d.size)
      return true
    })
    stains = stains.filter((s) => {
      s.age += delta
      const spread = Math.min(1, 0.4 + s.age / 350)
      s.image.setScale(s.full.x * spread, s.full.y).setAlpha(Math.min(1, (STAIN_LIFE - s.age) / STAIN_FADE) * 0.92)
      if (s.age < STAIN_LIFE) return true
      s.image.destroy()
      return false
    })
  }

  const burst = (x, y, tint, count) => {
    sparks.setParticleTint(tint)
    sparks.explode(count, x, y)
  }

  return {
    burst,
    update(delta) {
      if (amount) moveBlood(delta)
    },

    shot(x, y, facing, gun) {
      const big = { shotgun: 1.35, bazooka: 1.3, sniper: 1.25, machineGun: 1 }[gun] ?? 0.8
      const flash = scene.add.image(x, y, 'muzzle').setOrigin(facing > 0 ? 0.05 : 0.95, 0.5).setFlipX(facing < 0).setDepth(depth.effect).setBlendMode('ADD')
      flash.setScale(((34 / flash.width) * big * random(0.75, 1.05))).setFlipY(Math.random() < 0.5)
      const light = scene.add.image(x + facing * 8, y, 'glow').setTint(0xffc060).setScale(0.9 * big).setAlpha(0.6).setDepth(depth.effect).setBlendMode('ADD')
      scene.tweens.add({ targets: [flash, light], alpha: 0, duration: 75, onComplete: () => { flash.destroy(); light.destroy() } })
      wisps.explode({ shotgun: 5, sniper: 4, bazooka: 5 }[gun] ?? 1, x + facing * 5, y)
      if (gun === 'bazooka') { // it blows out of the back, and there is no spent case
        smoke.explode(5, x - facing * 62, y)
        fire.explode(5, x - facing * 58, y)
        return
      }
      ;(facing > 0 ? casesLeft : casesRight).explode(1, x - facing * 22, y - 2)
    },

    // Behind a rocket
    trail(x, y) { wisps.explode(1, x, y + random(-2, 2)) },

    slash(x, y, facing) {
      const image = scene.add.image(x, y, 'slash').setFlipX(facing < 0).setDepth(depth.effect)
      const unit = 34 / image.width
      image.setScale(unit * 0.7)
      scene.tweens.add({ targets: image, x: x + facing * 9, scale: unit, alpha: 0, duration: 170, ease: 'Quad.easeOut', onComplete: () => image.destroy() })
    },

    land(x, y) { dust.explode(6, x, y - 2) },

    // way: where the bullet was going, or 0.
    hit(x, y, damage, way) {
      if (!amount) return burst(x, y, 0xff8a7a, 8)
      bleed(x, y, Math.round(amount.hit + damage * amount.perDamage), way)
    },

    impact(x, y) {
      burst(x, y, 0xffd98a, 6)
      wisps.explode(2, x, y)
    },

    explode(x, y) {
      const light = scene.add.image(x, y - 10, 'glow').setTint(0xffc070).setScale(3.4).setDepth(depth.effect).setBlendMode('ADD')
      scene.tweens.add({ targets: light, alpha: 0, scale: 2, duration: 260, onComplete: () => light.destroy() })
      smoke.explode(16, x, y - 12)
      fire.explode(24, x, y - 12)
      debris.explode(16, x, y - 6)
      burst(x, y - 8, 0xffc060, 26)
      // The ring grows to the size of the blast.
      const ring = scene.add.circle(x, y, CONFIG.grenade.radius, 0xffb648, 0.1).setStrokeStyle(2.5, 0xffe9b0, 0.8).setScale(0.12).setDepth(depth.effect)
      scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 300, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() })
      if (!calm) scene.cameras.main.shake(170, 0.0025)
    },

    crash(x, y) {
      burst(x, y, 0xc9c2b4, 12)
      dust.explode(12, x, y)
    },

    // Whoever is knocked out falls over backwards and fades. `prone` were lying down already.
    out({ x, y, facing, prone, texture, color }) {
      const under = landing(x, y, H)
      const ground = under?.y ?? H
      const flip = facing < 0
      const body = scene.add.sprite(x, y, texture, prone ? 'crawl0' : 'idle0_0').setFlipX(flip).setScale(1 / FRAME.scale)
        .setOrigin(flip ? 1 - FRAME.footX / FRAME.w : FRAME.footX / FRAME.w, FRAME.footY / FRAME.h).setDepth(depth.shadow)
      const fall = Math.min(600, Math.sqrt(Math.max(0, ground - y)) * 45)
      // Lying on its back, half its thickness is below the line from head to foot.
      scene.tweens.add({ targets: body, y: ground - (prone ? 0 : 7), duration: Math.max(380, fall), ease: 'Quad.easeIn' })
      if (!prone) scene.tweens.add({ targets: body, angle: -facing * 90, x: x + facing * 12, duration: 380, ease: 'Quad.easeIn' })
      scene.tweens.add({ targets: body, alpha: 0, delay: 1500, duration: 700, onComplete: () => body.destroy() })
      burst(x, y - 20, color, 18)
      if (!amount) return
      bleed(x, y - 26, amount.out, 0)
      // A pool under the body
      scene.time.delayedCall(450, () => { if (under) stain(x - facing * 14, ground, blood === 'lots' ? 1.7 : 1.1, under) })
    },
  }
}

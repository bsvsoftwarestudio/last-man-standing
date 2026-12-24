// Draws the state. It never decides anything: hits, health and pickups all come from the simulation.
import Phaser from 'phaser'
import { CONFIG } from '../config.js'
import { getGeometry, slopeY } from '../sim/collision.js'
import { escalatorDx, liftY } from '../sim/movers.js'
import { drawArena, drawDoor, drawLift, LIFT_EXTRA, LIFT_TOP, PARTS } from './arenaArt.js'
import { createCharacterTexture, FRAME, RUN_FRAMES } from './characterArt.js'
import { playSound } from './sounds.js'

const { width: W, height: H } = CONFIG.world
const DEPTH = { arena: 0, steps: 1, lift: 2, door: 3, ammo: 4, shadow: 5, player: 6, you: 7, bullet: 8, effect: 9, label: 10 }
const lerp = (a, b, t) => a + (b - a) * t

export class ArenaScene extends Phaser.Scene {
  constructor() {
    super('arena')
  }

  init({ session }) {
    this.session = session
  }

  create() {
    const { state } = this.session
    this.geom = getGeometry(state.level)
    this.makeTextures()
    this.add.image(0, 0, 'arena').setOrigin(0).setDepth(DEPTH.arena)

    this.steps = this.geom.slopes.filter((s) => s.type === 'escalator').flatMap((slope) => {
      const count = Math.max(2, Math.round(slope.w / 15))
      return Array.from({ length: count }, (_, i) => ({
        slope, offset: (i / count) * slope.w, image: this.add.image(0, 0, 'step').setOrigin(0.5, 0).setDepth(DEPTH.steps),
      }))
    })
    this.lifts = this.geom.lifts.map((lift, i) => ({
      lift, image: this.add.image(lift.x, 0, `lift${i}`).setOrigin(0).setDepth(DEPTH.lift),
    }))
    this.doors = this.geom.doors.map((door, i) => {
      this.add.rectangle(door.x + door.w / 2, door.y + door.h / 2, door.w + 6, door.h, 0x0a0f1e, 0.35).setDepth(DEPTH.steps)
      return {
        image: this.add.image(door.x, door.y, `door${i}`).setOrigin(0).setDepth(DEPTH.door),
        open: state.doors[i] ? 1 : 0,
      }
    })
    this.players = new Map(state.players.map((p) => [p.id, this.makePlayer(p)]))
    this.bullets = new Map()
    this.pickups = new Map()
    this.sparks = this.add.particles(0, 0, 'spark', {
      emitting: false, lifespan: 380, speed: { min: 40, max: 220 }, gravityY: 500, scale: { start: 0.9, end: 0 },
    }).setDepth(DEPTH.effect)
    this.draw(0)
  }

  // Draws onto a canvas once and keeps the result as a texture.
  canvas(key, w, h, scale, draw) {
    if (this.textures.exists(key)) this.textures.remove(key)
    const texture = this.textures.createCanvas(key, Math.ceil(w * scale), Math.ceil(h * scale))
    const ctx = texture.getContext()
    ctx.scale(scale, scale)
    draw(ctx)
    texture.refresh()
  }

  makeTextures() {
    this.canvas('arena', W, H, 1, (c) => drawArena(c, this.geom))
    for (const [name, [w, h, draw]] of Object.entries(PARTS)) {
      if (!this.textures.exists(name)) this.canvas(name, w, h, 1, draw)
    }
    this.geom.lifts.forEach((l, i) => this.canvas(`lift${i}`, l.w + LIFT_EXTRA.w, LIFT_EXTRA.h, 1, (c) => drawLift(c, l.w)))
    this.geom.doors.forEach((d, i) => this.canvas(`door${i}`, d.w + 6, d.h, 1, (c) => drawDoor(c, d.h)))
    for (const p of this.session.state.players) createCharacterTexture(this, `player${p.color}`, p.color)
  }

  makePlayer(p) {
    const you = p.id === this.session.transport.playerId
    const label = this.add.text(0, 0, p.name, {
      fontFamily: 'system-ui, sans-serif', fontSize: '14px', fontStyle: 'bold',
      color: you ? '#ffffff' : p.color, stroke: '#0b1020', strokeThickness: 4,
    }).setOrigin(0.5, 1).setDepth(DEPTH.label).setResolution(2)
    return {
      sprite: this.add.sprite(0, 0, `player${p.color}`, 'idle0').setScale(1 / FRAME.scale)
        .setOrigin(FRAME.footX / FRAME.w, FRAME.footY / FRAME.h).setDepth(you ? DEPTH.you : DEPTH.player),
      shadow: this.add.image(0, 0, 'shadow').setDepth(DEPTH.shadow),
      label,
      barBack: this.add.rectangle(0, 0, 30, 5, 0x0b1020, 0.85).setDepth(DEPTH.label),
      bar: this.add.rectangle(0, 0, 28, 3, 0x5be37d).setOrigin(0, 0.5).setDepth(DEPTH.label),
      marker: you ? this.add.triangle(0, 0, 0, 0, 12, 0, 6, 7, 0xffffff).setDepth(DEPTH.label) : null,
      stride: 0,
    }
  }

  update(_, delta) {
    this.session.update(delta)
    this.draw(this.session.paused ? 0 : delta)
  }

  draw(delta) {
    const { state, alpha } = this.session
    const time = state.tick - 1 + alpha

    for (const { lift, image } of this.lifts) {
      image.y = lerp(liftY(lift, state.tick - 1), liftY(lift, state.tick), alpha) - LIFT_TOP
    }
    for (const { slope, offset, image } of this.steps) {
      const along = (((offset + time * escalatorDx(slope)) % slope.w) + slope.w) % slope.w
      image.setPosition(slope.x + along, slopeY(slope, slope.x + along) - 2)
      image.alpha = Math.min(1, along / 10, (slope.w - along) / 10)
    }
    this.doors.forEach((door, i) => {
      const target = state.doors[i] ? 1 : 0
      door.open += Math.max(-1, Math.min(1, target - door.open)) * Math.min(1, delta / 70)
      // An open door slides up into the floor above.
      door.image.setCrop(0, door.image.height * door.open, door.image.width, door.image.height * (1 - door.open))
      door.image.y = this.geom.doors[i].y - door.image.height * door.open
    })
    for (const p of state.players) this.drawPlayer(p, alpha, delta, time)
    this.drawBullets(state, alpha)
    this.drawPickups(state, time)
  }

  drawPlayer(p, alpha, delta, time) {
    const view = this.players.get(p.id)
    const parts = [view.sprite, view.shadow, view.label, view.barBack, view.bar, view.marker]
    for (const part of parts) part?.setVisible(p.alive)
    if (!p.alive) return
    const before = this.session.previous.get(p.id) ?? p
    const x = lerp(before.x, p.x, alpha)
    const y = lerp(before.y, p.y, alpha)

    let frame
    if (!p.grounded) frame = p.vy < 0 ? 'jump' : 'fall'
    else if (Math.abs(p.vx) > 0.4) {
      view.stride += (Math.abs(p.vx) * delta) / 16.7 / 7
      frame = `run${Math.floor(view.stride) % RUN_FRAMES}`
    } else frame = Math.floor(time / 32) % 2 ? 'idle1' : 'idle0'

    // The feet are off-centre in the frame, so mirroring needs a mirrored origin.
    const flip = p.facing < 0
    view.sprite.setFrame(frame, false, false).setFlipX(flip)
      .setOrigin(flip ? 1 - FRAME.footX / FRAME.w : FRAME.footX / FRAME.w, FRAME.footY / FRAME.h)
      .setPosition(x, y)

    const ground = this.groundBelow(x, y)
    view.shadow.setPosition(x + 2, ground).setAlpha(Math.max(0, 1 - (ground - y) / 160))
    view.label.setPosition(x, y - 47)
    view.barBack.setPosition(x, y - 43)
    view.bar.setPosition(x - 14, y - 43)
    view.bar.width = (28 * p.health) / CONFIG.health.start
    view.bar.setFillStyle(p.health > 60 ? 0x5be37d : p.health > 30 ? 0xffc145 : 0xff5050)
    view.marker?.setPosition(x, y - 70 + Math.sin(time / 12) * 2)
  }

  groundBelow(x, y) {
    let best = H
    for (const s of this.geom.solids) if (x >= s.x && x <= s.x + s.w && s.y >= y - 1 && s.y < best) best = s.y
    for (const s of this.geom.slopes) {
      const top = slopeY(s, x)
      if (top !== null && top >= y - 2 && top < best) best = top
    }
    for (const { lift, image } of this.lifts) {
      const top = image.y + LIFT_TOP
      if (x >= lift.x && x <= lift.x + lift.w && top >= y - 3 && top < best) best = top
    }
    return best
  }

  // Keeps one image per item in `list`, adding and removing as they come and go.
  sync(views, list, create, place) {
    const ids = new Set()
    for (const item of list) {
      ids.add(item.id)
      if (!views.has(item.id)) views.set(item.id, create(item))
      place(views.get(item.id), item)
    }
    for (const [id, view] of views) {
      if (ids.has(id)) continue
      view.destroy()
      views.delete(id)
    }
  }

  drawBullets(state, alpha) {
    this.sync(this.bullets, state.bullets,
      (b) => this.add.image(0, 0, 'bullet').setOrigin(0.8, 0.5).setFlipX(b.vx < 0).setDepth(DEPTH.bullet),
      (view, b) => view.setPosition(b.x - b.vx * (1 - alpha), b.y))
  }

  drawPickups(state, time) {
    this.sync(this.pickups, state.pickups,
      () => this.add.image(0, 0, 'ammo').setOrigin(0.45, 1).setDepth(DEPTH.ammo),
      (view, p) => {
        const point = this.geom.ammoPoints[p.point]
        view.setPosition(point.x, point.y - 4 + Math.sin(time / 14) * 3)
      })
  }

  onEvents(events) {
    const you = this.session.transport.playerId
    const find = (id) => this.session.state.players.find((p) => p.id === id)
    for (const e of events) {
      const at = e.x === undefined && e.playerId ? find(e.playerId) : e
      const x = e.type === 'door' ? this.geom.doors[e.door].x : at?.x ?? W / 2
      const place = { x: x / W, gain: e.playerId === you ? 1 : 0.55 }
      if (e.type === 'jump' || e.type === 'land' || e.type === 'empty') {
        if (e.playerId === you) playSound(e.type, place)
      } else if (e.type === 'shot') {
        playSound('shot', place)
        const p = find(e.playerId)
        this.flash(p.x + p.facing * 21, p.y - CONFIG.gun.bulletHeight)
      } else if (e.type === 'hit') {
        playSound('hit', { ...place, gain: e.playerId === you || e.by === you ? 1 : 0.5 })
        this.burst(e.x, e.y, 0xff8a7a, 8)
        this.floatText(e.x, e.y - 24, `-${CONFIG.health.hitDamage}`, '#ff8a7a')
      } else if (e.type === 'impact') {
        playSound('impact', place)
        this.burst(e.x, e.y, 0xffd98a, 5)
      } else if (e.type === 'pickup') {
        playSound('pickup', place)
        this.floatText(e.x, e.y - 34, `+${CONFIG.ammo.amount}`, '#a6f08a')
      } else if (e.type === 'eliminated') {
        playSound('eliminated', place)
        this.burst(e.x, e.y - 18, Phaser.Display.Color.HexStringToColor(find(e.playerId).color).color, 30)
      } else if (e.type === 'door') playSound('door', place)
      else if (e.type === 'over') playSound(e.winnerId === you ? 'win' : 'lose')
    }
  }

  burst(x, y, tint, count) {
    this.sparks.setParticleTint(tint)
    this.sparks.explode(count, x, y)
  }

  flash(x, y) {
    const image = this.add.image(x, y, 'spark').setScale(2).setTint(0xffe08a).setDepth(DEPTH.effect)
    this.tweens.add({ targets: image, scale: 0.3, alpha: 0, duration: 90, onComplete: () => image.destroy() })
  }

  floatText(x, y, text, color) {
    const label = this.add.text(x, y, text, {
      fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: 'bold', color, stroke: '#0b1020', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(DEPTH.label)
    this.tweens.add({ targets: label, y: y - 28, alpha: 0, duration: 700, onComplete: () => label.destroy() })
  }
}

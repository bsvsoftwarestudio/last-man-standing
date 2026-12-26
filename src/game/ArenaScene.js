// Draws the state. It never decides anything: hits, health and pickups all come from the simulation.
import Phaser from 'phaser'
import { CONFIG } from '../config.js'
import { bodyHeight, getGeometry, muzzleHeight, slopeY } from '../sim/collision.js'
import { weapon } from '../sim/combat.js'
import { escalatorDx, liftMove, liftY } from '../sim/movers.js'
import { hazardNow } from '../sim/hazards.js'
import { drawArena, drawDoor, drawLift, LIFT_EXTRA, LIFT_TOP, PARTS } from './arenaArt.js'
import { CRAWL_FRAMES, createCharacterTexture, FRAME, limpLevel, RUN_FRAMES } from './characterArt.js'
import { drawHazards } from './hazardArt.js'
import { playSound } from './sounds.js'
import { LOOKS } from './themes.js'
import { frameArena, MARGIN, view } from './view.js'

const { width: W, height: H } = CONFIG.world
const DEPTH = { arena: 0, steps: 1, lift: 2, door: 3, ammo: 4, shadow: 5, player: 6, you: 7, bullet: 8, effect: 9, label: 10 }

const ITEMS = {
  ammo: { image: 'ammo', color: '#a6f08a', text: (n) => `+${n}` },
  health: { image: 'health', color: '#ffffff', text: (n) => `+${n} health` },
  grenade: { image: 'grenadeBox', color: '#ffd866', text: (n) => `+${n} grenade${n === 1 ? '' : 's'}` },
  machineGun: { image: 'machineGun', color: '#ffb648', text: () => 'Machine gun!', label: 'MACHINE GUN' },
  shotgun: { image: 'shotgun', color: '#ff7a5c', text: () => 'Shotgun!', label: 'SHOTGUN' },
}

const PORTAL_COLORS = [0xa77bff, 0x35e0c8, 0xff9a4a, 0x5fa8ff, 0xff6fae, 0xc6e84f, 0xffd84a, 0xff6b5c] // by pair

const ARENA_SCALE = view.touch ? 1.5 : 1 // the camera comes closer on a touch screen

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
    this.add.image(0, 0, 'arena').setOrigin(0).setDepth(DEPTH.arena).setScale(1 / ARENA_SCALE)
    if (view.touch) this.drawSurround()
    this.look = null // where the camera is looking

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
        lamp: this.add.circle(door.x + door.w / 2, door.y + door.h - 52, 4, 0xff3b30).setStrokeStyle(1.5, 0x0b1020).setDepth(DEPTH.door),
        open: state.doors[i] ? 1 : 0,
      }
    })
    this.portals = this.geom.portals.map((p) => this.makePortal(p))
    this.hazards = state.hazards ? this.add.graphics().setDepth(DEPTH.ammo) : null
    this.hazardPhases = []
    this.players = new Map(state.players.map((p) => [p.id, this.makePlayer(p)]))
    this.bullets = new Map()
    this.pickups = new Map()
    this.grenades = new Map()
    this.sparks = this.add.particles(0, 0, 'spark', {
      emitting: false, lifespan: 380, speed: { min: 40, max: 220 }, gravityY: 500, scale: { start: 0.9, end: 0 },
    }).setDepth(DEPTH.effect)
    this.draw(0)
  }

  // Solid ground below the arena and walls beside it, which a following camera can see.
  drawSurround() {
    const { below, beside } = MARGIN
    const { earth, line, wall, edge } = LOOKS[this.session.state.level.theme].around
    const g = this.add.graphics().setDepth(DEPTH.label)
    g.fillStyle(earth).fillRect(-beside, H, W + beside * 2, below)
    g.fillStyle(wall).fillRect(-beside, 0, beside, H).fillRect(W, 0, beside, H)
    g.fillStyle(earth)
    for (let y = 0; y < H; y += 36) g.fillRect(-beside, y, beside, 3).fillRect(W, y, beside, 3)
    for (let y = H + 30; y < H + below; y += 36) g.fillStyle(line).fillRect(-beside, y, W + beside * 2, 3)
    g.fillStyle(edge).fillRect(-4, 0, 4, H).fillRect(W, 0, 4, H)
  }

  makePortal({ x, y, pair }) {
    const tint = PORTAL_COLORS[pair - 1]
    const swirls = [1, 0.62].map((size) => this.add.image(0, 0, 'swirl').setTint(size === 1 ? tint : 0xffffff).setScale(size).setAlpha(size === 1 ? 0.95 : 0.4))
    return {
      swirls,
      glow: this.add.image(x, y - 28, 'glow').setTint(tint).setScale(1.3).setDepth(DEPTH.steps),
      // Turned a little away, so the turning circle looks like a doorway.
      door: this.add.container(x, y - 28, [...swirls, this.add.image(0, 0, 'portalRing').setTint(tint)]).setScale(0.44, 0.76).setDepth(DEPTH.door),
    }
  }

  // Where somebody was one step ago, unless they have gone through a portal since.
  before(p) {
    const was = this.session.previous.get(p.id)
    return was && Math.abs(was.x - p.x) < 60 && Math.abs(was.y - p.y) < 60 ? was : p
  }

  // Follows the player, looking a little ahead. Once they are out, follows whoever is left.
  moveCamera(state, delta, alpha) {
    const alive = (id) => state.players.find((p) => p.id === id && p.alive)
    const you = state.players.find((p) => p.id === this.session.transport.playerId)
    const target = (you.alive && you) || alive(this.watching) || alive(you.eliminatedBy) || state.players.find((p) => p.alive) || you
    this.watching = target.id
    const before = this.before(target)
    const goal = {
      x: lerp(before.x, target.x, alpha) + target.facing * 70,
      y: lerp(before.y, target.y, alpha) - 40,
    }
    const ease = this.look ? 1 - Math.exp(-delta / 160) : 1
    this.look = { x: lerp(this.look?.x ?? 0, goal.x, ease), y: lerp(this.look?.y ?? 0, goal.y, ease) }
    const { width, height } = this.scale
    const { zoom, x, y } = frameArena(width, height, this.look.x, this.look.y, view.wide)
    this.cameras.main.setZoom(zoom).centerOn(x, y)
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

  // This takes a while on a phone, so a rematch in the same arena uses it again.
  drawArena(geom, theme) {
    if (this.drawnFor !== geom) this.canvas('arena', W, H, ARENA_SCALE, (c) => drawArena(c, geom, theme))
    this.drawnFor = geom
  }

  drawAhead(level) {
    this.drawArena(getGeometry(level), level.theme)
  }

  makeTextures() {
    this.drawArena(this.geom, this.session.state.level.theme)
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
    }).setOrigin(0.5, 1).setDepth(DEPTH.label).setResolution(2).setScale(view.touch ? 1.3 : 1)
    return {
      sprite: this.add.sprite(0, 0, `player${p.color}`, 'idle0_0').setScale(1 / FRAME.scale)
        .setOrigin(FRAME.footX / FRAME.w, FRAME.footY / FRAME.h).setDepth(you ? DEPTH.you : DEPTH.player),
      bigGun: this.add.image(0, 0, 'machineGun').setDepth(you ? DEPTH.you : DEPTH.player),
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
      const y = liftY(lift, state.tick) - liftMove(lift, state.tick) * (1 - alpha)
      image.y = y - LIFT_TOP
      // Those of a one-way lift appear at one end and vanish at the other.
      if (lift.loop) image.alpha = Math.max(0, Math.min(1, (y - lift.y) / 16, (lift.y + lift.travel - y) / 8))
    }
    for (const { slope, offset, image } of this.steps) {
      const along = (((offset + time * escalatorDx(slope)) % slope.w) + slope.w) % slope.w
      image.setPosition(slope.x + along, slopeY(slope, slope.x + along) - 2)
      image.alpha = Math.min(1, along / 10, (slope.w - along) / 10)
    }
    for (const { swirls, glow } of this.portals) {
      swirls.forEach((image, i) => image.setRotation((time / 26) * (i ? -1.6 : 1)))
      glow.setAlpha(0.6 + Math.sin(time / 16) * 0.2)
    }
    this.doors.forEach((door, i) => {
      const target = state.doors[i] ? 1 : 0
      door.open += Math.max(-1, Math.min(1, target - door.open)) * Math.min(1, delta / 70)
      // An open door slides up into the floor above.
      door.image.setCrop(0, door.image.height * door.open, door.image.width, door.image.height * (1 - door.open))
      door.image.y = this.geom.doors[i].y - door.image.height * door.open
      // Red while it cannot be opened
      const locked = state.doorLocks[i] > 0
      door.lamp.setVisible(door.open < 0.1).setFillStyle(locked ? 0xff3b30 : 0x5be37d)
      door.image.setTint(locked ? 0x9a8a8a : 0xffffff)
    })
    if (this.hazards) {
      drawHazards(this.hazards, this.geom.hazards, state.level.theme, Math.max(0, time))
      this.hearHazards(state)
    }
    for (const p of state.players) this.drawPlayer(p, alpha, delta, time)
    if (view.touch) this.moveCamera(state, delta, alpha)
    this.drawBullets(state, alpha)
    this.drawPickups(state, time)
    this.drawGrenades(state, alpha)
  }

  // Only those near the player are heard.
  hearHazards(state) {
    const you = state.players.find((p) => p.id === this.session.transport.playerId)
    this.geom.hazards.forEach((h, i) => {
      const { phase } = hazardNow(h, state.tick)
      const before = this.hazardPhases[i]
      this.hazardPhases[i] = phase
      if (!before || phase === before) return
      const [x, floor] = [h.x + h.w / 2, h.y + h.h]
      const gain = 1 - Math.hypot(x - you.x, floor - you.y) / 600
      const landed = h.kind === 'drop' && before === 'on'
      if (landed) this.burst(x, floor - 6, 0xc9c2b4, 14)
      const sound = phase === 'warn' ? 'warning' : landed ? 'crash' : phase === 'on' && h.kind === 'jet' ? 'jet' : null
      if (sound && gain > 0) playSound(sound, { x: x / W, gain })
    })
  }

  drawPlayer(p, alpha, delta, time) {
    const view = this.players.get(p.id)
    const parts = [view.sprite, view.shadow, view.label, view.barBack, view.bar, view.marker]
    for (const part of parts) part?.setVisible(p.alive)
    const gun = weapon(p)
    view.bigGun.setVisible(p.alive && gun !== 'gun')
    if (gun !== 'gun') view.bigGun.setTexture(gun)
    if (!p.alive) return
    const before = this.before(p)
    const x = lerp(before.x, p.x, alpha)
    const y = lerp(before.y, p.y, alpha)

    let frame
    const limp = limpLevel(p)
    if (p.prone) {
      if (Math.abs(p.vx) > 0.1) view.stride += (Math.abs(p.vx) * delta) / 16.7 / 5
      frame = `crawl${Math.floor(view.stride) % CRAWL_FRAMES}`
    } else if (!p.grounded) frame = p.vy < 0 ? 'jump' : 'fall'
    else if (Math.abs(p.vx) > 0.2) {
      view.stride += (Math.abs(p.vx) * delta) / 16.7 / (7 - limp)
      frame = `run${limp}_${Math.floor(view.stride) % RUN_FRAMES}`
    } else frame = Math.floor(time / 32) % 2 ? `idle${limp}_1` : `idle${limp}_0`

    // The feet are off-centre in the frame, so mirroring needs a mirrored origin.
    const flip = p.facing < 0
    view.sprite.setFrame(frame, false, false).setFlipX(flip)
      .setOrigin(flip ? 1 - FRAME.footX / FRAME.w : FRAME.footX / FRAME.w, FRAME.footY / FRAME.h)
      .setPosition(x, y)

    view.bigGun.setFlipX(flip).setPosition(x + p.facing * (p.prone ? 23 : 16), y - muzzleHeight(p.prone) + 2)

    const ground = this.groundBelow(x, y)
    view.shadow.setPosition(x + 2, ground).setScale(p.prone ? 1.35 : 1, 1).setAlpha(Math.max(0, 1 - (ground - y) / 160))
    const top = y - bodyHeight(p) - 8
    view.label.setPosition(x, top - 4)
    view.barBack.setPosition(x, top)
    view.bar.setPosition(x - 14, top)
    view.bar.width = (28 * p.health) / CONFIG.health.start
    view.bar.setFillStyle(p.health > 60 ? 0x5be37d : p.health > 30 ? 0xffc145 : 0xff5050)
    view.marker?.setPosition(x, top - (view.touch ? 34 : 27) + Math.sin(time / 12) * 2)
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
    this.sync(this.bullets, state.bullets.filter((b) => !b.spent && !(b.unsure > state.tick)),
      (b) => this.add.image(0, 0, b.gun === 'shotgun' ? 'pellets' : 'bullet').setOrigin(0.8, 0.5).setFlipX(b.vx < 0).setDepth(DEPTH.bullet),
      (view, b) => view.setPosition(b.x - b.vx * (1 - alpha), b.y))
  }

  drawPickups(state, time) {
    this.sync(this.pickups, state.pickups,
      (p) => (ITEMS[p.kind].label ? this.makeGunItem(ITEMS[p.kind]) : this.add.image(0, 0, ITEMS[p.kind].image).setOrigin(0.45, 1).setDepth(DEPTH.ammo)),
      (view, p) => {
        view.setPosition(p.x, p.y - 4 + Math.sin(time / 14) * 3)
        view.getByName?.('glow').setAlpha(0.55 + Math.sin(time / 9) * 0.3).setScale(1 + Math.sin(time / 9) * 0.12)
      })
  }

  // Guns are worth crossing the arena for, so they are large, lit up and named.
  makeGunItem({ image, color, label }) {
    const tint = Phaser.Display.Color.HexStringToColor(color).color
    return this.add.container(0, 0, [
      this.add.image(0, -16, 'glow').setTint(tint).setName('glow'),
      this.add.image(0, -16, image).setScale(1.5),
      this.add.text(0, -34, label, {
        fontFamily: 'system-ui, sans-serif', fontSize: '12px', fontStyle: 'bold', color, stroke: '#0b1020', strokeThickness: 4,
      }).setOrigin(0.5, 1).setResolution(2).setScale(view.touch ? 1.2 : 1),
    ]).setDepth(DEPTH.ammo)
  }

  drawGrenades(state, alpha) {
    this.sync(this.grenades, state.grenades,
      () => this.add.image(0, 0, 'grenade').setDepth(DEPTH.bullet),
      (view, g) => {
        const before = this.session.grenadesBefore.get(g.id) ?? g
        const x = lerp(before.x, g.x, alpha)
        // Flashes faster as it is about to go off.
        const hot = g.fuse % (g.fuse < 35 ? 8 : 20) < 4
        view.setPosition(x, lerp(before.y, g.y, alpha) - 6).setRotation(x / 14).setTint(hot ? 0xff8a7a : 0xffffff)
      })
  }

  onEvents(events) {
    const you = this.session.transport.playerId
    const find = (id) => this.session.state.players.find((p) => p.id === id)
    for (const e of events) {
      const at = e.x === undefined && e.playerId ? find(e.playerId) : e
      const x = e.type === 'door' ? this.geom.doors[e.door].x : at?.x ?? W / 2
      const place = { x: x / W, gain: e.playerId === you ? 1 : 0.55 }
      if (e.type === 'jump' || e.type === 'land' || e.type === 'empty' || e.type === 'locked') {
        if (e.playerId === you) playSound(e.type, place)
      } else if (e.type === 'shot') {
        playSound({ machineGun: 'rapid', shotgun: 'blast' }[e.bullet.gun] ?? 'shot', place)
        const p = find(e.playerId)
        this.flash(p.x + p.facing * ((p.prone ? 30 : 23) + (e.bullet.gun === 'gun' ? 0 : 12)), e.bullet.y, e.bullet.gun === 'shotgun' ? 4 : 2)
      } else if (e.type === 'portal') {
        playSound('portal', { ...place, gain: e.playerId === you ? 1 : 0.4 })
        const out = this.geom.portals[e.portal]
        for (const p of [out, this.geom.portals[out.to]]) this.burst(p.x, p.y - 28, PORTAL_COLORS[p.pair - 1], 16)
      } else if (e.type === 'throw') playSound('throw', place)
      else if (e.type === 'explosion') {
        playSound('explosion', { ...place, gain: 1 })
        this.explode(e.x, e.y)
      } else if (e.type === 'hit') {
        playSound('hit', { ...place, gain: e.playerId === you || e.by === you ? 1 : 0.5 })
        this.burst(e.x, e.y, 0xff8a7a, 8)
        this.floatText(e.x, e.y - 24, e.part === 'legs' ? `-${e.damage} leg` : `-${e.damage}`, e.part === 'legs' ? '#ffc145' : '#ff8a7a')
      } else if (e.type === 'impact') {
        playSound('impact', place)
        this.burst(e.x, e.y, 0xffd98a, 5)
      } else if (e.type === 'pickup') {
        playSound('pickup', place)
        this.floatText(e.x, e.y - 34, ITEMS[e.kind].text(e.amount), ITEMS[e.kind].color)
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

  explode(x, y) {
    this.burst(x, y - 4, 0xffa040, 40)
    // The ring grows to the size of the blast.
    const ring = this.add.circle(x, y, CONFIG.grenade.radius, 0xffb648, 0.3).setStrokeStyle(3, 0xffe08a, 0.9).setScale(0.15).setDepth(DEPTH.effect)
    this.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 320, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() })
  }

  flash(x, y, size) {
    const image = this.add.image(x, y, 'spark').setScale(size).setTint(0xffe08a).setDepth(DEPTH.effect)
    this.tweens.add({ targets: image, scale: 0.3, alpha: 0, duration: 90, onComplete: () => image.destroy() })
  }

  floatText(x, y, text, color) {
    const label = this.add.text(x, y, text, {
      fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: 'bold', color, stroke: '#0b1020', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(DEPTH.label)
    this.tweens.add({ targets: label, y: y - 28, alpha: 0, duration: 700, onComplete: () => label.destroy() })
  }
}

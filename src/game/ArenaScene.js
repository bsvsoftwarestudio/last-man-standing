// Draws the state. It never decides anything: hits, health and pickups all come from the simulation.
import Phaser from 'phaser'
import { CONFIG } from '../config.js'
import { bodyHeight, getGeometry, slopeY } from '../sim/collision.js'
import { escalatorDx, liftMove, liftY } from '../sim/movers.js'
import { hazardNow } from '../sim/hazards.js'
import { weapon } from '../sim/weapons.js'
import { drawArena, drawDoor, drawLift, LIFT_EXTRA, LIFT_SIDE, LIFT_TOP } from './arenaArt.js'
import { BOB, CRAWL_FRAMES, createCharacterTexture, FRAME, limpLevel, RUN_FRAMES } from './characterArt.js'
import { createEffects } from './effects.js'
import { NAMES } from './gunArt.js'
import { createHazards, drawThing, THING } from './hazardArt.js'
import { PARTS } from './itemArt.js'
import { playSound } from './sounds.js'
import { drawAbove, drawEarth, drawWall } from './themes.js'
import { DETAIL, frameArena, MARGIN, SHARP, view } from './view.js'

const { width: W, height: H } = CONFIG.world
const DEPTH = { arena: 0, steps: 1, stain: 1.5, lift: 2, door: 3, ammo: 4, shadow: 5, player: 6, you: 7, bullet: 8, effect: 9, label: 10, finder: 11 }

const ITEMS = {
  health: { image: 'health', color: '#ffffff', text: (n) => `+${n} health` },
  grenade: { image: 'grenadeBox', color: '#ffd866', text: (n) => `+${n} grenade${n === 1 ? '' : 's'}`, label: 'GRENADES' },
  ...Object.fromEntries([['gun', '#a6f08a'], ['machineGun', '#ffb648'], ['sniper', '#8fd4ff'], ['shotgun', '#ff7a5c'], ['bazooka', '#dca6ff']]
    .map(([gun, color]) => [gun, { image: gun, color, text: () => `${NAMES[gun]}!`, label: NAMES[gun].toUpperCase() }])),
}

// How each gun sounds, how far in front of the feet its barrel ends, how hard it kicks, and what flies out of it.
const SHOTS = {
  gun: { sound: 'shot', muzzle: 25, kick: 2.4, image: 'bullet' },
  machineGun: { sound: 'rapid', muzzle: 39, kick: 2.4, image: 'bullet' },
  sniper: { sound: 'crack', muzzle: 40, kick: 7, image: 'tracer' },
  shotgun: { sound: 'blast', muzzle: 39, kick: 5, image: 'pellets' },
  bazooka: { sound: 'rocket', muzzle: 38, kick: 6, image: 'rocket' },
}
const STAB = 170 // ms that the arm is stretched out

// Showing players where they are: steps after the start until it is gone, and until the arena is fully lit.
const FINDER = { lasts: 150, dimFor: 40 }

const PORTAL_COLORS = [0xa77bff, 0x35e0c8, 0xff9a4a, 0x5fa8ff, 0xff6fae, 0xc6e84f, 0xffd84a, 0xff6b5c] // by pair

const lerp = (a, b, t) => a + (b - a) * t

export class ArenaScene extends Phaser.Scene {
  constructor() {
    super('arena')
  }

  init({ session, blood }) {
    this.session = session
    this.blood = blood
  }

  create() {
    const { state } = this.session
    this.geom = getGeometry(state.level)
    this.makeTextures()
    this.add.image(0, 0, 'arena').setOrigin(0).setDepth(DEPTH.arena).setScale(1 / SHARP)
    if (view.touch) this.drawSurround()
    else this.cameras.main.setZoom(SHARP).centerOn(W / 2, H / 2)
    this.look = null // where the camera is looking

    this.steps = this.geom.slopes.filter((s) => s.type === 'escalator').flatMap((slope) => {
      const count = Math.max(2, Math.round(slope.w / 15))
      return Array.from({ length: count }, (_, i) => ({
        slope, offset: (i / count) * slope.w, image: this.part(0, 0, 'step').setOrigin(0.5, 0).setDepth(DEPTH.steps),
      }))
    })
    this.lifts = this.geom.lifts.map((lift, i) => ({
      lift, image: this.add.image(lift.x - LIFT_SIDE, 0, `lift${i}`).setOrigin(0).setScale(1 / DETAIL).setDepth(DEPTH.lift),
    }))
    this.doors = this.geom.doors.map((door, i) => {
      return {
        image: this.add.image(door.x, door.y, `door${i}`).setOrigin(0).setScale(1 / DETAIL).setDepth(DEPTH.door),
        lamp: this.add.circle(door.x + door.w / 2, door.y + door.h - 52, 3.4, 0xff3b30).setStrokeStyle(1.5, 0x0b1020).setDepth(DEPTH.door),
        open: state.doors[i] ? 1 : 0,
      }
    })
    this.portals = this.geom.portals.map((p) => this.makePortal(p))
    this.hazards = state.hazards ? createHazards(this, this.geom.hazards, state.level.theme, DEPTH.ammo) : null
    this.hazardPhases = []
    this.players = new Map(state.players.map((p) => [p.id, this.makePlayer(p)]))
    this.bullets = new Map()
    this.pickups = new Map()
    this.grenades = new Map()
    this.effects = createEffects(this, this.geom, { blood: this.blood, depth: DEPTH })
    this.findMe = this.makeFinder(Math.max(state.startTick, state.tick), true) // later for somebody who joins
    this.draw(0)
  }

  // Solid ground below the arena, walls beside it and more of its sky above, which a following camera can see.
  drawSurround() {
    const { above, below, beside } = MARGIN
    const { theme } = this.session.state.level
    this.canvas('earth', W + beside * 2, below, 1, (c) => drawEarth(c, theme, W + beside * 2, below))
    this.canvas('wall', beside, H + above, 1, (c) => drawWall(c, theme, beside, H + above))
    this.canvas('sky', W, above, 1, (c) => drawAbove(c, theme, this.textures.get('arena').getSourceImage(), W, above))
    this.add.image(0, -above, 'sky').setOrigin(0).setDepth(DEPTH.arena)
    this.add.image(-beside, H, 'earth').setOrigin(0).setDepth(DEPTH.label)
    this.add.image(-beside, -above, 'wall').setOrigin(0).setDepth(DEPTH.label)
    this.add.image(W, -above, 'wall').setOrigin(0).setFlipX(true).setDepth(DEPTH.label)
  }

  // An image from itemArt.js at its real size, however finely it was drawn.
  part(x, y, name) {
    return this.add.image(x, y, name).setScale(PARTS[name][0] / this.textures.getFrame(name).width)
  }

  makePortal({ x, y, pair }) {
    const tint = PORTAL_COLORS[pair - 1]
    const h = PARTS.portal[1]
    const right = x > 0
    // The wall side of the picture is its left.
    const image = (name) => this.part(x, y, name).setOrigin(right ? 1 : 0, 1).setFlipX(right).setDepth(DEPTH.door)
    const glow = this.add.image(x, y - h / 2, 'glow').setTint(tint).setScale(1.1, 1.4).setDepth(DEPTH.steps)
    image('portal').setTint(tint)
    const waves = Array.from({ length: 4 }, (_, i) => ({ offset: i / 4, y, image: image('portalWave') }))
    image('portalFrame')
    return { glow, waves, climb: h - PARTS.portalWave[1] }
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
    if (this.drawnFor !== geom) this.canvas('arena', W, H, SHARP, (c) => drawArena(c, geom, theme))
    this.drawnFor = geom
  }

  drawAhead(level) {
    this.drawArena(getGeometry(level), level.theme)
  }

  makeTextures() {
    const { theme } = this.session.state.level
    this.drawArena(this.geom, theme)
    for (const [name, [w, h, draw, sharp]] of Object.entries(PARTS)) {
      // The guns lying around are shown larger than life.
      if (!this.textures.exists(name)) this.canvas(name, w, h, sharp > 3 ? DETAIL * 1.4 : Math.min(sharp, DETAIL), draw)
    }
    this.canvas('thing', THING.w, THING.h, DETAIL, (c) => drawThing(c, theme))
    this.geom.lifts.forEach((l, i) => this.canvas(`lift${i}`, l.w + LIFT_EXTRA.w, LIFT_EXTRA.h, DETAIL, (c) => drawLift(c, l.w, theme)))
    this.geom.doors.forEach((d, i) => this.canvas(`door${i}`, d.w, d.h, DETAIL, (c) => drawDoor(c, d.h, theme)))
    for (const p of this.session.state.players) createCharacterTexture(this, `player${p.color}`, p.color)
  }

  // At the start of a round, and when they come back: a ring and an arrow show this player where they are.
  // from: the step it begins at. dimmed: the arena is dark around them at first.
  // Returns what draws it, at (x, y) with `top` above the name, until it is over.
  makeFinder(from, dimmed) {
    const { state, transport } = this.session
    const you = state.players.find((p) => p.id === transport.playerId)
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!this.textures.exists('dim')) {
      // Large enough to cover the arena from wherever the hole in it is
      this.canvas('dim', W * 2, H * 2, 0.25, (c) => {
        const g = c.createRadialGradient(W, H, 55, W, H, 190)
        g.addColorStop(0, 'rgba(6,9,18,0)')
        g.addColorStop(1, 'rgba(6,9,18,0.72)')
        c.fillStyle = g
        c.fillRect(0, 0, W * 2, H * 2)
      })
    }
    const tint = Phaser.Display.Color.HexStringToColor(you.color).color
    const dim = this.add.image(0, 0, 'dim').setScale(4).setDepth(DEPTH.finder)
    const ring = this.add.graphics().setDepth(DEPTH.finder)
    const arrow = this.add.graphics().setDepth(DEPTH.finder)
    arrow.fillStyle(0x0b1020).fillTriangle(-21, -29, 21, -29, 0, 3).fillStyle(tint).fillTriangle(-15, -26, 15, -26, 0, -3)
    const word = this.add.text(0, 0, 'YOU', {
      fontFamily: 'system-ui, sans-serif', fontSize: '30px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b1020', strokeThickness: 7,
    }).setOrigin(0.5, 1).setResolution(2).setDepth(DEPTH.finder)
    const parts = [dim, ring, arrow, word]
    return (x, y, top, time) => {
      const since = time - from
      if (since > FINDER.lasts || !you.alive) {
        for (const part of parts) part.destroy()
        this.findMe = null
        return
      }
      const fade = Math.min(1, (FINDER.lasts - since) / 30)
      dim.setPosition(x, y - 24).setVisible(dimmed).setAlpha(Math.max(0, Math.min(1, 1 - since / FINDER.dimFor)))
      const beat = calm ? 0.5 : (((time % 50) + 50) % 50) / 50
      ring.clear().setPosition(x, y - 24)
      ring.lineStyle(4, 0xffffff, 0.95 * fade).strokeCircle(0, 0, 46)
      ring.lineStyle(5, tint, beat * fade).strokeCircle(0, 0, 46 + (1 - beat) * 70) // closes in, again and again
      const bounce = calm ? 0 : Math.abs(Math.sin(time / 9)) * 9
      // Under the player when there is no room above
      const below = top < 90
      arrow.setPosition(x, below ? y + 34 + bounce : top - 4 - bounce).setScale(1, below ? -1 : 1).setAlpha(fade)
      word.setPosition(Math.max(40, Math.min(W - 40, x)), below ? y + 104 + bounce : top - 34 - bounce).setAlpha(fade)
    }
  }

  // Somebody who has joined since the round began.
  addPlayer(p) {
    createCharacterTexture(this, `player${p.color}`, p.color)
    const view = this.makePlayer(p)
    this.players.set(p.id, view)
    return view
  }

  makePlayer(p) {
    const you = p.id === this.session.transport.playerId
    const label = this.add.text(0, 0, p.name, {
      fontFamily: 'system-ui, sans-serif', fontSize: '14px', fontStyle: 'bold',
      color: you ? '#ffffff' : p.color, stroke: '#0b1020', strokeThickness: 4,
    }).setOrigin(0.5, 1).setDepth(DEPTH.label).setResolution(2).setScale(view.touch ? 1.3 : 1)
    const figure = (frame) => this.add.sprite(0, 0, `player${p.color}`, frame).setScale(1 / FRAME.scale).setDepth(you ? DEPTH.you : DEPTH.player)
    return {
      sprite: figure('idle0_0'),
      arms: figure('gunUp'), // with the gun, over the rest
      kick: 0, // how far the last shot still pushes them back
      stab: 0, // ms left of a stab with the knife
      shadow: this.part(0, 0, 'shadow').setDepth(DEPTH.shadow),
      label,
      barBack: this.add.rectangle(0, 0, 30, 5, 0x0b1020, 0.85).setDepth(DEPTH.label),
      bar: this.add.rectangle(0, 0, 28, 3, 0x5be37d).setOrigin(0, 0.5).setDepth(DEPTH.label),
      marker: you ? this.add.triangle(0, 0, 0, 0, 16, 0, 8, 10, 0xffffff).setStrokeStyle(2, 0x0b1020).setDepth(DEPTH.label) : null,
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
    for (const { waves, glow, climb } of this.portals) {
      for (const { image, offset, y } of waves) {
        const up = (time / 90 + offset) % 1
        image.y = y - up * climb
        image.alpha = Math.sin(up * Math.PI) * 0.8
      }
      glow.setAlpha(0.6 + Math.sin(time / 16) * 0.2)
    }
    this.doors.forEach((door, i) => {
      const target = state.doors[i] ? 1 : 0
      door.open += Math.max(-1, Math.min(1, target - door.open)) * Math.min(1, delta / 70)
      // An open door slides up into the floor above.
      door.image.setCrop(0, door.image.height * door.open, door.image.width, door.image.height * (1 - door.open))
      door.image.y = this.geom.doors[i].y - door.image.displayHeight * door.open
      // Red while it cannot be opened
      const locked = state.doorLocks[i] > 0
      door.lamp.setVisible(door.open < 0.1).setFillStyle(locked ? 0xff3b30 : 0x5be37d)
      door.image.setTint(locked ? 0x9a8a8a : 0xffffff)
    })
    if (this.hazards) {
      this.hazards(Math.max(0, time))
      this.hearHazards(state)
    }
    for (const p of state.players) this.drawPlayer(p, alpha, delta, time)
    if (view.touch) this.moveCamera(state, delta, alpha)
    this.drawBullets(state, alpha)
    this.drawPickups(state, time)
    this.drawGrenades(state, alpha)
    this.effects.update(delta)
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
      if (landed) this.effects.crash(x, floor - 6)
      const sound = phase === 'warn' ? 'warning' : landed ? 'crash' : phase === 'on' && h.kind === 'jet' ? 'jet' : null
      if (sound && gain > 0) playSound(sound, { x: x / W, gain })
    })
  }

  drawPlayer(p, alpha, delta, time) {
    const view = this.players.get(p.id) ?? this.addPlayer(p)
    const parts = [view.sprite, view.arms, view.shadow, view.label, view.barBack, view.bar, view.marker]
    for (const part of parts) part?.setVisible(p.alive)
    if (!p.alive) {
      if (view.marker) this.findMe?.() // it stops
      view.out = true
      return
    }
    if (view.out && view.marker) this.findMe = this.makeFinder(time, false)
    view.out = false
    // Nothing can hurt them yet.
    const solid = p.safe ? 0.55 + Math.sin(time / 4) * 0.3 : 1
    view.sprite.setAlpha(solid)
    view.arms.setAlpha(solid)
    const before = this.before(p)
    const x = lerp(before.x, p.x, alpha)
    const y = lerp(before.y, p.y, alpha)

    let frame
    const limp = limpLevel(p)
    if (p.prone) {
      if (Math.abs(p.vx) > 0.1) view.stride += (Math.abs(p.vx) * delta) / 16.7 / 3.2
      frame = `crawl${Math.floor(view.stride) % CRAWL_FRAMES}`
    } else if (!p.grounded) frame = p.vy < 0 ? 'jump' : 'fall'
    else if (Math.abs(p.vx) > 0.2) {
      view.stride += (Math.abs(p.vx) * delta) / 16.7 / (3.5 - limp * 0.5)
      frame = `run${limp}_${Math.floor(view.stride) % RUN_FRAMES}`
    } else frame = Math.floor(time / 32) % 2 ? `idle${limp}_1` : `idle${limp}_0`

    // The feet are off-centre in the frame, so mirroring needs a mirrored origin.
    const flip = p.facing < 0
    view.stab = Math.max(0, view.stab - delta)
    const inHand = weapon(p)
    for (const [part, name] of [[view.sprite, frame], [view.arms, `${inHand === 'knife' && view.stab ? 'stab' : inHand}${p.prone ? 'Down' : 'Up'}`]]) {
      part.setFrame(name, false, false).setFlipX(flip).setOrigin(flip ? 1 - FRAME.footX / FRAME.w : FRAME.footX / FRAME.w, FRAME.footY / FRAME.h)
    }
    view.kick *= Math.exp(-delta / 45)
    view.sprite.setPosition(x, y)
    view.arms.setPosition(x - p.facing * view.kick, y + BOB[frame] * 0.7)

    const ground = this.groundBelow(x, y)
    view.shadow.setPosition(x + 2, ground).setDisplaySize(p.prone ? 60 : 44, 14).setAlpha(Math.max(0, 1 - (ground - y) / 160))
    const top = y - bodyHeight(p) - 8
    view.label.setPosition(x, top - 4)
    view.barBack.setPosition(x, top)
    view.bar.setPosition(x - 14, top)
    view.bar.width = (28 * p.health) / CONFIG.health.start
    view.bar.setFillStyle(p.health > 60 ? 0x5be37d : p.health > 30 ? 0xffc145 : 0xff5050)
    view.marker?.setPosition(x, top - 31 + Math.sin(time / 12) * 2).setVisible(!this.findMe)
    if (view.marker) this.findMe?.(x, y, top - 24, time)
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
      (b) => this.part(0, 0, SHOTS[b.gun].image).setOrigin(b.vx < 0 ? 0.15 : 0.85, 0.5).setFlipX(b.vx < 0).setDepth(DEPTH.bullet),
      (view, b) => {
        view.setPosition(b.x - b.vx * (1 - alpha), b.y)
        if (b.gun === 'bazooka' && !this.session.paused) this.effects.trail(view.x - Math.sign(b.vx) * 34, b.y)
      })
  }

  drawPickups(state, time) {
    this.sync(this.pickups, state.pickups,
      (p) => (ITEMS[p.kind].label ? this.makeNamedItem(ITEMS[p.kind]) : this.part(0, 0, ITEMS[p.kind].image).setOrigin(0.5, 1).setDepth(DEPTH.ammo)),
      (view, p) => {
        view.setPosition(p.x, p.y - 4 + Math.sin(time / 14) * 3)
        view.getByName?.('glow').setAlpha(0.55 + Math.sin(time / 9) * 0.3).setScale(1 + Math.sin(time / 9) * 0.12)
      })
  }

  // Guns and grenades are worth crossing the arena for, so they are large, lit up and named.
  makeNamedItem({ image, color, label }) {
    const tint = Phaser.Display.Color.HexStringToColor(color).color
    return this.add.container(0, 0, [
      this.add.image(0, -16, 'glow').setTint(tint).setName('glow'),
      this.part(0, -14, image).setScale(((image === 'gun' ? 1.5 : 1.25) * PARTS[image][0]) / this.textures.getFrame(image).width),
      this.add.text(0, -34, label, {
        fontFamily: 'system-ui, sans-serif', fontSize: '12px', fontStyle: 'bold', color, stroke: '#0b1020', strokeThickness: 4,
      }).setOrigin(0.5, 1).setResolution(2).setScale(view.touch ? 1.2 : 1),
    ]).setDepth(DEPTH.ammo)
  }

  drawGrenades(state, alpha) {
    this.sync(this.grenades, state.grenades,
      () => this.part(0, 0, 'grenade').setDepth(DEPTH.bullet),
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
      if (e.type === 'land') {
        const p = find(e.playerId)
        this.effects.land(p.x, p.y)
      }
      if (e.type === 'jump' || e.type === 'land' || e.type === 'locked') {
        if (e.playerId === you) playSound(e.type, place)
      } else if (e.type === 'shot') {
        const { sound, muzzle, kick } = SHOTS[e.bullet.gun]
        playSound(sound, place)
        const p = find(e.playerId)
        this.effects.shot(p.x + p.facing * (muzzle + (p.prone ? 4 : 0)), e.bullet.y, p.facing, e.bullet.gun)
        const shooter = this.players.get(p.id)
        if (shooter) shooter.kick = kick
      } else if (e.type === 'stab') {
        playSound('stab', place)
        const p = find(e.playerId)
        this.players.get(p.id).stab = STAB
        this.effects.slash(p.x + p.facing * 24, p.y - (p.prone ? 9 : 29), p.facing)
      } else if (e.type === 'portal') {
        playSound('portal', { ...place, gain: e.playerId === you ? 1 : 0.4 })
        const out = this.geom.portals[e.portal]
        for (const p of [out, this.geom.portals[out.to]]) this.effects.burst(p.x, p.y - PARTS.portal[1] / 2, PORTAL_COLORS[p.pair - 1], 16)
      } else if (e.type === 'throw') playSound('throw', place)
      else if (e.type === 'explosion') {
        playSound('explosion', { ...place, gain: 1 })
        this.effects.explode(e.x, e.y)
      } else if (e.type === 'hit') {
        playSound('hit', { ...place, gain: e.playerId === you || e.by === you ? 1 : 0.5 })
        const from = e.part === 'hazard' || e.by === e.playerId ? null : find(e.by)
        this.effects.hit(e.x, e.y, e.damage, from ? Math.sign(e.x - from.x) : 0)
        this.floatText(e.x, e.y - 24, e.part === 'legs' ? `-${e.damage} leg` : `-${e.damage}`, e.part === 'legs' ? '#ffc145' : '#ff8a7a')
      } else if (e.type === 'impact') {
        playSound('impact', place)
        this.effects.impact(e.x, e.y)
      } else if (e.type === 'pickup') {
        playSound('pickup', place)
        this.floatText(e.x, e.y - 34, ITEMS[e.kind].text(e.amount), ITEMS[e.kind].color)
      } else if (e.type === 'eliminated') {
        playSound('eliminated', place)
        const p = find(e.playerId)
        this.effects.out({ x: e.x, y: e.y, facing: p.facing, prone: p.prone, texture: `player${p.color}`, color: Phaser.Display.Color.HexStringToColor(p.color).color })
      } else if (e.type === 'respawn') {
        playSound('respawn', place)
        this.effects.burst(e.x, e.y - 24, Phaser.Display.Color.HexStringToColor(find(e.playerId).color).color, 18)
      } else if (e.type === 'door') playSound('door', place)
      else if (e.type === 'over') playSound(e.winnerId === you ? 'win' : 'lose')
    }
  }

  floatText(x, y, text, color) {
    const label = this.add.text(x, y, text, {
      fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: 'bold', color, stroke: '#0b1020', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(DEPTH.label)
    this.tweens.add({ targets: label, y: y - 28, alpha: 0, duration: 700, onComplete: () => label.destroy() })
  }
}

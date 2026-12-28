import { CONFIG } from '../config.js'

const { width: W, height: H } = CONFIG.world

const int = (min, max) => ({ kind: 'int', min, max })
const num = (min, max) => ({ kind: 'number', min, max })
const oneOf = (...values) => ({ kind: 'enum', values })
const bool = () => ({ kind: 'bool' })

const x = int(0, W)
const y = int(0, H)

// Every block type and its adjustable properties. x and y are the top-left corner,
// except for spawns, ammo points and portals, where they mark the feet of whoever stands there.
// Every kind of item (health, grenades and guns) appears at the ammo points.
// `fallback` marks optional properties. The level editor can build its forms from this.
export const BLOCKS = {
  platform: { x, y, w: int(20, W), h: int(20, 400) },
  box: { x, y, w: int(20, 200), h: int(20, 200) },
  stairs: { x, y, w: int(40, 1200), h: int(20, 800), direction: oneOf('left', 'right') },
  escalator: {
    x, y, w: int(40, 1200), h: int(20, 800),
    direction: oneOf('left', 'right'), // the side its top is on
    travel: oneOf('up', 'down'),
    speed: { ...num(0.2, 1.5), fallback: 1 },
  },
  lift: {
    x, y, // y is the highest stop
    w: int(40, 300),
    travel: int(40, 1000), // distance down to the lowest stop
    // With 1 it goes up and down, waiting at each end. With more, that many follow each other up
    // without stopping, and each starts again from the bottom when it reaches the top.
    cars: { ...int(1, 8), fallback: 1 },
    speed: { ...num(0.5, 2), fallback: 1.5 },
    pause: { ...int(30, 600), fallback: 90 },
    direction: { ...oneOf('up', 'down'), fallback: 'up' }, // the first journey; with several cars always up
  },
  door: { x, y, h: int(40, 300), open: { ...bool(), fallback: false } },
  spawn: { x, y },
  ammo: { x, y },
  // Only there in rounds that have hazards turned on. The area it strikes; its bottom is on a floor.
  hazard: {
    x, y, w: int(30, 160), h: int(60, 500),
    kind: oneOf('jet', 'drop'), // bursts out of the floor, or falls from the top
    every: { ...int(240, 1800), fallback: 480 }, // steps from one strike to the next
    offset: { ...int(0, 1800), fallback: 0 }, // so that they do not all strike together
  },
  portal: { x, y, pair: int(1, 8) }, // in a side wall, so x is 0 or the arena's width; the two with the same number lead to each other
}

// What a level looks like. It changes nothing about how it plays.
export const THEMES = ['foundry', 'mall', 'park', 'cave', 'construction', 'jungle', 'space', 'reef', 'retro', 'arcade']

export const LEVEL_FIELDS = ['formatVersion', 'id', 'name', 'author', 'theme', 'blocks']
export const TEXT_LIMITS = { id: 40, name: 40, author: 40 }

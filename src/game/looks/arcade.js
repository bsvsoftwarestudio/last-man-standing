// Inside an old computer game: everything is built from square pixels, in few colours, without a
// curve or a slant. The scenery is darker than the floors, so that players stand out.
import { CONFIG } from '../../config.js'
import { corners, darken, front, FRONT, inside, mix, rect, scatter, shade, topSurface } from '../draw.js'

const { width: W, height: H } = CONFIG.world
const FAR = 6 // the size of a pixel in the scenery
const INK = '#120a24'
const GOLD = '#ffd23e'

// Each storey is made of something else: [light, middle, dark, joints, top far, top near]
const STUFF = [
  ['#f08a4b', '#c4552e', '#8c3222', '#4d1a1c', '#b8683c', '#ffc27a'],
  ['#5fc6e8', '#2f86bd', '#1f5588', '#122c52', '#3d8fb8', '#aeeaff'],
  ['#7fd860', '#3f9a48', '#276a3c', '#133c2a', '#4c9a4e', '#c6f59a'],
  ['#d48af0', '#9450c0', '#5f3090', '#331754', '#8d58b4', '#efc4ff'],
]
const stuffAt = (y) => STUFF[Math.round(y / 150) % STUFF.length]

// A picture out of letters, one for each pixel; a space is left open.
function pixels(ctx, rows, colors, x, y, size) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      let end = i
      while (row[end + 1] === row[i]) end++ // neighbours of one colour in one go, so that no seams show
      const color = colors[row[i]]
      if (color) rect(ctx, color, x + i * size, y + j * size, (end - i + 1) * size, size)
      i = end
    }
  })
}

// Three pixels wide and five high: a digit for each row, whose bits are its pixels
const LETTERS = {
  0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717',
  A: '25755', C: '74447', E: '74647', G: '74557', H: '55755', I: '72227', N: '65555', O: '75557', P: '75744', R: '75655', S: '74717', T: '72222', U: '55557', '-': '00700',
}
function text(ctx, words, x, y, size, color) {
  ;[...words].forEach((letter, i) => {
    ;[...(LETTERS[letter] ?? '00000')].forEach((bits, j) => {
      for (let k = 0; k < 3; k++) if (Number(bits) & (4 >> k)) rect(ctx, color, x + (i * 4 + k) * size, y + j * size, size, size)
    })
  })
}

// Light that falls off in square steps.
function squareGlow(ctx, x, y, size, rgb, strength) {
  for (let i = 5; i > 0; i--) {
    const r = Math.round((size * i) / 5 / 4) * 4
    rect(ctx, `rgba(${rgb},${strength / 5})`, x - r, y - r + 4, r * 2, r * 2 - 8)
    rect(ctx, `rgba(${rgb},${strength / 5})`, x - r + 4, y - r, r * 2 - 8, r * 2)
  }
}

const GEM = [' ww ', 'wccd', 'wccd', ' dd ']
const RIVET = ['wd', 'dd']

// Bricks with a lit edge above and left, and a dark one below and right.
function bricks(ctx, area, [light, mid, dark, joint], wide, tall) {
  rect(ctx, joint, area.x, area.y, area.w, area.h)
  inside(ctx, corners(area), () => {
    for (let row = 0; row * tall < area.h; row++) {
      const y = area.y + row * tall
      for (let i = row % 2 ? -0.5 : 0; i * wide < area.w; i++) {
        const x = area.x + i * wide
        const tone = scatter(x * 0.7 + y * 1.3)
        rect(ctx, tone > 0.8 ? mix(mid, light, 0.35) : tone < 0.2 ? mix(mid, dark, 0.45) : mid, x + 1, y + 1, wide - 2, tall - 2)
        rect(ctx, light, x + 1, y + 1, wide - 4, 2)
        rect(ctx, light, x + 1, y + 1, 2, tall - 4)
        rect(ctx, dark, x + 3, y + tall - 3, wide - 4, 2)
        rect(ctx, dark, x + wide - 3, y + 3, 2, tall - 4)
      }
    }
  })
}

function top(ctx, p, far, near) {
  topSurface(ctx, p, [far, near], 2)
  for (let x = p.x + 8, i = 0; x < p.x + p.w - 10; x += 16, i++) rect(ctx, i % 2 ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.16)', x, p.y - (i % 2 ? 4 : 1), 6, 2)
}
function edge(ctx, p) {
  rect(ctx, '#fffbe6', p.x, p.y + FRONT - 1, p.w, 2)
  rect(ctx, 'rgba(0,0,0,0.35)', p.x, p.y + FRONT + 1, p.w, 2)
}

function floor(ctx, p) {
  const f = front(p)
  const stuff = stuffAt(p.y)
  top(ctx, p, stuff[4], stuff[5])
  bricks(ctx, f, stuff, 20, 8)
  for (const x of [f.x, f.x + f.w - 8]) { // a block of metal at each end
    rect(ctx, INK, x, f.y, 8, f.h)
    rect(ctx, '#c9cfe6', x + 1, f.y + 1, 6, f.h - 2)
    rect(ctx, '#7f88ae', x + 3, f.y + 3, 4, f.h - 4)
    pixels(ctx, RIVET, { w: '#ffffff', d: '#4a5178' }, x + 2, f.y + 6, 2)
  }
  rect(ctx, INK, f.x, f.y + f.h - 1, f.w, 1)
  edge(ctx, p)
}

const BONE = ['ww    ww', ' wwwwww ', 'ww    ww']
const SHELL = ['  www  ', ' wdwdw ', 'wdwdwdw', ' wwwww ']

// Under the ground floor: turf hanging over dark earth, with things buried in it.
function ground(ctx, p) {
  const f = front(p)
  top(ctx, p, '#4c9a4e', '#a6ec72')
  rect(ctx, '#6b3a2a', f.x, f.y, f.w, f.h)
  for (let x = f.x, i = 0; x < f.x + f.w; x += 4, i++) {
    for (let y = f.y + 4, k = 0; y < f.y + f.h; y += 4, k++) {
      const s = scatter(i * 3.7 + k * 91.3)
      const deep = k / 12
      if (s < 0.1 + deep * 0.5) rect(ctx, s < 0.05 ? '#8f5638' : '#532a26', x, y, 4, 4)
      else if (s > 0.965) rect(ctx, '#a06a44', x, y, 8, 4)
    }
    const long = 4 + Math.floor(scatter(Math.floor(i / 2) * 7.1) * 3) * 4
    rect(ctx, '#2f7f42', x, f.y, 4, long + 2)
    rect(ctx, i % 2 ? '#5fc452' : '#4aae4a', x, f.y, 4, long - 2)
  }
  for (let x = f.x + 50, i = 0; x < f.x + f.w - 40; x += 118, i++) {
    const [at, y] = [x + Math.floor(scatter(i * 5) * 10) * 4, f.y + 20 + Math.floor(scatter(i * 9) * 3) * 4]
    if (i % 3 === 0) pixels(ctx, GEM, { w: '#ffffff', c: ['#5fe0ff', '#ff7ab8', '#9dff8a'][(i / 3) % 3], d: ['#2f86bd', '#a83a78', '#3f9a48'][(i / 3) % 3] }, at, y, 4)
    else if (i % 3 === 1) pixels(ctx, BONE, { w: '#d9c3a0' }, at, y, 3)
    else pixels(ctx, SHELL, { w: '#c99a6a', d: '#8f5638' }, at, y, 3)
  }
  edge(ctx, p)
}

// A game cartridge lying on its side.
function cartridge(ctx, b) {
  const f = front(b)
  const hue = ['#e8483f', '#3f8fe0', '#f0a62c', '#48b060'][Math.floor(scatter(b.x * 3 + b.y) * 4)]
  topSurface(ctx, b, ['#8a90a8', '#e2e6f2'], 2)
  rect(ctx, INK, f.x - 1, f.y, f.w + 2, f.h)
  rect(ctx, '#aab0c6', f.x, f.y, f.w, f.h - 1)
  rect(ctx, '#6f7694', f.x, f.y + f.h - 3, f.w, 2)
  for (let x = f.x + 2; x < f.x + 9; x += 3) rect(ctx, '#6f7694', x, f.y + 3, 1.5, f.h - 8) // grip
  rect(ctx, INK, f.x + 11, f.y + 2, f.w - 14, f.h - 6)
  rect(ctx, hue, f.x + 12, f.y + 3, f.w - 16, f.h - 8)
  rect(ctx, shade(hue, 0.45), f.x + 12, f.y + 3, f.w - 16, 2)
  pixels(ctx, ['  w  ', ' www ', 'wwwww', 'w w w'], { w: '#fff8dc' }, f.x + 14, f.y + 5, 1.5)
  rect(ctx, '#fff8dc', f.x + 24, f.y + 6, f.w - 30, 1.5)
  rect(ctx, '#fff8dc', f.x + 24, f.y + 9, f.w - 33, 1.5)
  edge(ctx, b)
}

// A treasure chest.
function chest(ctx, b) {
  const f = front(b)
  topSurface(ctx, b, ['#8c4a26', '#e09a52'], 2)
  rect(ctx, INK, f.x - 1, f.y, f.w + 2, f.h)
  rect(ctx, '#b4642f', f.x, f.y, f.w, f.h - 1)
  for (let y = f.y + 2; y < f.y + f.h - 4; y += 8) {
    rect(ctx, '#d6873f', f.x, y, f.w, 2)
    rect(ctx, '#7a3a20', f.x, y + 6, f.w, 2)
  }
  const lid = f.y + Math.round(f.h * 0.38)
  rect(ctx, INK, f.x, lid, f.w, 3)
  for (const x of [f.x, f.x + f.w - 8]) {
    rect(ctx, '#a06a10', x, f.y, 8, f.h - 1)
    rect(ctx, GOLD, x, f.y, 6, f.h - 3)
    rect(ctx, '#fff3b0', x, f.y, 2, f.h - 3)
    rect(ctx, INK, x, lid, 8, 3)
  }
  rect(ctx, '#a06a10', f.x, f.y + f.h - 4, f.w, 3)
  rect(ctx, GOLD, f.x, f.y + f.h - 5, f.w, 2)
  pixels(ctx, ['iiiiii', 'iwggdi', 'iwiidi', 'igiidi', 'igggdi', 'iiiiii'], { i: INK, w: '#fff3b0', g: GOLD, d: '#a06a10' }, f.x + f.w / 2 - 7.5, lid - 4, 2.5)
  edge(ctx, b)
}

function lamp(ctx, x, y) {
  const at = Math.round(x)
  squareGlow(ctx, at, y + 16, 60, '255,196,96', 0.2)
  rect(ctx, INK, at - 2, y, 4, 6)
  pixels(ctx, ['iiiiii', 'iywwyi', 'iywwyi', 'ioyyoi', 'iiiiii'], { i: INK, w: '#fff8dc', y: GOLD, o: '#f08a2c' }, at - 9, y + 5, 3)
}

const ARROW = ['   w   ', '  www  ', ' wwwww ', 'www www', 'ww   ww']

// A dark shaft with a ladder of lights, and arrows for where it goes.
function shaft(ctx, { x, y, w, travel, loop }) {
  const [head, foot] = [y - 54, y + travel]
  rect(ctx, 'rgba(12,8,30,0.72)', x, head, w, foot - head)
  for (let at = head + 16, i = 0; at < foot; at += 12, i++) rect(ctx, i % 2 ? 'rgba(120,150,230,0.10)' : 'rgba(120,150,230,0.04)', x + 8, at, w - 16, 6)
  for (const rail of [x, x + w - 8]) {
    rect(ctx, INK, rail, head, 8, foot - head)
    rect(ctx, '#58628e', rail + 1, head, 6, foot - head)
    rect(ctx, '#a3aed6', rail + 1, head, 2, foot - head)
    for (let at = head + 18, i = 0; at < foot - 6; at += 12, i++) {
      rect(ctx, INK, rail + 1, at, 6, 6)
      rect(ctx, i % 2 ? '#2c6a86' : '#6ff0ff', rail + 2, at + 1, 4, 4)
    }
  }
  const mid = x + w / 2
  for (let at = y + 30; at < foot - 24; at += loop ? 40 : 60) {
    pixels(ctx, ARROW, { w: 'rgba(255,210,62,0.62)' }, mid - 10.5, at, 3)
    if (!loop) pixels(ctx, [...ARROW].reverse(), { w: 'rgba(255,210,62,0.62)' }, mid - 10.5, at + 20, 3)
  }
  rect(ctx, INK, x - 4, head - 2, w + 8, 18)
  rect(ctx, '#d8453c', x - 2, head, w + 4, 14)
  rect(ctx, '#ff8a70', x - 2, head, w + 4, 3)
  rect(ctx, '#8c2430', x - 2, head + 11, w + 4, 3)
  for (let i = 0; i < 6; i++) rect(ctx, i % 2 ? '#fff8dc' : GOLD, x + 5 + (i * (w - 10)) / 6, head + 5, 6, 4)
}

// A plate held up by two little rockets.
function platform(ctx, x, y, w) {
  for (const at of [x + 12, x + w - 24]) {
    pixels(ctx, ['yyyy', 'owwo', 'oyyo', ' oo ', ' r  '], { w: '#ffffff', y: GOLD, o: '#ff8a2c', r: '#e0402c' }, at, y + 19, 3)
    rect(ctx, INK, at - 1, y + 14, 14, 6)
    rect(ctx, '#7f88ae', at, y + 14, 12, 5)
  }
  topSurface(ctx, { x, y, w }, ['#c98a1c', '#fff0a0'], 2)
  for (let i = x + 8; i < x + w - 8; i += 16) rect(ctx, 'rgba(120,60,0,0.35)', i, y - 3, 8, 2)
  rect(ctx, INK, x - 1, y + FRONT, w + 2, 12)
  rect(ctx, '#e8483f', x, y + FRONT, w, 11)
  for (let i = 0; i * 10 < w; i += 2) rect(ctx, '#fff8dc', x + i * 10, y + FRONT, 10, 11)
  rect(ctx, 'rgba(0,0,0,0.25)', x, y + 12, w, 3)
  rect(ctx, '#ffffff', x, y + FRONT - 1, w, 2)
}

// A castle door on edge, with a keyhole.
function gate(ctx, w, h) {
  rect(ctx, INK, 0, 0, w, h)
  rect(ctx, '#a35a2c', 1, 0, w - 2, h - 1)
  rect(ctx, '#d6873f', 1, 0, 3, h - 1)
  rect(ctx, '#6e341c', w - 4, 0, 3, h - 1)
  for (let y = 8; y < h - 8; y += 30) {
    rect(ctx, INK, 0, y, w, 8)
    rect(ctx, '#c9cfe6', 1, y + 1, w - 2, 5)
    rect(ctx, '#ffffff', 1, y + 1, w - 2, 2)
    rect(ctx, '#4a5178', w / 2 - 1, y + 3, 2, 2)
  }
  rect(ctx, INK, 1, h * 0.56 - 1, w - 2, 16)
  rect(ctx, GOLD, 2, h * 0.56, w - 4, 14)
  rect(ctx, INK, w / 2 - 2, h * 0.56 + 3, 4, 4)
  rect(ctx, INK, w / 2 - 1, h * 0.56 + 6, 2, 5)
}

const step = (v) => Math.round(v / FAR) * FAR

// Bands of colour that run into each other in a chequered pattern, as when there were only a few.
function sky(ctx, colors, height) {
  const band = height / colors.length
  colors.forEach((color, i) => {
    const y = step(i * band)
    rect(ctx, color, 0, y, W, step((i + 1) * band) - y + 1)
    if (!i) return
    for (let row = -4; row < 4; row++) {
      const gap = [8, 4, 4, 2, 2, 4, 4, 8][row + 4]
      for (let x = ((row & 1) * gap) / 2; x < W / FAR; x += gap) rect(ctx, row < 0 ? color : colors[i - 1], x * FAR, y + row * FAR, FAR, FAR)
    }
  })
}

// Hills in steps, with a lighter edge and specks of colour.
function hills(ctx, base, tall, wide, color, seed) {
  for (let x = 0; x < W; x += FAR) {
    const t = x / wide + seed
    const y = step(base - tall * (0.55 + 0.3 * Math.sin(t) + 0.15 * Math.sin(t * 2.7 + seed)))
    rect(ctx, color, x, y, FAR, H - y)
    rect(ctx, shade(color, 0.22), x, y, FAR, FAR)
    for (let k = 2; k < 22; k++) if (scatter(x * 1.3 + k * 17 + seed) > 0.86 + k * 0.006) rect(ctx, shade(color, k % 2 ? 0.12 : -0.22), x, y + k * FAR, FAR, FAR)
  }
}

const CLOUD = ['     wwww       ', '   wwwwwwww ww  ', '  wwwwwwwwwwwww ', ' wwwwwwwwwwwwwww', 'wwwwwddwwwwwdwww', ' dddddddddddddd ']
// Visitors of our own, each with a second way to stand
const VISITORS = [
  [['    a    ', '    a    ', '  aaaaa  ', ' aa   aa ', ' aa a aa ', ' aaaaaaa ', '  aa aa  '], ['   a     ', '    a    ', '  aaaaa  ', ' aa   aa ', ' aaa  aa ', ' aaaaaaa ', ' aa   aa ']], // one eye and a feeler
  [['aaa   aaa', ' aaa aaa ', '  aaaaa  ', '  a a a  ', '  aaaaa  ', '   aaa   '], ['         ', '  aaaaa  ', 'aaa a aaa', 'aaaaaaaaa', 'a aaaaa a', '   aaa   ']], // wings up, wings down
  [['   aaa   ', '  aaaaa  ', ' a a aaa ', ' aaaaaaa ', ' aaaaaaa ', ' a aa aa '], ['   aaa   ', '  aaaaa  ', ' aaa a a ', ' aaaaaaa ', ' aaaaaaa ', ' aa aa a ']], // a blob that looks both ways
]
const SHIP = ['     w     ', '    www    ', '    wcw    ', ' w wwwww w ', ' wwwwwwwww ', 'wwwrwwwrwww', 'w  y   y  w']
const TREE = ['   g   ', '  ggg  ', ' gglgg ', '  ggg  ', ' gglgg ', 'ggggggg', '   b   ', '   b   ']

function castle(ctx, x, base, color, lit) {
  const block = (dx, up, w, h) => rect(ctx, color, x + dx * FAR, base - up * FAR, w * FAR, h * FAR)
  block(0, 16, 30, 16)
  for (const [dx, tall] of [[-4, 27], [11, 36], [26, 27]]) {
    block(dx, tall, 8, tall)
    for (let i = -1; i < 9; i += 4) block(dx + i, tall + 3, 2, 3)
    block(dx - 1, tall, 10, 2)
    for (const at of [tall - 6, tall - 13]) {
      rect(ctx, lit, x + (dx + 3) * FAR, base - at * FAR, 2 * FAR, 3 * FAR)
    }
  }
  for (let i = 5; i < 26; i += 4) block(i, 18, 2, 2)
  rect(ctx, INK, x + 12 * FAR, base - 9 * FAR, 6 * FAR, 9 * FAR)
  rect(ctx, INK, x + 13 * FAR, base - 10 * FAR, 4 * FAR, FAR)
}

function backdrop(ctx) {
  sky(ctx, ['#0d0a2a', '#141040', '#1e1656', '#2e1d6a', '#472678', '#653080', '#823c80', '#a04c78'], 860)
  for (let i = 0; i < 190; i++) {
    const [x, y, s] = [step(scatter(i * 3) * W), step(scatter(i * 7 + 1) ** 1.4 * 560), scatter(i * 11)]
    rect(ctx, `rgba(${s > 0.8 ? '255,214,120' : s > 0.6 ? '140,220,255' : '255,255,255'},${0.25 + s * 0.45})`, x, y, s > 0.9 ? FAR : 3, s > 0.9 ? FAR : 3)
    if (s > 0.96) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) rect(ctx, 'rgba(255,255,255,0.35)', x + dx * FAR, y + dy * FAR, FAR, FAR)
  }
  // A large moon, shaded in chequers
  for (let j = -19; j <= 19; j++) {
    for (let i = -19; i <= 19; i++) {
      if (i * i + j * j > 372) continue
      const shaded = (i + 7) ** 2 + (j + 6) ** 2
      const dark = shaded > 430 || (shaded > 300 && (i + j) & 1)
      const crater = [[-7, -5, 4], [5, 3, 5], [-4, 9, 3], [8, -9, 3], [-12, 4, 2]].some(([a, b, r]) => (i - a) ** 2 + (j - b) ** 2 < r * r)
      rect(ctx, dark ? '#5e3f78' : crater ? '#85618c' : '#a07f9c', 1440 + i * FAR, 216 + j * FAR, FAR + 0.5, FAR + 0.5)
    }
  }
  // The visitors, in their rows
  const colors = ['#5fd0c0', '#c070d8', '#d8a050']
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) if (scatter(row * 9 + i + 3) > 0.12) pixels(ctx, VISITORS[row][i % 2], { a: mix(colors[row], '#1e1656', 0.42) }, 276 + i * 84, 150 + row * 72, FAR)
  }
  pixels(ctx, SHIP, { w: '#8d93bc', c: '#4fa8c8', r: '#b04858', y: '#c89040' }, 330, 486, FAR)
  for (const y of [450, 402]) rect(ctx, '#c8a050', 360, y, FAR, 18)

  for (const [x, y, size, tone] of [[60, 420, 12, '#54307c'], [980, 380, 12, '#5a3280'], [1560, 480, 12, '#6a3a84'], [300, 590, 9, '#74427e'], [1230, 620, 9, '#7c4680'], [760, 640, 6, '#84487e']]) {
    pixels(ctx, CLOUD, { w: tone, d: shade(tone, -0.2) }, x, y, size)
  }
  hills(ctx, 850, 210, 210, '#4a2a68', 1)
  castle(ctx, 1230, 764, '#55327c', '#d89a4c')
  hills(ctx, 930, 190, 150, '#2f2558', 4)
  for (let i = 0; i < 15; i++) {
    const [x, size] = [step(scatter(i * 13) * (W - 60)), scatter(i * 5) > 0.5 ? 12 : 9]
    pixels(ctx, TREE, { g: '#1f3a50', l: '#2f5862', b: '#241a3c' }, x, 900 - size * 5 + step(scatter(i * 3) * 70), size)
  }
  hills(ctx, 1030, 130, 110, '#1b1c42', 9)

  // What every machine showed along the top
  text(ctx, '1UP', 272, 30, FAR, 'rgba(232,96,88,0.75)')
  text(ctx, '042800', 236, 66, FAR, 'rgba(230,232,250,0.6)')
  text(ctx, 'HI-SCORE', 1164, 30, FAR, 'rgba(232,96,88,0.75)')
  text(ctx, '100000', 1188, 66, FAR, 'rgba(230,232,250,0.6)')
  text(ctx, 'INSERT COIN', 1422, 66, FAR, 'rgba(255,210,62,0.5)')

  darken(ctx, '10,6,30', 0.24, 0.5)
  for (let y = 0; y < H; y += 6) rect(ctx, 'rgba(4,2,16,0.14)', 0, y, W, 2) // the lines of the screen
}

export const arcade = {
  backdrop,
  floor,
  ground,
  box: (ctx, b) => (b.h <= 30 ? cartridge : chest)(ctx, b),
  lamp,
  shaft,
  platform,
  gate,
  stairs: { tread: ['#b8683c', '#ffc27a'], side: ['#c4552e', '#6e2a20'], edge: '#fffbe6', rail: GOLD }, // for levels people make
  escalator: { side: ['#5a66a0', '#232a56'], glass: '120,220,255', rail: '#e8483f' },
  steel: ['#7f88ae', '#e6eaff', '#3a4168'],
  lift: '#e8483f',
  door: '#a35a2c',
  around: { earth: '#532a26', dark: '#24121c', wall: '#2e1d6a', edge: GOLD },
}

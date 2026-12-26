// What a touch screen needs: which controls to use, how much of the arena to show, and full screen.
import { CONFIG } from '../config.js'

const { width: W, height: H } = CONFIG.world
const CLOSE_HEIGHT = 600 // how much of the arena's height the close view shows
const BELOW = 150 // room under the arena, so the controls do not cover anybody on the ground floor
const BESIDE = 70

export const view = {
  touch: globalThis.matchMedia?.('(pointer: coarse)').matches ?? false,
  wide: false, // the whole width of the arena, rather than close up
}

const clamp = (v, low, high) => (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, v)))

// Where the camera goes to look at (x, y) on a screen of this size. It always covers the
// whole screen: whatever the screen's shape, nothing empty is left at the edges.
export function frameArena(screenW, screenH, x, y, wide) {
  const cover = Math.max(screenW / W, screenH / (H + BELOW))
  const zoom = wide ? cover : Math.max(cover, screenH / CLOSE_HEIGHT)
  const halfW = screenW / zoom / 2
  const halfH = screenH / zoom / 2
  const beside = wide ? 0 : BESIDE
  return {
    zoom,
    x: clamp(x, halfW - beside, W + beside - halfW),
    y: clamp(y, halfH, H + BELOW - halfH),
  }
}
export const MARGIN = { below: BELOW, beside: BESIDE }

// The movement stick: how far the thumb is from where it went down, in screen pixels.
// Up jumps, once each time it is pushed up. It lets go a little lower than it takes hold,
// so a thumb resting right on the line does not jump over and over.
export function readStick(dx, dy, jumping = false) {
  return {
    left: dx < -12,
    right: dx > 12,
    jump: -dy > (jumping ? 14 : 24) && -dy > Math.abs(dx) * 0.5,
    down: dy > 24 && dy > Math.abs(dx) * 0.5,
  }
}

// Asking for full screen makes the browser show its own "how to leave full screen" message, which
// a page cannot turn off. So this asks only when something is still in the way: the installed game
// is normally full screen from the start. iPhones have no such request: there, adding the game to
// the Home Screen is what removes the browser's bars. Only allowed straight after a tap.
function fillsScreen() {
  if (document.fullscreenElement || window.matchMedia('(display-mode: fullscreen)').matches) return true
  return Math.min(window.innerWidth, window.innerHeight) >= Math.min(screen.width, screen.height) - 1 &&
    Math.max(window.innerWidth, window.innerHeight) >= Math.max(screen.width, screen.height) - 1
}

export async function enterFullscreen() {
  if (!view.touch) return
  try {
    if (!fillsScreen()) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })
    await screen.orientation?.lock?.('landscape')
  } catch {
    // Not supported or not allowed: the game still fills whatever space there is.
  }
}

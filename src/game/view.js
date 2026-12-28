// What a touch screen needs: which controls to use, how much of the arena to show, and full screen.
import { CONFIG } from '../config.js'

const { width: W, height: H } = CONFIG.world
const CLOSE_HEIGHT = 600 // how much of the arena's height the close view shows
const BELOW = 150 // room under the arena, so the controls do not cover anybody on the ground floor
// The installed game on an iPad, where the system's own bar lies over the top of the page.
const { userAgent = '', maxTouchPoints = 0, standalone } = globalThis.navigator ?? {}
export const ipadApp = standalone === true && maxTouchPoints > 1 && !/iPhone|iPod/.test(userAgent)
// Sky over the arena, so the display does not cover anybody on the top floor. On an iPad the display is further down.
const ABOVE = ipadApp ? 190 : 120
const BESIDE = 70

const touch = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false

// Pixels drawn for each one of the arena: enough to look sharp on a large screen. On a touch screen,
// where the camera comes closer, it is how finely the arena itself is drawn.
function sharpness() {
  if (touch || !globalThis.screen) return 1.5
  const dots = window.devicePixelRatio || 1
  return Math.max(1, Math.min(1.5, (screen.width * dots) / W, (screen.height * dots) / H))
}
export const SHARP = sharpness()
// The same for whatever moves about. In halves, so that every frame of a sheet starts on a whole pixel.
export const DETAIL = touch ? 2 : Math.ceil(SHARP * 3) / 2

export const view = {
  touch,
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
    y: clamp(y, halfH - ABOVE, H + BELOW - halfH),
  }
}
export const MARGIN = { above: ABOVE, below: BELOW, beside: BESIDE }

// The movement stick: how far the thumb is from where it went down, in screen pixels.
export function readStick(dx, dy) {
  return {
    left: dx < -12,
    right: dx > 12,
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

// Somebody may have zoomed the page on the menu, which would leave the display and the buttons outside the screen.
// A page cannot set the zoom, but not allowing any for a moment brings it back.
export function undoZoom() {
  const viewport = document.querySelector('meta[name=viewport]')
  if (!(window.visualViewport?.scale > 1.01) || viewport.content.includes('maximum')) return
  const { content } = viewport
  viewport.content = `${content}, maximum-scale=1`
  setTimeout(() => { viewport.content = content }, 500)
}

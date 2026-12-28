// Offers to install the game as an app, where the browser can.
// Chrome, Edge and others say when it is possible, and not when it is installed already. Safari never says,
// so there the button explains how to do it by hand.
const { userAgent, maxTouchPoints } = navigator
const mac = /Macintosh/.test(userAgent)
const appleTouch = /iPhone|iPad|iPod/.test(userAgent) || (mac && maxTouchPoints > 1) // an iPad says it is a Mac
const macSafari = mac && !appleTouch && /Version\/(1[7-9]|[2-9]\d).*Safari/.test(userAgent)
// Only at the start: in full screen, a browser tab looks the same as the installed app.
const isApp = navigator.standalone === true || window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches

// For the styles: there the system's own bar lies over the top of the page.
if (navigator.standalone === true && appleTouch && !/iPhone|iPod/.test(userAgent)) document.documentElement.classList.add('ipad-app')

let offer = null // the browser's own question, ready to be shown
const listeners = new Set()

function setOffer(next) {
  offer = next
  for (const listener of listeners) listener()
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault() // the button shows it instead
  setOffer(e)
})
window.addEventListener('appinstalled', () => setOffer(null))

export function onInstallChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// 'ask' (the browser does it), 'iphone' or 'mac' (by hand), or null when there is nothing to offer.
export function installWay() {
  if (isApp) return null
  if (offer) return 'ask'
  return appleTouch ? 'iphone' : macSafari ? 'mac' : null
}

export function install() {
  offer?.prompt()
  setOffer(null) // it can be shown only once; the browser makes a new offer if it was turned down
}

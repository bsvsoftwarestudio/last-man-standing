// Follows one finger from the moment it lands, wherever it slides afterwards.
export function follow(e, onMove, onEnd) {
  e.preventDefault()
  const element = e.currentTarget
  const { pointerId } = e
  element.setPointerCapture(pointerId)
  const move = (m) => { if (m.pointerId === pointerId) onMove(m) }
  const end = (m) => {
    if (m.pointerId !== pointerId) return
    element.removeEventListener('pointermove', move)
    element.removeEventListener('lostpointercapture', end)
    onEnd()
  }
  element.addEventListener('pointermove', move)
  // Also fires when the finger lifts or the system takes the touch away.
  element.addEventListener('lostpointercapture', end)
}

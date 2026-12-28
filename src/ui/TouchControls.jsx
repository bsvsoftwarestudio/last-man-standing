import { useEffect, useRef } from 'react'
import { clearTouch, holdTouch } from '../game/touch.js'
import { readStick } from '../game/view.js'
import { useStore } from './store.js'

const REACH = 46 // how far the knob travels

// Follows one finger from the moment it lands, wherever it slides afterwards.
function follow(e, onMove, onEnd) {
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

// The stick appears under the thumb, anywhere in the lower left of the screen.
function Stick() {
  const base = useRef(null)
  const knob = useRef(null)
  const busy = useRef(false)

  const start = (e) => {
    if (busy.current) return
    busy.current = true
    const area = e.currentTarget.getBoundingClientRect()
    let [x0, y0] = [e.clientX, e.clientY]
    const place = () => {
      base.current.style.left = `${x0 - area.left}px`
      base.current.style.top = `${y0 - area.top}px`
    }
    place()
    base.current.classList.add('held')
    follow(e, (m) => {
      let dx = m.clientX - x0
      let dy = m.clientY - y0
      const far = Math.hypot(dx, dy) / REACH
      if (far > 1) {
        // The stick trails behind a thumb that wanders off, so turning back is instant.
        x0 += dx - dx / far
        y0 += dy - dy / far
        dx /= far
        dy /= far
        place()
      }
      knob.current.style.transform = `translate(${dx}px, ${dy}px)`
      const stick = readStick(dx, dy)
      for (const action of ['left', 'right', 'down']) holdTouch(action, stick[action])
    }, () => {
      busy.current = false
      for (const action of ['left', 'right', 'down']) holdTouch(action, false)
      if (!base.current) return
      base.current.classList.remove('held')
      base.current.style.left = base.current.style.top = ''
      knob.current.style.transform = ''
    })
  }

  return (
    <div className="stick-area" onPointerDown={start}>
      <div className="stick" ref={base}>
        <span className="hint-left">◀</span><span className="hint-right">▶</span><span className="hint-down">crawl</span>
        <i ref={knob} />
      </div>
    </div>
  )
}

function Hold({ action, className = '', label, children }) {
  // A button can go away under the finger, as after the last grenade. Nobody hears of the finger lifting then.
  useEffect(() => () => holdTouch(action, false), [action])
  const press = (e) => {
    const { classList } = e.currentTarget
    holdTouch(action, true)
    classList.add('held')
    follow(e, () => {}, () => {
      holdTouch(action, false)
      classList.remove('held')
    })
  }
  return <div role="button" aria-label={label} className={`touch-button ${action} ${className}`} onPointerDown={press}>{children}</div>
}

export function TouchControls() {
  const grenades = useStore((s) => s.hud?.grenades ?? 0)
  const guns = useStore((s) => s.hud?.guns ?? 0)
  const knife = useStore((s) => s.hud?.gun === 'knife')
  const door = useStore((s) => s.hud?.door ?? 'none')
  const alive = useStore((s) => s.hud?.alive ?? false)
  const paused = useStore((s) => s.paused)
  useEffect(() => {
    clearTouch()
    return clearTouch
  }, [alive, paused])
  if (!alive) return null
  return (
    <div className="touch" onContextMenu={(e) => e.preventDefault()}>
      <Stick />
      <div className="touch-buttons">
        <Hold action="interact" className={door} label={door === 'locked' ? 'Door, locked' : 'Door'}>{door === 'locked' ? 'Locked' : 'Door'}</Hold>
        {guns > 1 && <Hold action="swap" label="Switch weapon">Switch</Hold>}
        {grenades > 0 && <Hold action="throw" label="Throw grenade">Grenade<b>{grenades}</b></Hold>}
        <Hold action="jump" label="Jump">Jump</Hold>
        <Hold action="shoot" label={knife ? 'Stab' : 'Fire'}>{knife ? 'Stab' : 'Fire'}</Hold>
      </div>
    </div>
  )
}

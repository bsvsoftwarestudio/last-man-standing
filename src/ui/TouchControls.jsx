import { useEffect, useRef } from 'react'
import { clearTouch, holdTouch } from '../game/touch.js'
import { DEFAULT_LAYOUT, placeStyle, SIZES } from '../game/layout.js'
import { readStick } from '../game/view.js'
import { follow } from './follow.js'
import { useStore } from './store.js'

const REACH = 46 // how far the knob travels, on a stick of the usual size

export const StickFace = ({ knob }) => (
  <>
    <span className="hint-left">◀</span><span className="hint-right">▶</span><span className="hint-down">crawl</span>
    <i ref={knob} />
  </>
)

// The stick appears under the thumb, anywhere low on its side of the screen.
function Stick({ place: { x, y, scale } }) {
  const base = useRef(null)
  const knob = useRef(null)
  const busy = useRef(false)

  const start = (e) => {
    if (busy.current) return
    busy.current = true
    const area = base.current.parentElement.getBoundingClientRect()
    const { style } = base.current
    const half = (SIZES.stick * scale) / 2
    let [x0, y0] = [e.clientX, e.clientY]
    const place = () => {
      style.left = `${x0 - area.left - half}px`
      style.top = `${y0 - area.top - half}px`
      style.right = style.bottom = 'auto'
    }
    place()
    base.current.classList.add('held')
    follow(e, (m) => {
      let dx = m.clientX - x0
      let dy = m.clientY - y0
      const far = Math.hypot(dx, dy) / (REACH * scale)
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
      const { left, right, top, bottom } = placeStyle('stick', { x, y, scale })
      Object.assign(style, { left, right, top, bottom })
      knob.current.style.transform = ''
    })
  }

  const reach = (SIZES.stick * scale) / 2 // so that it always includes the stick itself
  return (
    <>
      <div className="stick-area" onPointerDown={start} style={{
        [x < 0 ? 'right' : 'left']: 0,
        width: `max(45%, ${Math.abs(x) + reach}px + var(--edge-${x < 0 ? 'r' : 'l'}))`,
        height: `max(72%, ${y + reach}px + var(--edge-b))`,
      }} />
      <div className="touch-area"><div className="stick" ref={base} style={placeStyle('stick', { x, y, scale })}><StickFace knob={knob} /></div></div>
    </>
  )
}

function Hold({ action, place, className = '', label, children }) {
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
  return <div role="button" aria-label={label} className={`touch-button ${action} ${className}`} style={placeStyle(action, place)} onPointerDown={press}>{children}</div>
}

export function TouchControls() {
  const grenades = useStore((s) => s.hud?.grenades ?? 0)
  const guns = useStore((s) => s.hud?.guns ?? 0)
  const knife = useStore((s) => s.hud?.gun === 'knife')
  const door = useStore((s) => s.hud?.door ?? 'none')
  const alive = useStore((s) => s.hud?.alive ?? false)
  const paused = useStore((s) => s.paused)
  const layout = useStore((s) => s.settings.layout) ?? DEFAULT_LAYOUT
  useEffect(() => {
    clearTouch()
    return clearTouch
  }, [alive, paused])
  if (!alive) return null
  return (
    <div className="touch" onContextMenu={(e) => e.preventDefault()}>
      <Stick place={layout.stick} />
      <div className="touch-area">
        <Hold action="interact" place={layout.interact} className={door} label={door === 'locked' ? 'Door, locked' : 'Door'}>{door === 'locked' ? 'Locked' : 'Door'}</Hold>
        {guns > 1 && <Hold action="swap" place={layout.swap} label="Switch weapon">Switch</Hold>}
        {grenades > 0 && <Hold action="throw" place={layout.throw} label="Throw grenade">Grenade<b>{grenades}</b></Hold>}
        <Hold action="jump" place={layout.jump} label="Jump">Jump</Hold>
        <Hold action="shoot" place={layout.shoot} label={knife ? 'Stab' : 'Fire'}>{knife ? 'Stab' : 'Fire'}</Hold>
      </div>
    </div>
  )
}

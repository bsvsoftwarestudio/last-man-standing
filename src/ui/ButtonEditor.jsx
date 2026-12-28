import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DEFAULT_LAYOUT, fromPoint, overlapping, placeStyle, SCALE, toPoint } from '../game/layout.js'
import { changeSettings } from './actions.js'
import { follow } from './follow.js'
import { getStore } from './store.js'
import { StickFace } from './TouchControls.jsx'

const NAMES = { stick: 'Stick', interact: 'Door', swap: 'Switch', throw: 'Grenade', jump: 'Jump', shoot: 'Fire' }

// The on-screen controls, all of them at once, to be dragged about. Nothing is kept before "Save".
export function ButtonEditor({ onClose }) {
  const [layout, setLayout] = useState(() => getStore().settings.layout ?? DEFAULT_LAYOUT)
  const [chosen, setChosen] = useState('shoot')
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 })
  const area = useRef(null)
  useLayoutEffect(() => {
    const measure = () => setSize({ w: area.current.clientWidth, h: area.current.clientHeight })
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(area.current)
    return () => watcher.disconnect()
  }, [])
  const crowded = w ? overlapping(layout, w, h) : []

  const drag = (name) => (e) => {
    setChosen(name)
    const start = toPoint(name, layout[name], w, h)
    const [x0, y0] = [e.clientX, e.clientY]
    follow(e, (m) => {
      setLayout((now) => ({ ...now, [name]: fromPoint(name, now[name].scale, start.x + m.clientX - x0, start.y + m.clientY - y0, w, h) }))
    }, () => {})
  }
  const resize = (e) => {
    const scale = Number(e.target.value)
    setLayout((now) => {
      const { x, y } = toPoint(chosen, now[chosen], w, h)
      return { ...now, [chosen]: fromPoint(chosen, scale, x, y, w, h) }
    })
  }
  const save = () => {
    changeSettings({ layout: layout === DEFAULT_LAYOUT ? null : layout })
    onClose()
  }

  return createPortal(
    <div className="button-editor" role="dialog" aria-modal="true" aria-label="Change buttons" onContextMenu={(e) => e.preventDefault()}>
      <p className="about">
        {crowded.length ? <b role="status">Some buttons lie over each other.</b> : 'Drag anything to where you want it. Tap it to change its size.'}
        <span>While you play, the stick still comes to wherever your thumb lands on its side.</span>
      </p>
      <div className="touch">
        <div className="touch-area" ref={area}>
          {Object.keys(NAMES).map((name) => (
            <div key={name} className={`${name === 'stick' ? 'stick' : `touch-button ${name}`} ${name === chosen ? 'chosen' : ''} ${crowded.includes(name) ? 'crowded' : ''}`}
              style={placeStyle(name, layout[name])} onPointerDown={drag(name)}>
              {name === 'stick' ? <StickFace /> : NAMES[name]}
            </div>
          ))}
        </div>
      </div>
      <div className="bar">
        <label htmlFor="button-size">{NAMES[chosen]}</label>
        <input id="button-size" type="range" min={SCALE.least} max={SCALE.most} step="0.05" value={layout[chosen].scale} aria-label={`Size of ${NAMES[chosen]}`} aria-valuetext={`${Math.round(layout[chosen].scale * 100)}%`} onChange={resize} />
        <button type="button" className="small" onClick={() => setLayout(DEFAULT_LAYOUT)}>Reset</button>
        <button type="button" className="small" onClick={onClose}>Cancel</button>
        <button type="button" className="small primary" onClick={save}>Save</button>
      </div>
      <div className="turn">Turn your phone sideways to move the buttons <button type="button" onClick={onClose}>Cancel</button></div>
    </div>,
    document.body,
  )
}

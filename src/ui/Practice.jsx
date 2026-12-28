import { useState } from 'react'
import { CONFIG } from '../config.js'
import { applyTuning, defaultTuning, loadTuning, saveTuning, TUNABLE, tuningText } from '../game/tuning.js'
import { view } from '../game/view.js'
import { ROUNDS } from '../sim/weapons.js'
import { setPracticeCondition } from './actions.js'
import { setStore, useStore } from './store.js'

// Hand the keyboard back to the game once the mouse lets go.
const release = (e) => e.currentTarget.blur()

function Slider({ label, value, min, max, step, onChange }) {
  return (
    <label className="slider">
      <span>{label}</span><output>{value}</output>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} onPointerUp={release} />
    </label>
  )
}

export function Practice() {
  const [values, setValues] = useState(loadTuning)
  const [copied, setCopied] = useState('')
  const health = useStore((s) => s.hud?.health ?? CONFIG.health.start)
  const legWounds = useStore((s) => s.hud?.legWounds ?? 0)

  const change = (next) => {
    setValues(next)
    applyTuning(next)
    saveTuning(next)
    setCopied('')
  }
  const copy = async (e) => {
    release(e)
    try {
      await navigator.clipboard.writeText(tuningText(values))
      setCopied('Copied.')
    } catch {
      setCopied('Could not copy. Read the values off the sliders instead.')
    }
  }

  return (
    <aside className="practice" aria-label="Movement settings">
      <h2>Practice</h2>
      {view.touch && <button type="button" className="small" onClick={() => setStore({ tuning: false })}>Close</button>}
      <p>Changes apply straight away, in practice only.</p>
      {TUNABLE.map(([key, label, min, max, step]) => (
        <Slider key={key} label={label} value={values[key]} min={min} max={max} step={step}
          onChange={(value) => change({ ...values, [key]: value })} />
      ))}
      <hr />
      <Slider label="Your health" value={health} min={CONFIG.health.crippled} max={CONFIG.health.start} step={1}
        onChange={(value) => setPracticeCondition({ health: value })} />
      <Slider label="Shots in the legs" value={legWounds} min={0} max={5} step={0.5}
        onChange={(value) => setPracticeCondition({ legWounds: value })} />
      <p>Change these to feel how a hurt player moves.</p>
      <div className="buttons">
        <button type="button" className="small" onClick={(e) => {
          release(e)
          setPracticeCondition({ ...Object.fromEntries(Object.entries(ROUNDS).map(([gun, field]) => [field, CONFIG[gun].maxRounds])), grenades: CONFIG.grenade.maxCarried })
        }}>All weapons</button>
        <button type="button" className="small" onClick={(e) => { release(e); change(defaultTuning()) }}>Reset</button>
        <button type="button" className="small" onClick={copy}>Copy values</button>
      </div>
      <p role="status">{copied}</p>
    </aside>
  )
}

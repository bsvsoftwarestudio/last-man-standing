import { changeSettings } from './actions.js'
import { useStore } from './store.js'

const CONTROLS = [
  ['Move', 'A D or ← →'],
  ['Jump', 'W, ↑ or Space'],
  ['Drop, or walk past stairs', 'S or ↓'],
  ['Shoot', 'F or J'],
  ['Open or close door', 'E or K'],
  ['Mute', 'M'],
  ['Pause', 'Esc or P'],
]

export function SoundSettings() {
  const { volume, muted } = useStore((s) => s.settings)
  return (
    <div className="row">
      <label htmlFor="volume">Sound</label>
      <input id="volume" type="range" min="0" max="1" step="0.05" value={volume} disabled={muted}
        onChange={(e) => changeSettings({ volume: Number(e.target.value) })} />
      <button type="button" className="small" aria-pressed={muted} onClick={() => changeSettings({ muted: !muted })}>
        {muted ? 'Unmute' : 'Mute'}
      </button>
    </div>
  )
}

export function Controls() {
  return (
    <dl className="controls">
      {CONTROLS.map(([action, keys]) => (
        <div key={action}><dt>{action}</dt><dd>{keys}</dd></div>
      ))}
    </dl>
  )
}

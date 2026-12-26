import { isMac } from '../game/keyboard.js'
import { view } from '../game/view.js'
import { changeSettings } from './actions.js'
import { useStore } from './store.js'

export const SWAP_KEYS = `${isMac ? 'Option' : 'Ctrl'} or Q`
const CONTROLS = [
  ['Move', '← → or A D'],
  ['Jump', '↑ or W'],
  ['Lie down and crawl', 'Hold ↓ or S'],
  ['Drop off stairs', '↓ or S'],
  ['Shoot', 'Space'],
  ['Throw grenade', 'G'],
  ['Switch gun', SWAP_KEYS],
  ['Open or close door', 'Shift or E'],
  ['Mute', 'M'],
  ['Pause', 'Esc or P'],
]

const TOUCH_CONTROLS = [
  ['Move', 'Left thumb: slide'],
  ['Lie down and crawl', 'Slide down and hold'],
  ['Drop off stairs', 'Slide down'],
  ['Everything else', 'Buttons on the right'],
  ['See more of the arena', 'Wide view'],
]

const LEVELS = ['easy', 'normal', 'hard']

export function Difficulty({ value }) {
  return (
    <fieldset className="row">
      <legend>Difficulty</legend>
      {LEVELS.map((level) => (
        <label key={level} className="choice">
          <input type="radio" name="difficulty" checked={value === level} onChange={() => changeSettings({ difficulty: level })} />
          <span>{level[0].toUpperCase() + level.slice(1)}</span>
        </label>
      ))}
    </fieldset>
  )
}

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
      {(view.touch ? TOUCH_CONTROLS : CONTROLS).map(([action, keys]) => (
        <div key={action}><dt>{action}</dt><dd>{keys}</dd></div>
      ))}
    </dl>
  )
}

import { CONFIG } from '../config.js'
import { isMac } from '../game/keyboard.js'
import { view } from '../game/view.js'
import { changeSettings } from './actions.js'
import { useStore } from './store.js'
import { minutesText } from './time.js'

export const SWAP_KEYS = `${isMac ? 'Option' : 'Ctrl'} or Q`
const CONTROLS = [
  ['Move', '← → or A D'],
  ['Jump', '↑ or W'],
  ['Lie down and crawl', 'Hold ↓ or S'],
  ['Drop off stairs', '↓ or S'],
  ['Shoot or stab', 'Space'],
  ['Throw grenade', 'G'],
  ['Switch weapon', SWAP_KEYS],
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

function Choice({ setting, label, options }) {
  const value = useStore((s) => s.settings[setting])
  return (
    <fieldset className="row">
      <legend>{label}</legend>
      {options.map((option) => (
        <label key={option} className="choice">
          <input type="radio" name={setting} checked={value === option} onChange={() => changeSettings({ [setting]: option })} />
          <span>{option[0].toUpperCase() + option.slice(1)}</span>
        </label>
      ))}
    </fieldset>
  )
}

export const Difficulty = () => <Choice setting="difficulty" label="Difficulty" options={['easy', 'normal', 'hard']} />

// Only what this player sees: everybody chooses for themselves, also in a room.
export const Blood = () => <Choice setting="blood" label="Blood" options={['none', 'some', 'lots']} />

function OnOff({ setting, label, about, onChange }) {
  const on = useStore((s) => s.settings[setting])
  const choose = (value) => {
    changeSettings({ [setting]: value })
    onChange?.()
  }
  return (
    <div className="on-off">
      <fieldset className="row">
        <legend>{label}</legend>
        {[false, true].map((value) => (
          <label key={String(value)} className="choice">
            <input type="radio" name={setting} checked={on === value} onChange={() => choose(value)} />
            <span>{value ? 'On' : 'Off'}</span>
          </label>
        ))}
      </fieldset>
      {about && <p className="quiet">{about}</p>}
    </div>
  )
}

// Only for rounds with respawning: the others end by themselves.
function TimeLimit({ explain, onChange }) {
  const minutes = useStore((s) => s.settings.minutes)
  const choose = (e) => {
    changeSettings({ minutes: Number(e.target.value) })
    onChange?.()
  }
  return (
    <div className="on-off">
      <div className="row">
        <label htmlFor="minutes">Play for</label>
        <input id="minutes" type="range" min="0" max={CONFIG.respawn.mostMinutes} value={minutes} aria-valuetext={minutesText(minutes)} onChange={choose} />
        <output htmlFor="minutes" className="wide">{minutesText(minutes)}</output>
      </div>
      {explain && <p className="quiet">{minutes ? 'Or until you choose "End round" in the menu of the round.' : 'Until you choose "End round" in the menu of the round.'}</p>}
    </div>
  )
}

// The rules of a round. In a room, whoever opened it decides for everybody.
export function Rules({ explain, onChange }) {
  const respawn = useStore((s) => s.settings.respawn)
  return (
    <>
      <OnOff setting="respawn" label="Respawn" about={explain && 'Knocked out? You come back after 3 seconds. Every time out costs points.'} onChange={onChange} />
      {respawn && <TimeLimit explain={explain} onChange={onChange} />}
      <OnOff setting="fallDamage" label="Fall damage" about={explain && 'Falling two floors or more hurts. From very high it is deadly.'} onChange={onChange} />
      <OnOff setting="hazards" label="Arena hazards" about={explain && 'Each arena has dangers of its own. They light up red before they strike.'} onChange={onChange} />
    </>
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

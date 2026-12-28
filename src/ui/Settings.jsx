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

// One of two, with an explanation. options: [[value, text], [value, text]].
function Either({ setting, label, options, about, onChange }) {
  const chosen = useStore((s) => s.settings[setting])
  const choose = (value) => {
    changeSettings({ [setting]: value })
    onChange?.()
  }
  return (
    <div className="either">
      <fieldset className="row">
        <legend>{label}</legend>
        {options.map(([value, text]) => (
          <label key={text} className="choice">
            <input type="radio" name={setting} checked={chosen === value} onChange={() => choose(value)} />
            <span>{text}</span>
          </label>
        ))}
      </fieldset>
      {about && <p className="quiet">{about}</p>}
    </div>
  )
}

const OnOff = (props) => <Either options={[[false, 'Off'], [true, 'On']]} {...props} />

// Only for timed games: the others end by themselves.
function TimeLimit({ onChange }) {
  const minutes = useStore((s) => s.settings.minutes)
  const choose = (e) => {
    changeSettings({ minutes: Number(e.target.value) })
    onChange?.()
  }
  return (
    <div className="row">
      <label htmlFor="minutes">Time</label>
      <input id="minutes" type="range" min="1" max={CONFIG.respawn.mostMinutes} value={minutes} aria-valuetext={minutesText(minutes)} onChange={choose} />
      <output htmlFor="minutes" className="wide">{minutesText(minutes)}</output>
    </div>
  )
}

// Whether people come back after a knockout, which also decides how the game ends.
export function GameType({ explain, onChange }) {
  const timed = useStore((s) => s.settings.respawn)
  return (
    <div className="either">
      <Either setting="respawn" label="Game" options={[[false, 'Last man standing'], [true, 'Timed']]} onChange={onChange}
        about={explain && (timed
          ? 'Knocked out? You come back after 3 seconds, but it costs points. The best score wins when the time is up. Online, others can join at any time.'
          : 'One life each: the last one left wins. Online, others can only join before it starts.')} />
      {timed && <TimeLimit onChange={onChange} />}
    </div>
  )
}

// Only in a room, for whoever opens it.
export function Visibility({ onChange }) {
  const shown = useStore((s) => s.settings.publicRoom)
  return (
    <Either setting="publicRoom" label="Room" options={[[true, 'Public'], [false, 'Private']]} onChange={onChange}
      about={shown ? 'Everybody sees it under "Open rooms", with your name, and can join.' : 'Only people with the code or the link can join.'} />
  )
}

// The rules of a round. In a room, whoever opened it decides for everybody.
export function Rules({ explain, onChange }) {
  return (
    <>
      <GameType explain={explain} onChange={onChange} />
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

import { useId, useState } from 'react'
import { CONFIG } from '../config.js'
import { ACTIONS, DEFAULT_KEYS, keyNames } from '../game/keys.js'
import { view } from '../game/view.js'
import { changeSettings } from './actions.js'
import { ButtonEditor } from './ButtonEditor.jsx'
import { KeyEditor } from './KeyEditor.jsx'
import { useStore } from './store.js'
import { minutesText } from './time.js'

const TOUCH_CONTROLS = [
  ['Move', 'Slide a thumb on the stick'],
  ['Lie down and crawl', 'Slide down and hold'],
  ['Drop off stairs', 'Slide down'],
  ['Everything else', 'The other buttons'],
  ['See more of the arena', 'Wide view'],
]

// Not a fieldset: browsers do not agree on where the name of one goes.
function Row({ label, children }) {
  const id = useId()
  return <div className="row choices" role="radiogroup" aria-labelledby={id}><span id={id} className="label">{label}</span>{children}</div>
}

function Choice({ setting, label, options }) {
  const value = useStore((s) => s.settings[setting])
  return (
    <Row label={label}>
      {options.map((option) => (
        <label key={option} className="choice">
          <input type="radio" name={setting} checked={value === option} onChange={() => changeSettings({ [setting]: option })} />
          <span>{option[0].toUpperCase() + option.slice(1)}</span>
        </label>
      ))}
    </Row>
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
      <Row label={label}>
        {options.map(([value, text]) => (
          <label key={text} className="choice">
            <input type="radio" name={setting} checked={chosen === value} onChange={() => choose(value)} />
            <span>{text}</span>
          </label>
        ))}
      </Row>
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
  const keys = useStore((s) => s.settings.keys) ?? DEFAULT_KEYS
  const letters = useStore((s) => s.settings.letters)
  const [editing, setEditing] = useState(false)
  const Editor = view.touch ? ButtonEditor : KeyEditor
  const list = view.touch ? TOUCH_CONTROLS : Object.entries(ACTIONS).map(([action, label]) => [label, [action === 'pause' && 'Esc', keyNames(keys, action, letters)].filter(Boolean).join(' or ') || 'No key'])
  return (
    <>
      <dl className="controls">
        {list.map(([action, how]) => (
          <div key={action}><dt>{action}</dt><dd>{how}</dd></div>
        ))}
      </dl>
      <button type="button" className="small" onClick={() => setEditing(true)}>{view.touch ? 'Move or resize the buttons' : 'Change keys'}</button>
      {editing && <Editor onClose={() => setEditing(false)} />}
    </>
  )
}

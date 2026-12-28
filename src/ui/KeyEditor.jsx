import { useEffect, useEffectEvent, useState } from 'react'
import { ACTIONS, assignKey, canUse, DEFAULT_KEYS, keyName, mouseCode, oneKey } from '../game/keys.js'
import { changeSettings } from './actions.js'
import { Dialog } from './Dialog.jsx'
import { useStore } from './store.js'

// Choose a place, then press the key that goes there. Changes count at once.
export function KeyEditor({ onClose }) {
  const saved = useStore((s) => s.settings.keys)
  const letters = useStore((s) => s.settings.letters)
  const keys = saved ?? DEFAULT_KEYS
  const [waiting, setWaiting] = useState(null) // { action, slot }: the place that gets the next key
  const [message, setMessage] = useState('')

  const put = (code, letter) => {
    const { action, slot } = waiting
    if (code && !canUse(action, code)) {
      setMessage(code.startsWith('Mouse') ? 'That mouse button cannot be used here.' : 'That key cannot be used. Try another one.')
      return
    }
    const next = assignKey(keys, action, slot, code)
    const known = letter ? { ...letters, [code]: letter } : letters
    const before = Object.keys(keys).find((other) => other !== action && code && keys[other].includes(code))
    setMessage(!before ? '' : `${keyName(code, known)} was taken from "${ACTIONS[before]}"${next[before].some(Boolean) ? '.' : ', which has no key now.'}`)
    changeSettings({ keys: next, letters: known })
    setWaiting(null)
  }

  // Before anything else hears of the key, so that it does nothing but this.
  const onKey = useEffectEvent((e) => {
    if (!waiting) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.type === 'keyup' || e.repeat) return
    if (e.code === 'Escape') setWaiting(null)
    else if (e.code === 'Delete') put(null)
    else put(oneKey(e.code), /^[^\s]$/.test(e.key) ? e.key.toUpperCase().slice(0, 1) : null)
  })
  useEffect(() => {
    const listen = (e) => onKey(e)
    window.addEventListener('keydown', listen, true)
    return () => window.removeEventListener('keydown', listen, true)
  }, [])

  const reset = () => {
    changeSettings({ keys: null })
    setWaiting(null)
    setMessage('')
  }

  return (
    <Dialog title="Change keys" onClose={onClose} action={<button type="button" disabled={!saved} onClick={reset}>Reset</button>}>
      <p className="quiet">Click a place, then press a key, or click it again with a mouse button. Delete empties it. Esc always opens the menu.</p>
      <div className="keys scroll">
        {Object.entries(ACTIONS).map(([action, label]) => (
          <div key={action}>
            <span className={keys[action].some(Boolean) || action === 'pause' ? '' : 'missing'}>{label}</span>
            {keys[action].map((code, slot) => (
              <Place key={slot} label={`${label}, ${slot ? 'second' : 'first'} key`} name={code && keyName(code, letters)}
                waiting={waiting?.action === action && waiting.slot === slot}
                onStart={() => { setWaiting({ action, slot }); setMessage('') }} onMouse={put} onLeave={() => setWaiting(null)} />
            ))}
          </div>
        ))}
      </div>
      <p className="message" role="status">{message}</p>
    </Dialog>
  )
}

function Place({ label, name, waiting, onStart, onMouse, onLeave }) {
  const [ignore, setIgnore] = useState(false) // the click that ends the press which chose the left button
  const down = (e) => {
    setIgnore(waiting && e.button === 0)
    if (!waiting) return
    e.preventDefault()
    onMouse(mouseCode(e.button))
  }
  return (
    <button type="button" className={`small ${waiting ? 'waiting' : ''}`} aria-label={`${label}: ${waiting ? 'press a key' : name || 'none'}`}
      onMouseDown={down} onContextMenu={(e) => e.preventDefault()} onAuxClick={(e) => e.preventDefault()} onBlur={() => { if (waiting) onLeave() }}
      onClick={(e) => { if (ignore && e.detail) setIgnore(false); else { e.currentTarget.focus(); onStart() } }}>
      {waiting ? 'Press a key…' : name || '–'}
    </button>
  )
}

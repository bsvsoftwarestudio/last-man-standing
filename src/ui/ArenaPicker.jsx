import { useState } from 'react'
import { loadBuiltIn } from '../game/levels.js'
import { BUILT_IN, findBuiltIn } from '../level/levels/index.js'
import { changeSettings } from './actions.js'
import { Dialog } from './Dialog.jsx'
import { useStore } from './store.js'

// Made by `npm run thumbnails`.
export const ArenaPicture = ({ id }) => <img className="arena-picture" src={`/arenas/${id}.webp`} alt="" width="480" height="270" draggable="false" />

// The chosen arena. Pressing it shows them all.
export function ArenaChoice({ onChange }) {
  const chosen = findBuiltIn(useStore((s) => s.settings.arena))
  const [open, setOpen] = useState(false)
  const choose = (id) => {
    setOpen(false)
    if (id === chosen.id) return
    changeSettings({ arena: id })
    loadBuiltIn(id) // gets it ready in the background
    onChange?.()
  }
  return (
    <div className="row">
      <span className="label" id="arena-label">Arena</span>
      <button type="button" id="arena-choice" className="arena-choice" aria-haspopup="dialog" aria-labelledby="arena-label arena-name" onClick={() => setOpen(true)}>
        <ArenaPicture id={chosen.id} />
        <span id="arena-name">{chosen.name}</span>
      </button>
      {open && (
        <Dialog title="Choose an arena" wide focusClose={false} onClose={() => setOpen(false)}>
          <ul className="arenas scroll">
            {BUILT_IN.map(({ id, name }) => (
              <li key={id}>
                <button type="button" className="arena-card" aria-pressed={id === chosen.id} autoFocus={id === chosen.id} onClick={() => choose(id)}>
                  <ArenaPicture id={id} />
                  <span>{name}</span>
                </button>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </div>
  )
}

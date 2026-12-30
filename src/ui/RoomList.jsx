// Opening a room, and finding one that is open to everybody.
import { useCallback, useEffect, useState } from 'react'
import { CONFIG } from '../config.js'
import { BUILT_IN } from '../level/levels/index.js'
import { isCode, tidyCode } from '../online/peer.js'
import { changeSettings } from './actions.js'
import { ArenaPicture } from './ArenaPicker.jsx'
import { Dialog } from './Dialog.jsx'
import { Icon } from './Icon.jsx'
import { createRoom, findRooms, joinRoom } from './online.js'
import { withName } from './ranking.js'
import { gameText } from './time.js'

const REFRESH = 20_000 // ms
const LONGEST = 15 // times it refreshes by itself, so that a forgotten window does not go on for ever

// One question; everything else is chosen in the room itself.
export function CreateRoom({ onClose }) {
  const create = (publicRoom) => withName(() => {
    changeSettings({ publicRoom })
    createRoom()
  })
  return (
    <Dialog title="Who can join your room?" onClose={onClose}>
      <button type="button" className="option" onClick={() => create(true)}><Icon name="public" /><span><b>Everybody</b><small>Others find it under "Find a room" and can join.</small></span></button>
      <button type="button" className="option" onClick={() => create(false)}><Icon name="private" /><span><b>Only people I invite</b><small>With a link, or the code of the room.</small></span></button>
    </Dialog>
  )
}

// Only what keeps somebody from playing at once.
function describe({ problem, playing, respawn }) {
  if (problem === 'version') return 'Uses another version of the game'
  if (problem === 'full') return 'Full'
  return playing && !respawn ? 'You join the next round' : null
}

function Entry({ room }) {
  const note = describe(room)
  const arena = BUILT_IN.find((level) => level.id === room.arena)
  return (
    <li className="open-room">
      {arena ? <ArenaPicture id={arena.id} /> : <span className="arena-picture" />}
      <div>
        <b>{room.host}</b>
        <span>{gameText(room)}{arena && `, ${arena.name}`}</span>
        <span className="quiet">{room.players} of {CONFIG.match.maxPlayers} players{note && `. ${note}`}</span>
      </div>
      <button type="button" className="primary" disabled={!!room.problem} aria-label={`Join the room of ${room.host}`} onClick={() => withName(() => joinRoom(room.code))}>Join</button>
    </li>
  )
}

export function RoomList({ onClose, onCreate }) {
  const [found, setFound] = useState({ rooms: null, error: null })
  const [code, setCode] = useState('')
  const look = useCallback(() => {
    findRooms().then((rooms) => setFound({ rooms, error: null }), (error) => setFound({ rooms: null, error: error.message }))
  }, [])
  useEffect(() => {
    look()
    let times = 0
    const timer = setInterval(() => {
      if (document.hidden) return
      if (++times > LONGEST) clearInterval(timer)
      else look()
    }, REFRESH)
    return () => clearInterval(timer)
  }, [look])
  const { rooms, error } = found
  return (
    <Dialog title="Find a room" wide onClose={onClose} action={(
      <>
        <button type="button" onClick={() => { setFound({ rooms: null, error: null }); look() }}>Refresh</button>
        <button type="button" onClick={onCreate}><Icon name="plus" />Create a room</button>
      </>
    )}>
      <form className="have-code" onSubmit={(e) => { e.preventDefault(); if (isCode(code)) withName(() => joinRoom(code)) }}>
        <label htmlFor="code">Have a code?</label>
        <input id="code" type="text" className="code" value={code} placeholder="ABC12" autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="go"
          onChange={(e) => setCode(tidyCode(e.target.value))} />
        <button type="submit" className={isCode(code) ? 'primary' : ''} disabled={!isCode(code)}>Join</button>
      </form>
      <div role="status">
        {error ? <p className="error">{error}</p>
          : !rooms ? <p className="quiet">Looking for rooms…</p>
            : !rooms.length ? <p className="quiet empty">No public rooms are open right now. Create one, and others will find it here.</p>
              : <ul className="open-rooms">{rooms.map((room) => <Entry key={room.code} room={room} />)}</ul>}
      </div>
    </Dialog>
  )
}

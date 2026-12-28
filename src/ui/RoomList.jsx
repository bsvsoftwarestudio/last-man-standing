// Opening a room, and finding one that is open to everybody.
import { useCallback, useEffect, useState } from 'react'
import { CONFIG } from '../config.js'
import { BUILT_IN } from '../level/levels/index.js'
import { ArenaPicture } from './ArenaPicker.jsx'
import { Dialog } from './Dialog.jsx'
import { createRoom, findRooms, joinRoom } from './online.js'
import { GameType, Visibility } from './Settings.jsx'
import { gameText } from './time.js'

const REFRESH = 20_000 // ms
const LONGEST = 15 // times it refreshes by itself, so that a forgotten window does not go on for ever

export function CreateRoom({ onClose }) {
  return (
    <Dialog title="Create a room" columns focusClose={false} closeLabel="Cancel" onClose={onClose}
      action={<button type="button" className="primary" autoFocus onClick={createRoom}>Create room</button>}>
      <Visibility />
      <GameType explain />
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
      <button type="button" disabled={!!room.problem} aria-label={`Join the room of ${room.host}`} onClick={() => joinRoom(room.code)}>Join</button>
    </li>
  )
}

export function RoomList({ onClose, onCreate }) {
  const [found, setFound] = useState({ rooms: null, error: null })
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
    <Dialog title="Open rooms" wide onClose={onClose} action={(
      <>
        <button type="button" onClick={() => { setFound({ rooms: null, error: null }); look() }}>Refresh</button>
        <button type="button" onClick={onCreate}>Create a room</button>
      </>
    )}>
      <div className="scroll" role="status">
        {error ? <p className="error">{error}</p>
          : !rooms ? <p className="quiet">Looking for rooms…</p>
            : !rooms.length ? <p className="quiet">No public rooms are open right now. Create one, and others will find it here.</p>
              : <ul className="open-rooms">{rooms.map((room) => <Entry key={room.code} room={room} />)}</ul>}
      </div>
    </Dialog>
  )
}

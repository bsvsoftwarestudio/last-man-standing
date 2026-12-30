import { backToMenu, endRound, resume } from './actions.js'
import { leaveRoom } from './online.js'
import { Quality } from './Room.jsx'
import { Controls, SoundSettings } from './Settings.jsx'
import { useStore } from './store.js'

export function PauseMenu() {
  const room = useStore((s) => s.room)
  const respawn = useStore((s) => s.hud?.respawn ?? false)
  const title = room ? 'Menu' : 'Paused'
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="dialog">
        <header><h2>{title}</h2></header>
        <div className="body">
        {room && <p className="quiet">The round goes on while this is open.{room.host && ' If you close the room, it ends for everybody.'}</p>}
        {room && !room.host && <Quality />}
        <SoundSettings />
        <Controls />
        </div>
        <footer className="buttons">
          <button type="button" className="primary" autoFocus onClick={resume}>{room ? 'Back to the round' : 'Resume'}</button>
          {respawn && (!room || room.host) && <button type="button" onClick={endRound}>End round</button>}
          <button type="button" onClick={room ? leaveRoom : backToMenu}>{room ? (room.host ? 'Close room' : 'Leave room') : 'Leave round'}</button>
        </footer>
      </div>
    </div>
  )
}

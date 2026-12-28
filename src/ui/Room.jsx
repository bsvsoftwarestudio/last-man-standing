import { useEffect, useState } from 'react'
import { CONFIG, PLAYER_COLORS } from '../config.js'
import { BUILT_IN } from '../level/levels/index.js'
import { changeSettings, showRoom } from './actions.js'
import { ArenaChoice, ArenaPicture } from './ArenaPicker.jsx'
import { Dialog } from './Dialog.jsx'
import { Blood, Difficulty, Rules, SoundSettings, Visibility } from './Settings.jsx'
import { ShareButton } from './ShareButton.jsx'
import { describeConnection } from './connection.js'
import { changeArena, changeRules, changeVisibility, connectionQuality, inviteLink, leaveRoom, startOnline } from './online.js'
import { fewestFor } from '../net/room.js'
import { useStore } from './store.js'
import { gameText } from './time.js'

const { maxPlayers } = CONFIG.match

// How good the connection to the host is, for everybody but the host.
export function Quality() {
  const [quality, setQuality] = useState(null)
  useEffect(() => {
    let gone = false
    const look = async () => {
      const now = await connectionQuality()
      if (!gone) setQuality(now)
    }
    look()
    const timer = setInterval(look, 2000)
    return () => {
      gone = true
      clearInterval(timer)
    }
  }, [])
  if (!quality) return null
  return <p className="quiet quality">Connection to the host: {describeConnection(quality)}</p>
}

export function Connecting() {
  const text = useStore((s) => s.connecting)
  return (
    <main className="screen">
      <p role="status">{text}</p>
      <button type="button" onClick={leaveRoom}>Cancel</button>
    </main>
  )
}

// Who can find this room, for whoever opened it.
function Listed() {
  const listed = useStore((s) => s.room.listed)
  const shown = useStore((s) => s.settings.publicRoom)
  return (
    <p className="quiet" role="status">{!shown ? 'Private: others need this code or the link to join.'
      : listed === false ? 'The list of open rooms cannot be reached, so others need this code or the link for now.'
        : 'Public: everybody can find it under "Open rooms". The code and the link work too.'}</p>
  )
}

export function Room() {
  const { code, host, playerId, members, playing, arena, rules } = useStore((s) => s.room)
  const timed = useStore((s) => s.settings.respawn)
  const onlineBots = useStore((s) => s.settings.onlineBots)
  const [settings, setSettings] = useState(false)
  const picture = BUILT_IN.find((level) => level.name === arena)?.id
  const space = maxPlayers - members.length
  const bots = Math.min(onlineBots, space)
  const total = members.length + bots
  const fewest = fewestFor({ respawn: timed })
  return (
    <main className="screen">
      <div className="panels">
        <section className="panel" aria-label="Room">
          <h2>Room <span className="code">{code}</span></h2>
          {host && <Listed />}
          <div className="buttons extra">
            <ShareButton label="Invite with a link" text={`Join my room: ${code}`} url={inviteLink(code)} />
            <button type="button" onClick={() => setSettings(true)}>Settings</button>
          </div>
          {host ? (
            <>
              <ArenaChoice onChange={changeArena} />
              <div className="row">
                <label htmlFor="online-bots">Bots</label>
                <input id="online-bots" type="range" min="0" max={Math.max(space, 1)} value={bots} disabled={!space}
                  onChange={(e) => changeSettings({ onlineBots: Number(e.target.value) })} />
                <output htmlFor="online-bots">{bots}</output>
              </div>
              {bots > 0 && <Difficulty />}
            </>
          ) : (
            <>
              <p role="status">{!playing ? `Waiting for ${members[0].name} to start the round.` : rules.respawn ? 'The round is going on. You are about to join it…' : 'A round is going on. You join the next one.'}</p>
              {arena && <p className="quiet arena-shown">{picture && <ArenaPicture id={picture} />}Arena: {arena}</p>}
              <p className="quiet">{gameText(rules)}. Fall damage: {rules.fallDamage ? 'on' : 'off'}. Arena hazards: {rules.hazards ? 'on' : 'off'}.</p>
              <Quality />
            </>
          )}
          <div className="buttons">
            {host && <button type="button" className="primary" disabled={total < fewest} onClick={startOnline}>Start round</button>}
            <button type="button" onClick={leaveRoom}>{host ? 'Close room' : 'Leave room'}</button>
          </div>
        </section>
        <section className="panel" aria-label="Players">
          <h2>{members.length} of {maxPlayers} players</h2>
          <ul className="members">
            {members.map((m, i) => (
              <li key={m.id}><b style={{ color: PLAYER_COLORS[m.color] }}>{m.name}</b>{m.id === playerId ? ' (you)' : i === 0 ? ' (host)' : ''}</li>
            ))}
          </ul>
          {host && <p className="quiet">The game runs on this device, so keep this page open. If you leave, the room closes.</p>}
          {host && total < fewest && <p className="quiet">Waiting for at least one more player.</p>}
          {host && timed && total === 1 && <p className="quiet">You can start alone: others can join while you play.</p>}
        </section>
      </div>
      {settings && (
        <Dialog title="Settings" columns onClose={() => setSettings(false)}>
          {host && <Visibility onChange={changeVisibility} />}
          {host && <Rules explain onChange={changeRules} />}
          <Blood />
          <SoundSettings />
        </Dialog>
      )}
    </main>
  )
}

// Under the results of an online round.
export function RoomButtons() {
  const host = useStore((s) => s.room.host)
  const enough = useStore((s) => s.room.members.length + s.settings.onlineBots >= fewestFor(s.settings))
  return (
    <>
      {!host && <p className="quiet" role="status">The next round starts when the host is ready.</p>}
      <div className="buttons">
        {host && <button type="button" className="primary" disabled={!enough} onClick={startOnline}>Next round</button>}
        <button type="button" onClick={showRoom}>Room</button>
        <button type="button" onClick={leaveRoom}>{host ? 'Close room' : 'Leave'}</button>
      </div>
    </>
  )
}

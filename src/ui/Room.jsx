import { useEffect, useState } from 'react'
import { CONFIG, PLAYER_COLORS } from '../config.js'
import { BUILT_IN } from '../level/levels/index.js'
import { showRoom } from './actions.js'
import { ArenaChoice, ArenaPicture } from './ArenaPicker.jsx'
import { Dialog } from './Dialog.jsx'
import { Icon } from './Icon.jsx'
import { Portrait } from './Portrait.jsx'
import { Bots, Dangers, GameType, PersonalSettings, Visibility } from './Settings.jsx'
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
    <main className="screen waiting">
      <p className="spinning" role="status">{text}</p>
      <button type="button" onClick={leaveRoom}>Cancel</button>
    </main>
  )
}

// What the host has chosen, for everybody else.
function Chosen() {
  const { arena, rules } = useStore((s) => s.room)
  const picture = BUILT_IN.find((level) => level.name === arena)?.id
  return (
    <>
      {picture && <ArenaPicture id={picture} />}
      <dl className="controls">
        {arena && <div><dt>Arena</dt><dd>{arena}</dd></div>}
        <div><dt>Game</dt><dd>{gameText(rules)}</dd></div>
        <div><dt>Fall damage</dt><dd>{rules.fallDamage ? 'On' : 'Off'}</dd></div>
        <div><dt>Hazards</dt><dd>{rules.hazards ? 'On' : 'Off'}</dd></div>
      </dl>
      <Quality />
    </>
  )
}

function Players({ bots }) {
  const { host, playerId, members } = useStore((s) => s.room)
  return (
    <section className="panel" aria-label="Players">
      <h2>Players <small>{members.length} of {maxPlayers}</small></h2>
      <ul className="members">
        {members.map((m, i) => (
          <li key={m.id}><Portrait color={PLAYER_COLORS[m.color]} /><b style={{ color: PLAYER_COLORS[m.color] }}>{m.name}</b><small>{[m.id === playerId && 'you', i === 0 && 'host'].filter(Boolean).join(', ')}</small></li>
        ))}
        {bots > 0 && <li className="quiet">and {bots} {bots === 1 ? 'bot' : 'bots'}</li>}
      </ul>
      {host && <p className="quiet">The game runs on this device. If you leave, the room closes for everybody.</p>}
    </section>
  )
}

export function Room() {
  const { code, host, members, playing, listed, rules } = useStore((s) => s.room)
  const { respawn: timed, onlineBots, publicRoom } = useStore((s) => s.settings)
  const [settings, setSettings] = useState(false)
  const space = maxPlayers - members.length
  const bots = host ? Math.min(onlineBots, space) : 0
  const enough = members.length + bots >= fewestFor({ respawn: timed })
  return (
    <main className="screen lobby">
      <header>
        <button type="button" className="leave" onClick={leaveRoom}><Icon name="back" />{host ? <span>Close<i> room</i></span> : 'Leave'}</button>
        <h1><i>Room </i><span className="code">{code}</span></h1>
        <ShareButton label="Invite" text={`Join my room: ${code}`} url={inviteLink(code)}><Icon name="share" /></ShareButton>
        <button type="button" className="round" aria-label="Settings" title="Settings" onClick={() => setSettings(true)}><Icon name="settings" /></button>
      </header>
      <div className="panels">
        <section className="panel" aria-label="Game">
          {host ? (
            <>
              <ArenaChoice onChange={changeArena} />
              <GameType onChange={changeRules} />
              <Bots setting="onlineBots" least={0} most={space} />
              <Visibility onChange={changeVisibility} />
              {publicRoom && listed === false && <p className="quiet" role="status">The list of rooms cannot be reached, so others need the code or your invitation for now.</p>}
              <details><summary>More rules</summary><Dangers onChange={changeRules} /></details>
            </>
          ) : <Chosen />}
        </section>
        <Players bots={bots} />
      </div>
      <footer>
        {host ? (
          <>
            {!enough && <p role="status">Add a bot, or wait for another player.</p>}
            <button type="button" className="primary play" disabled={!enough} onClick={startOnline}><Icon name="play" /><span>Start</span></button>
          </>
        ) : <p role="status">{!playing ? `Waiting for ${members[0].name} to start…` : rules.respawn ? 'You are about to join the game…' : 'A round is going on. You join the next one.'}</p>}
      </footer>
      {settings && <Dialog title="Settings" onClose={() => setSettings(false)}><PersonalSettings /></Dialog>}
    </main>
  )
}

// Under the results of an online round.
export function RoomButtons() {
  const host = useStore((s) => s.room.host)
  const enough = useStore((s) => s.room.members.length + s.settings.onlineBots >= fewestFor(s.settings))
  return (
    <footer>
      {!host && <p className="quiet" role="status">The next round starts when the host is ready.</p>}
      <div className="buttons">
        {host && <button type="button" className="primary" disabled={!enough} onClick={startOnline}>Next round</button>}
        <button type="button" onClick={showRoom}>{host ? 'Change the game' : 'Room'}</button>
        <button type="button" onClick={leaveRoom}>{host ? 'Close room' : 'Leave'}</button>
      </div>
    </footer>
  )
}

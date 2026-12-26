import { CONFIG } from '../config.js'
import { view } from '../game/view.js'
import { backToMenu, playerInfo, setPaused, toggleMute, toggleView } from './actions.js'
import { getStore, setStore, useStore } from './store.js'

function Name({ id }) {
  const { name, color } = playerInfo(id)
  return <b style={{ color }}>{name}</b>
}

// Buttons give up focus so that Space goes on shooting instead of pressing them again.
const press = (action) => (e) => {
  e.currentTarget.blur()
  action()
}

export function Hud() {
  const hud = useStore((s) => s.hud)
  const feed = useStore((s) => s.feed)
  const muted = useStore((s) => s.settings.muted)
  const practice = useStore((s) => s.practice)
  const wide = useStore((s) => s.settings.wide)
  const room = useStore((s) => s.room)
  if (!hud) return null
  const { health, ammo, machineGunRounds, grenades, alive, playersLeft, countdown, stalled } = hud
  return (
    <div className={`hud ${practice && !view.touch ? 'beside-panel' : ''}`}>
      <div className="hud-left">
        {alive ? (
          <>
            <div className={`health ${health <= 30 ? 'low' : ''}`} role="meter" aria-label="Health" aria-valuenow={health} aria-valuemin={0} aria-valuemax={CONFIG.health.start}>
              <i style={{ width: `${(health / CONFIG.health.start) * 100}%` }} />
              <span>{health}</span>
            </div>
            <div className={`ammo ${ammo === 0 ? 'low' : ''}`}>{ammo === 0 ? 'No ammo: find a green box' : <><b>{ammo}</b> bullets</>}</div>
            {machineGunRounds > 0 && <div className="ammo special">Machine gun: <b>{machineGunRounds}</b></div>}
            {grenades > 0 && !view.touch && <div className="ammo special"><b>{grenades}</b> {grenades === 1 ? 'grenade' : 'grenades'} (G)</div>}
          </>
        ) : (
          <div className="spectating">
            You are out. Watching the rest of the round.
            {!room && <button type="button" className="small" onClick={backToMenu}>Leave round</button>}
          </div>
        )}
      </div>
      <ul className="feed" aria-live="polite">
        {feed.map((e) => (
          <li key={e.id}>{e.by === e.playerId ? <><Name id={e.playerId} /> blew up</> : e.by ? <><Name id={e.by} /> took out <Name id={e.playerId} /></> : <><Name id={e.playerId} /> left</>}</li>
        ))}
      </ul>
      <div className="hud-right">
        {!practice && <span className="left-count"><b>{playersLeft}</b> left</span>}
        {view.touch ? (
          <>
            {practice && <button type="button" className="small" onClick={press(() => setStore({ tuning: !getStore().tuning }))}>Settings</button>}
            <button type="button" className="small" onClick={press(toggleView)}>{wide ? 'Close up' : 'Wide view'}</button>
          </>
        ) : <button type="button" className="small" aria-pressed={muted} onClick={press(toggleMute)}>{muted ? 'Unmute' : 'Mute'}</button>}
        <button type="button" className="small" onClick={press(() => setPaused(true))}>{room ? 'Menu' : 'Pause'}</button>
      </div>
      {stalled && <p className="stalled" role="status">Connection lost. Trying to get it back…</p>}
      {countdown > 0 && <div className="countdown" key={countdown}>{countdown}</div>}
    </div>
  )
}

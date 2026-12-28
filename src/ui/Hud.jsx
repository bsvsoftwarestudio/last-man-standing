import { CONFIG } from '../config.js'
import { SHOW_TUNING } from '../game/tuning.js'
import { view } from '../game/view.js'
import { backToMenu, playerInfo, setPaused, toggleMute, toggleView } from './actions.js'
import { SWAP_KEYS } from './Settings.jsx'
import { getStore, setStore, useStore } from './store.js'
import { clock } from './time.js'

const GUNS = [
  { gun: 'gun', name: 'Pistol', field: 'ammo' },
  { gun: 'machineGun', name: 'Machine gun', field: 'machineGunRounds' },
  { gun: 'shotgun', name: 'Shotgun', field: 'shotgunRounds' },
]

const CAUSES = { fall: 'fell too far', hazard: 'was caught by a hazard' }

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
  const { health, grenades, alive, playersLeft, countdown, stalled, respawn, kills, deaths, backIn, timeLeft } = hud
  return (
    <div className={`hud ${practice && SHOW_TUNING && !view.touch ? 'beside-panel' : ''}`}>
      <div className="hud-left">
        {alive ? (
          <>
            <div className={`health ${health <= 30 ? 'low' : ''}`} role="meter" aria-label="Health" aria-valuenow={health} aria-valuemin={0} aria-valuemax={CONFIG.health.start}>
              <i style={{ width: `${(health / CONFIG.health.start) * 100}%` }} />
              <span>{health}</span>
            </div>
            {GUNS.map(({ gun, name, field }) => (hud[field] > 0 || gun === 'gun') && (
              <div key={gun} className={`ammo ${hud.gun === gun && hud.guns > 1 ? 'selected' : ''} ${hud[field] === 0 ? 'low' : ''}`}>
                {hud[field] > 0 ? <>{name}: <b>{hud[field]}</b></> : hud.guns ? 'Pistol: empty' : 'No ammo: find a green box'}
              </div>
            ))}
            {hud.guns > 1 && !view.touch && <span className="swap-key">{SWAP_KEYS} to switch</span>}
            {grenades > 0 && !view.touch && <div className="ammo special"><b>{grenades}</b> {grenades === 1 ? 'grenade' : 'grenades'} (G)</div>}
          </>
        ) : respawn ? (
          <div className="spectating" role="status">Knocked out. Back in <b>{backIn}</b></div>
        ) : (
          <div className="spectating">
            You are out. Watching the rest of the round.
            {!room && <button type="button" className="small" onClick={backToMenu}>Leave round</button>}
          </div>
        )}
      </div>
      <ul className="feed" aria-live="polite">
        {feed.map((e) => (
          <li key={e.id}>{e.by === e.playerId ? <><Name id={e.playerId} /> blew up</> : e.by ? <><Name id={e.by} /> took out <Name id={e.playerId} /></> : <><Name id={e.playerId} /> {CAUSES[e.cause] ?? 'left'}</>}</li>
        ))}
      </ul>
      <div className="hud-right">
        {timeLeft !== null && <span className={`left-count time-left ${timeLeft <= 10 ? 'low' : ''}`} role="timer" aria-label="Time left">{clock(timeLeft)}</span>}
        {!practice && (respawn
          ? <span className="left-count" title="Knockouts, and times out"><b>{kills}</b> KO, <b>{deaths}</b> out</span>
          : <span className="left-count"><b>{playersLeft}</b> left</span>)}
        {view.touch ? (
          <>
            {practice && SHOW_TUNING && <button type="button" className="small" onClick={press(() => setStore({ tuning: !getStore().tuning }))}>Settings</button>}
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

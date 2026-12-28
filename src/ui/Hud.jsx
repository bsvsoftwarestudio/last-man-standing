import { useEffect, useRef } from 'react'
import { CONFIG } from '../config.js'
import { drawGun, NAMES } from '../game/gunArt.js'
import { DEFAULT_KEYS, keyNames } from '../game/keys.js'
import { chooseWeapon } from '../game/touch.js'
import { SHOW_TUNING } from '../game/tuning.js'
import { view } from '../game/view.js'
import { ROUNDS, WEAPONS } from '../sim/weapons.js'
import { backToMenu, playerInfo, setPaused, toggleMute, toggleView } from './actions.js'
import { getStore, setStore, useStore } from './store.js'
import { clock } from './time.js'

const CAUSES = { enter: 'joined', fall: 'fell too far', hazard: 'was caught by a hazard' }

function Name({ id }) {
  const { name, color } = playerInfo(id)
  return <b style={{ color }}>{name}</b>
}

// Drawn by the game's own art, 48 by 20.
function Picture({ weapon }) {
  const canvas = useRef(null)
  useEffect(() => {
    const ctx = canvas.current.getContext('2d')
    ctx.setTransform(3, 0, 0, 3, 0, 0)
    ctx.clearRect(0, 0, 48, 20)
    ctx.translate({ knife: 17, gun: 21, bazooka: 19 }[weapon] ?? 16, 9)
    drawGun(ctx, weapon)
  }, [weapon])
  return <canvas ref={canvas} width={144} height={60} />
}

// Everything they can use, from the lowest in rank. Tapping one takes it in hand as soon as the finger lands: no
// click follows while another finger steers. Clicks count only without a pointer, as from a keyboard or a screen reader.
function Weapons({ hud }) {
  return (
    <ul className="weapons" aria-label="Weapons">
      {WEAPONS.filter((weapon) => weapon === 'knife' || hud[ROUNDS[weapon]] > 0).map((weapon) => (
        <li key={weapon}>
          <button type="button" className={hud.gun === weapon ? 'selected' : ''} aria-pressed={hud.gun === weapon} aria-label={NAMES[weapon]} title={NAMES[weapon]}
            onPointerDown={() => chooseWeapon(weapon)} onMouseDown={(e) => e.preventDefault()} onClick={press((e) => { if (!e.detail) chooseWeapon(weapon) })}>
            <Picture weapon={weapon} />
            {weapon !== 'knife' && <b>{hud[ROUNDS[weapon]]}</b>}
          </button>
        </li>
      ))}
    </ul>
  )
}

// Buttons give up focus so that Space goes on shooting instead of pressing them again.
const press = (action) => (e) => {
  e.currentTarget.blur()
  action(e)
}

export function Hud() {
  const hud = useStore((s) => s.hud)
  const feed = useStore((s) => s.feed)
  const muted = useStore((s) => s.settings.muted)
  const practice = useStore((s) => s.practice)
  const wide = useStore((s) => s.settings.wide)
  const room = useStore((s) => s.room)
  const keys = useStore((s) => s.settings.keys) ?? DEFAULT_KEYS
  const letters = useStore((s) => s.settings.letters)
  if (!hud) return null
  const swapKeys = keyNames(keys, 'swap', letters)
  const throwKeys = keyNames(keys, 'throw', letters)
  const { health, grenades, alive, playersLeft, countdown, stalled, respawn, kills, deaths, backIn, timeLeft, alone } = hud
  return (
    <div className={`hud ${practice && SHOW_TUNING && !view.touch ? 'beside-panel' : ''}`}>
      <div className="hud-left">
        {alive ? (
          <>
            <div className="hud-bar">
              <div className={`health ${health <= 30 ? 'low' : ''}`} role="meter" aria-label="Health" aria-valuenow={health} aria-valuemin={0} aria-valuemax={CONFIG.health.start}>
                <i style={{ width: `${(health / CONFIG.health.start) * 100}%` }} />
                <span>{health}</span>
              </div>
              <Weapons hud={hud} />
            </div>
            {alone && <span className="left-count">Nobody else is here yet. Others can join.</span>}
            {hud.guns === 1 && <span className="find">Find a weapon!</span>}
            {hud.guns > 1 && !view.touch && swapKeys && <span className="swap-key">{swapKeys} to switch</span>}
            {grenades > 0 && !view.touch && <div className="grenades"><b>{grenades}</b> {grenades === 1 ? 'grenade' : 'grenades'}{throwKeys && ` (${throwKeys})`}</div>}
          </>
        ) : respawn ? (
          <div className="spectating" role="status">{deaths ? 'Knocked out. Back' : 'You are in. Starting'} in <b>{backIn}</b></div>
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

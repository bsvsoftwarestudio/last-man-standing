import { useEffect } from 'react'
import { actionOf } from '../game/keys.js'
import { SHOW_TUNING } from '../game/tuning.js'
import { unlockSound } from '../game/sounds.js'
import { view } from '../game/view.js'
import { setPaused, toggleMute } from './actions.js'
import { Hud } from './Hud.jsx'
import { Home } from './Home.jsx'
import { PauseMenu } from './PauseMenu.jsx'
import { AskName } from './PlayerName.jsx'
import { Practice } from './Practice.jsx'
import { Results } from './Results.jsx'
import { Connecting, Room } from './Room.jsx'
import { getStore, useStore } from './store.js'
import { TouchControls } from './TouchControls.jsx'

function onKeyDown(e) {
  unlockSound()
  if (e.repeat || e.target.closest?.('input')) return
  const action = actionOf(e.code)
  if (action === 'mute') toggleMute()
  if (e.code === 'Escape' || action === 'pause') setPaused(!getStore().paused)
}

export function App() {
  const screen = useStore((s) => s.screen)
  const paused = useStore((s) => s.paused)
  const practice = useStore((s) => s.practice)
  const tuning = useStore((s) => s.tuning)
  const asking = useStore((s) => !!s.asking)

  useEffect(() => {
    // Online, nothing waits for you, so looking away does not bring up the menu.
    const onBlur = () => { if (!getStore().room) setPaused(true) }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('blur', onBlur)
    // Phones: switching app does not always blur, and the game is played sideways.
    // Safari on a phone or tablet: no pinching during a round. The rest is in the styles.
    const onPinch = (e) => { if (getStore().screen === 'playing') e.preventDefault() }
    document.addEventListener('gesturestart', onPinch, { passive: false })
    const onHide = () => { if (document.hidden) onBlur() }
    const upright = window.matchMedia('(orientation: portrait)')
    const onTurn = () => { if (view.touch && upright.matches) onBlur() }
    document.addEventListener('visibilitychange', onHide)
    upright.addEventListener('change', onTurn)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('gesturestart', onPinch)
      document.removeEventListener('visibilitychange', onHide)
      upright.removeEventListener('change', onTurn)
    }
  }, [])

  return (
    <>
      <div id="arena" className={['menu', 'connecting', 'room'].includes(screen) ? 'hidden' : practice && SHOW_TUNING && !view.touch ? 'beside-panel' : ''} />
      {screen === 'menu' && <Home />}
      {screen === 'connecting' && <Connecting />}
      {screen === 'room' && <Room />}
      {screen === 'loading' && <p className="loading" role="status">Loading arena…</p>}
      {screen === 'playing' && view.touch && <TouchControls />}
      {screen === 'playing' && <Hud />}
      {screen === 'playing' && practice && SHOW_TUNING && (!view.touch || tuning) && <Practice />}
      {screen === 'playing' && paused && <PauseMenu />}
      {screen === 'results' && <Results />}
      {asking && <AskName />}
      {screen === 'playing' && view.touch && <p className="turn">Turn your phone sideways to play</p>}
    </>
  )
}

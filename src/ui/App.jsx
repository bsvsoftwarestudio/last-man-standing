import { useEffect } from 'react'
import { SHOW_TUNING } from '../game/tuning.js'
import { unlockSound } from '../game/sounds.js'
import { view } from '../game/view.js'
import { setPaused, toggleMute } from './actions.js'
import { Hud } from './Hud.jsx'
import { Menu } from './Menu.jsx'
import { PauseMenu } from './PauseMenu.jsx'
import { Practice } from './Practice.jsx'
import { Results } from './Results.jsx'
import { Connecting, Room } from './Room.jsx'
import { getStore, useStore } from './store.js'
import { TouchControls } from './TouchControls.jsx'

function onKeyDown(e) {
  unlockSound()
  if (e.repeat || e.target.closest?.('input')) return
  if (e.code === 'KeyM') toggleMute()
  if (e.code === 'Escape' || e.code === 'KeyP') setPaused(!getStore().paused)
}

export function App() {
  const screen = useStore((s) => s.screen)
  const paused = useStore((s) => s.paused)
  const practice = useStore((s) => s.practice)
  const tuning = useStore((s) => s.tuning)

  useEffect(() => {
    // Online, nothing waits for you, so looking away does not bring up the menu.
    const onBlur = () => { if (!getStore().room) setPaused(true) }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('blur', onBlur)
    // Phones: switching app does not always blur, and the game is played sideways.
    const onHide = () => { if (document.hidden) onBlur() }
    const upright = window.matchMedia('(orientation: portrait)')
    const onTurn = () => { if (view.touch && upright.matches) onBlur() }
    document.addEventListener('visibilitychange', onHide)
    upright.addEventListener('change', onTurn)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('visibilitychange', onHide)
      upright.removeEventListener('change', onTurn)
    }
  }, [])

  return (
    <>
      <div id="arena" className={['menu', 'connecting', 'room'].includes(screen) ? 'hidden' : practice && SHOW_TUNING && !view.touch ? 'beside-panel' : ''} />
      {screen === 'menu' && <Menu />}
      {screen === 'connecting' && <Connecting />}
      {screen === 'room' && <Room />}
      {screen === 'loading' && <p className="loading" role="status">Loading arena…</p>}
      {screen === 'playing' && view.touch && <TouchControls />}
      {screen === 'playing' && <Hud />}
      {screen === 'playing' && practice && SHOW_TUNING && (!view.touch || tuning) && <Practice />}
      {screen === 'playing' && paused && <PauseMenu />}
      {screen === 'results' && <Results />}
      {screen === 'playing' && view.touch && <p className="turn">Turn your phone sideways to play</p>}
    </>
  )
}

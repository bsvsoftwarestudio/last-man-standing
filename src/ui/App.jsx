import { useEffect } from 'react'
import { unlockSound } from '../game/sounds.js'
import { setPaused, toggleMute } from './actions.js'
import { Hud } from './Hud.jsx'
import { Menu } from './Menu.jsx'
import { PauseMenu } from './PauseMenu.jsx'
import { Practice } from './Practice.jsx'
import { Results } from './Results.jsx'
import { getStore, useStore } from './store.js'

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

  useEffect(() => {
    const onBlur = () => setPaused(true)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  return (
    <>
      <div id="arena" className={screen === 'menu' ? 'hidden' : practice ? 'beside-panel' : ''} />
      {screen === 'menu' && <Menu />}
      {screen === 'loading' && <p className="loading" role="status">Loading arena…</p>}
      {screen === 'playing' && <Hud />}
      {screen === 'playing' && practice && <Practice />}
      {screen === 'playing' && paused && <PauseMenu />}
      {screen === 'results' && <Results />}
    </>
  )
}

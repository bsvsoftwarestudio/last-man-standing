import { backToMenu, setPaused } from './actions.js'
import { Controls, SoundSettings } from './Settings.jsx'

export function PauseMenu() {
  return (
    <div className="screen overlay" role="dialog" aria-modal="true" aria-label="Paused">
      <div className="panel">
        <h2>Paused</h2>
        <SoundSettings />
        <Controls />
        <div className="buttons">
          <button type="button" className="primary" autoFocus onClick={() => setPaused(false)}>Resume</button>
          <button type="button" onClick={backToMenu}>Leave round</button>
        </div>
      </div>
    </div>
  )
}

import { useState, useSyncExternalStore } from 'react'
import { install, installWay, onInstallChange } from '../pwa/install.js'
import { changeSettings, play, practise } from './actions.js'
import { createRoom, invitedTo, joinRoom } from './online.js'
import { ArenaChoice, Controls, Dangers, Difficulty, SoundSettings } from './Settings.jsx'
import { useStore } from './store.js'
import { Version } from './Version.jsx'

const invitation = invitedTo()

const BY_HAND = {
  iphone: ['Tap the Share button of the browser.', 'Choose "Add to Home Screen".', 'Tap Add. The game is now among your apps.'],
  mac: ['Open the File menu of Safari.', 'Choose "Add to Dock".', 'Click Add. The game is now in the Dock.'],
}

function Dialog({ title, onClose, children }) {
  return (
    <div className="screen overlay" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      <div className="panel">
        <h2>{title}</h2>
        {children}
        <div className="buttons"><button type="button" className="primary" autoFocus onClick={onClose}>Close</button></div>
      </div>
    </div>
  )
}

export function Menu() {
  const { name, bots, difficulty } = useStore((s) => s.settings)
  const error = useStore((s) => s.error)
  const [code, setCode] = useState(invitation)
  const [dialog, setDialog] = useState(null) // 'settings' | 'controls' | 'install'
  const way = useSyncExternalStore(onInstallChange, installWay)
  const close = () => setDialog(null)
  return (
    <main className="screen">
      <h1>Last Man <span>Standing</span></h1>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="panels">
        <form className="panel" onSubmit={(e) => { e.preventDefault(); play() }}>
          <div className="row">
            <label htmlFor="name">Name</label>
            <input id="name" type="text" maxLength={12} value={name} autoComplete="off"
              onChange={(e) => changeSettings({ name: e.target.value })} />
          </div>
          <div className="row">
            <label htmlFor="bots">Bots</label>
            <input id="bots" type="range" min="1" max="9" value={bots}
              onChange={(e) => changeSettings({ bots: Number(e.target.value) })} />
            <output htmlFor="bots">{bots}</output>
          </div>
          <Difficulty value={difficulty} />
          <ArenaChoice />
          <div className="buttons">
            <button type="submit" className={invitation ? '' : 'primary'}>Play</button>
            <button type="button" onClick={practise}>Practice alone</button>
          </div>
        </form>
        <form className="panel" onSubmit={(e) => { e.preventDefault(); joinRoom(code) }}>
          <h2>Play online</h2>
          <p className="quiet">{invitation ? 'You have been invited. Choose your name, then join.' : 'Open a room and invite up to 9 others, or join theirs with its code.'}</p>
          <div className="row">
            <label htmlFor="code">Code</label>
            <input id="code" type="text" className="code" maxLength={8} value={code} autoComplete="off" autoCapitalize="characters" spellCheck={false}
              onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button type="submit" className={invitation ? 'primary' : ''} disabled={!code.trim()}>Join</button>
          </div>
          <div className="buttons"><button type="button" onClick={createRoom}>Create a room</button></div>
        </form>
      </div>
      <div className="buttons extra">
        <button type="button" onClick={() => setDialog('settings')}>Settings</button>
        <button type="button" onClick={() => setDialog('controls')}>Show controls</button>
        {way && <button type="button" onClick={way === 'ask' ? install : () => setDialog('install')}>Install the app</button>}
      </div>
      <Version />
      {dialog === 'settings' && <Dialog title="Settings" onClose={close}><Dangers explain /><SoundSettings /></Dialog>}
      {dialog === 'controls' && <Dialog title="Controls" onClose={close}><Controls /></Dialog>}
      {dialog === 'install' && way in BY_HAND && (
        <Dialog title="Install the app" onClose={close}>
          <ol className="steps">{BY_HAND[way].map((step) => <li key={step}>{step}</li>)}</ol>
        </Dialog>
      )}
    </main>
  )
}

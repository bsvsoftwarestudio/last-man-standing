import { useState, useSyncExternalStore } from 'react'
import { install, installWay, onInstallChange } from '../pwa/install.js'
import { changeSettings, play, practise } from './actions.js'
import { ArenaChoice } from './ArenaPicker.jsx'
import { Dialog } from './Dialog.jsx'
import { invitedTo, joinRoom } from './online.js'
import { Blood, Controls, Difficulty, Rules, SoundSettings } from './Settings.jsx'
import { Ranking } from './Ranking.jsx'
import { CreateRoom, RoomList } from './RoomList.jsx'
import { ShareButton } from './ShareButton.jsx'
import { useStore } from './store.js'
import { Version } from './Version.jsx'

const invitation = invitedTo()

const BY_HAND = {
  iphone: ['Tap the Share button of the browser.', 'Choose "Add to Home Screen".', 'Tap Add. The game is now among your apps.'],
  mac: ['Open the File menu of Safari.', 'Choose "Add to Dock".', 'Click Add. The game is now in the Dock.'],
}

export function Menu() {
  const { name, bots } = useStore((s) => s.settings)
  const { handle, me } = useStore((s) => s.ranking)
  const error = useStore((s) => s.error)
  const [code, setCode] = useState(invitation)
  const [dialog, setDialog] = useState(null) // 'rooms' | 'create' | 'ranking' | 'settings' | 'controls' | 'install'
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
            <input id="name" type="text" maxLength={12} value={handle ?? name} autoComplete="off" readOnly={!!handle} title={handle ? 'Your handle in the ranking' : undefined}
              onChange={(e) => changeSettings({ name: e.target.value })} />
          </div>
          <div className="row">
            <label htmlFor="bots">Bots</label>
            <input id="bots" type="range" min="1" max="9" value={bots}
              onChange={(e) => changeSettings({ bots: Number(e.target.value) })} />
            <output htmlFor="bots">{bots}</output>
          </div>
          <Difficulty />
          <ArenaChoice />
          <div className="buttons">
            <button type="submit" className={invitation ? '' : 'primary'}>Play</button>
            <button type="button" onClick={practise}>Practice alone</button>
          </div>
        </form>
        <form className="panel" onSubmit={(e) => { e.preventDefault(); joinRoom(code) }}>
          <h2>Play online</h2>
          <p className="quiet">{invitation ? 'You have been invited. Choose your name, then join.' : 'Join a room that is open to everybody, or create your own for up to 10 players.'}</p>
          <div className="buttons">
            <button type="button" onClick={() => setDialog('rooms')}>Open rooms</button>
            <button type="button" onClick={() => setDialog('create')}>Create a room</button>
          </div>
          <div className="row">
            <label htmlFor="code">Code</label>
            <input id="code" type="text" className="code" maxLength={8} value={code} autoComplete="off" autoCapitalize="characters" spellCheck={false}
              onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button type="submit" className={invitation ? 'primary' : ''} disabled={!code.trim()}>Join</button>
          </div>
        </form>
      </div>
      <div className="buttons extra">
        <button type="button" onClick={() => setDialog('ranking')}>Ranking{me?.place ? <b className="place"> #{me.place}</b> : null}</button>
        <button type="button" onClick={() => setDialog('settings')}>Settings</button>
        <button type="button" onClick={() => setDialog('controls')}>Show controls</button>
        <ShareButton label="Share the game" text="Play Last Man Standing with me" url={`${window.location.origin}/`} />
        {way && <button type="button" onClick={way === 'ask' ? install : () => setDialog('install')}>Install the app</button>}
      </div>
      <Version />
      {dialog === 'rooms' && <RoomList onClose={close} onCreate={() => setDialog('create')} />}
      {dialog === 'create' && <CreateRoom onClose={close} />}
      {dialog === 'ranking' && <Ranking onClose={close} />}
      {dialog === 'settings' && <Dialog title="Settings" columns onClose={close}><Rules explain /><Blood /><SoundSettings /></Dialog>}
      {dialog === 'controls' && <Dialog title="Controls" onClose={close}><Controls /></Dialog>}
      {dialog === 'install' && way in BY_HAND && (
        <Dialog title="Install the app" onClose={close}>
          <ol className="steps">{BY_HAND[way].map((step) => <li key={step}>{step}</li>)}</ol>
        </Dialog>
      )}
    </main>
  )
}

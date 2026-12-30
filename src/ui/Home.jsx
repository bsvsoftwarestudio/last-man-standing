// The front page: one large button into a game with others, and everything else behind a clear name.
import { useState, useSyncExternalStore } from 'react'
import { SHOW_TUNING } from '../game/tuning.js'
import { install, installWay, onInstallChange } from '../pwa/install.js'
import { play, practise } from './actions.js'
import { ArenaChoice } from './ArenaPicker.jsx'
import { Dialog } from './Dialog.jsx'
import { Icon } from './Icon.jsx'
import { invitedTo, joinRoom, playNow } from './online.js'
import { Account } from './PlayerName.jsx'
import { Portrait } from './Portrait.jsx'
import { Ranking } from './Ranking.jsx'
import { isOpen, withName } from './ranking.js'
import { CreateRoom, RoomList } from './RoomList.jsx'
import { Bots, Controls, Dangers, GameType, PersonalSettings } from './Settings.jsx'
import { ShareButton } from './ShareButton.jsx'
import { setStore, useStore } from './store.js'
import { Version } from './Version.jsx'

const BY_HAND = {
  iphone: ['Tap the Share button of the browser.', 'Choose "Add to Home Screen".', 'Tap Add. The game is now among your apps.'],
  mac: ['Open the File menu of Safari.', 'Choose "Add to Dock".', 'Click Add. The game is now in the Dock.'],
}

let invitation = invitedTo()

function Player({ onOpen }) {
  const { handle, me } = useStore((s) => s.ranking)
  if (!isOpen) return null
  return (
    <button type="button" className="player" onClick={handle ? onOpen : () => withName(() => {})}>
      <Portrait color="#ff5d5d" />
      {handle ? <span><b>{handle}</b>{me?.place && <small>Place {me.place.toLocaleString('en')} this month</small>}</span> : <span><b>Choose a player name</b></span>}
    </button>
  )
}

function Offline({ onClose }) {
  return (
    <Dialog title="Play offline" columns onClose={onClose} action={<button type="button" className="primary" onClick={() => withName(play)}>Start</button>}>
      <p className="quiet across">Alone against bots, also without an internet connection. Playing online earns more points.</p>
      <ArenaChoice />
      <GameType alone />
      <Bots />
      <Dangers />
    </Dialog>
  )
}

const HowToPlay = ({ onClose }) => (
  <Dialog title="How to play" columns onClose={onClose}>
    <ul className="tips">
      <li>You start with only a knife. Run and find a weapon.</li>
      <li>In a <b>timed game</b> you come back after a knockout, and the best score wins. In <b>last man standing</b> you have one life.</li>
      <li>Hits to the legs slow you down. White boxes with a red cross heal.</li>
      <li>Watch out for red lights: that is where the arena strikes.</li>
    </ul>
    <div className="how"><Controls /></div>
  </Dialog>
)

export function Home() {
  const error = useStore((s) => s.error)
  const [invited, setInvited] = useState(invitation)
  const [dialog, setDialog] = useState(null) // 'rooms' | 'create' | 'ranking' | 'settings' | 'help' | 'offline' | 'account' | 'install'
  const way = useSyncExternalStore(onInstallChange, installWay)
  const close = () => setDialog(null)
  const accept = () => withName(() => {
    invitation = '' // used up, whatever comes of it
    setInvited('')
    joinRoom(invited)
  })
  return (
    <main className="home">
      <img className="team" src="/front/team.webp" alt="" width="1500" height="900" draggable="false" />
      <div className="top"><Version /><Player onOpen={() => setDialog('account')} /></div>
      <h1>Last Man <span>Standing</span></h1>
      <div className="ways">
        {error && (
          <div className="error-box" role="alert"><p>{error}</p><button type="button" className="round" aria-label="Close" onClick={() => setStore({ error: null })}><Icon name="close" /></button></div>
        )}
        {invited ? (
          <button type="button" className="primary play" onClick={accept}><Icon name="play" /><span>Join your friend<small>You are invited to room {invited}</small></span></button>
        ) : (
          <button type="button" className="primary play" onClick={() => withName(playNow)}><Icon name="play" /><span>Play now<small>Straight into a game with others</small></span></button>
        )}
        <div className="buttons">
          <button type="button" onClick={() => setDialog('rooms')}><Icon name="search" />Find a room</button>
          <button type="button" onClick={() => setDialog('create')}><Icon name="plus" />Create a room</button>
        </div>
        <nav className="buttons">
          <button type="button" onClick={() => setDialog('ranking')}><Icon name="trophy" />Ranking</button>
          <button type="button" onClick={() => setDialog('help')}><Icon name="help" />How to play</button>
          <button type="button" onClick={() => setDialog('settings')}><Icon name="settings" />Settings</button>
        </nav>
      </div>
      <footer>
        <button type="button" className="link" onClick={() => setDialog('offline')}>Play offline</button>
        <ShareButton className="link" label="Share the game" text="Play Last Man Standing with me" url={`${window.location.origin}/`} />
        {way && <button type="button" className="link" onClick={way === 'ask' ? install : () => setDialog('install')}>Install the app</button>}
        {SHOW_TUNING && <button type="button" className="link" onClick={practise}>Practice alone</button>}
      </footer>
      {dialog === 'rooms' && <RoomList onClose={close} onCreate={() => setDialog('create')} />}
      {dialog === 'create' && <CreateRoom onClose={close} />}
      {dialog === 'ranking' && <Ranking onClose={close} />}
      {dialog === 'account' && <Account onClose={close} />}
      {dialog === 'settings' && <Dialog title="Settings" onClose={close}><PersonalSettings /></Dialog>}
      {dialog === 'help' && <HowToPlay onClose={close} />}
      {dialog === 'offline' && <Offline onClose={close} />}
      {dialog === 'install' && way in BY_HAND && (
        <Dialog title="Install the app" onClose={close}>
          <ol className="steps">{BY_HAND[way].map((step) => <li key={step}>{step}</li>)}</ol>
        </Dialog>
      )}
    </main>
  )
}

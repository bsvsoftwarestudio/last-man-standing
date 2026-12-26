import { useState } from 'react'
import { changeSettings, play, practise } from './actions.js'
import { createRoom, invitedTo, joinRoom } from './online.js'
import { ArenaChoice, Controls, Difficulty, SoundSettings } from './Settings.jsx'
import { useStore } from './store.js'
import { Version } from './Version.jsx'

const invitation = invitedTo()

export function Menu() {
  const { name, bots, difficulty } = useStore((s) => s.settings)
  const error = useStore((s) => s.error)
  const [code, setCode] = useState(invitation)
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
          <SoundSettings />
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
        <section className="panel" aria-label="Controls">
          <Controls />
        </section>
      </div>
      <Version />
    </main>
  )
}

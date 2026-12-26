import { changeSettings, play, practise } from './actions.js'
import { Controls, SoundSettings } from './Settings.jsx'
import { useStore } from './store.js'
import { Version } from './Version.jsx'

const LEVELS = ['easy', 'normal', 'hard']

export function Menu() {
  const { name, bots, difficulty } = useStore((s) => s.settings)
  const error = useStore((s) => s.error)
  return (
    <main className="screen">
      <h1>Last Man <span>Standing</span></h1>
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
          <fieldset className="row">
            <legend>Difficulty</legend>
            {LEVELS.map((level) => (
              <label key={level} className="choice">
                <input type="radio" name="difficulty" checked={difficulty === level}
                  onChange={() => changeSettings({ difficulty: level })} />
                <span>{level[0].toUpperCase() + level.slice(1)}</span>
              </label>
            ))}
          </fieldset>
          <SoundSettings />
          {error && <p className="error" role="alert">{error}</p>}
          <div className="buttons">
            <button type="submit" className="primary">Play</button>
            <button type="button" onClick={practise}>Practice alone</button>
          </div>
        </form>
        <section className="panel" aria-label="Controls">
          <Controls />
        </section>
      </div>
      <Version />
    </main>
  )
}

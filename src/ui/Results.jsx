import { backToMenu, isYou, play } from './actions.js'
import { ScoreLine } from './Ranking.jsx'
import { RoomButtons } from './Room.jsx'
import { useStore } from './store.js'

export function Results() {
  const { winnerId, standings, respawn } = useStore((s) => s.results)
  const room = useStore((s) => s.room)
  const winner = standings.find((p) => p.id === winnerId)
  const best = isYou(winnerId) ? 'You did best!' : winner ? `${winner.name} did best` : 'A draw'
  const last = isYou(winnerId) ? 'You are the last one standing!' : winner ? `${winner.name} wins` : 'Nobody wins'
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Results">
      <div className="dialog results">
        <header><h2 style={{ color: winner?.color }}>{respawn ? best : last}</h2></header>
        <div className="body">
        <table>
          <thead><tr><th>Place</th><th>Player</th>{respawn && <th>Score</th>}<th>Knockouts</th>{respawn && <th>Times out</th>}<th>Accuracy</th></tr></thead>
          <tbody>
            {standings.map((p) => (
              <tr key={p.id} className={isYou(p.id) ? 'you' : ''}>
                <td>{p.place}</td>
                <td style={{ color: p.color }}>{p.name}</td>
                {respawn && <td><b>{Math.round(p.credit * 100)}</b></td>}
                <td>{p.kills}</td>
                {respawn && <td>{p.deaths}</td>}
                <td>{p.shots ? `${Math.round((p.hits / p.shots) * 100)}%` : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ScoreLine />
        </div>
        {room ? <RoomButtons /> : (
          <footer className="buttons">
            <button type="button" className="primary" onClick={play}>Play again</button>
            <button type="button" onClick={backToMenu}>Front page</button>
          </footer>
        )}
      </div>
    </div>
  )
}

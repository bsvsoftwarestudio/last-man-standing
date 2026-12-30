import { useEffect, useState } from 'react'
import { Dialog } from './Dialog.jsx'
import { explain, getBoard, KEPT_FOR, isOpen, withName } from './ranking.js'
import { useStore } from './store.js'

const PERIODS = [['month', 'This month'], ['all', 'All time']]
const number = (n) => n.toLocaleString('en')
const rounds = (n) => `${n} ${n === 1 ? 'round' : 'rounds'}`

function Row({ row, you }) {
  return (
    <tr className={you ? 'you' : ''}>
      <td>{number(row.place)}</td>
      <td>{row.name}</td>
      <td><b>{number(row.points)}</b></td>
      <td>{number(row.rounds)}</td>
      <td className="more">{number(row.wins)}</td>
      <td className="more">{number(row.kills)}</td>
      <td className="more">{row.shots ? `${Math.round((row.hits / row.shots) * 100)}%` : '–'}</td>
    </tr>
  )
}

// How old the list is. It is kept for a while, to stay within the free plan.
function Updated({ at }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10_000)
    return () => clearInterval(timer)
  }, [])
  const minutes = Math.floor(Math.max(0, now - at) / 60_000)
  const time = new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return <p className="quiet updated">Updated at {time} ({minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : 'over an hour ago'}). New scores can take up to {KEPT_FOR} minutes to show here.</p>
}

function Board() {
  const handle = useStore((s) => s.ranking.handle)
  const { waiting, problem } = useStore((s) => s.ranking)
  const [period, setPeriod] = useState('month')
  const [found, setFound] = useState({}) // { period, board, error }
  useEffect(() => {
    let gone = false
    getBoard(period).then((board) => ({ board }), (error) => ({ error: explain(error) }))
      .then((result) => { if (!gone) setFound({ period, ...result }) })
    return () => { gone = true }
  }, [period, handle, waiting])
  const { board, error } = found.period === period ? found : {}
  const isMe = (row) => !!handle && row.name.toLowerCase() === handle.toLowerCase()
  const listed = board?.rows.some(isMe)
  return (
    <>
      <fieldset className="row choices tabs">
        <legend className="hidden-text">Period</legend>
        {PERIODS.map(([id, label]) => (
          <label key={id} className="choice">
            <input type="radio" name="period" checked={period === id} onChange={() => setPeriod(id)} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      {handle && waiting > 0 && <p className="quiet" role="status">{rounds(waiting)} waiting to be sent. {problem}</p>}
      {!board && <p className="quiet" role="status">{error ?? 'Looking up the ranking…'}</p>}
      {board && !board.rows.length && <p className="quiet">Nobody is on this list yet. The first round counts!</p>}
      {board?.rows.length > 0 && (
        <table className="ranking">
            <thead><tr><th>Place</th><th>Player</th><th>Points</th><th>Rounds</th><th className="more">Wins</th><th className="more">Knockouts</th><th className="more">Accuracy</th></tr></thead>
            <tbody>{board.rows.map((row) => <Row key={row.id} row={row} you={isMe(row)} />)}</tbody>
            {handle && !listed && board.me && <tfoot><Row row={board.me} you /></tfoot>}
          </table>
      )}
      {board && <Updated key={board.at} at={board.at} />}
      {board?.old && <p className="quiet">This list may be out of date: the ranking cannot be reached.</p>}
    </>
  )
}

export function Ranking({ onClose }) {
  const waiting = useStore((s) => s.ranking.waiting)
  return (
    <Dialog title="Ranking" wide onClose={onClose}>
      {isOpen ? <Board /> : <p className="quiet">The ranking is not open yet. {waiting > 0 && `${rounds(waiting)} already counted on this device will be added when it is.`}</p>}
    </Dialog>
  )
}

// Under the results of a round that counts.
export function ScoreLine() {
  const score = useStore((s) => s.score)
  const { handle, me, problem } = useStore((s) => s.ranking)
  const [open, setOpen] = useState(false)
  if (!score) return null
  const place = score.sent && me?.place ? `This month: ${number(me.points)}, place ${number(me.place)}.` : handle ? problem ?? 'Sending…' : 'Saved on this device.'
  return (
    <div className="score">
      <p role="status"><b>+{score.points} {score.points === 1 ? 'point' : 'points'}</b> <span className="quiet">{place}</span></p>
      {handle || !isOpen ? <button type="button" className="small" onClick={() => setOpen(true)}>Ranking</button>
        : <button type="button" className="small" onClick={() => withName(() => {})}>Choose a player name</button>}
      {open && <Ranking onClose={() => setOpen(false)} />}
    </div>
  )
}

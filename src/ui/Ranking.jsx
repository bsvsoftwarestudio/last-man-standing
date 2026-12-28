import { useEffect, useState } from 'react'
import { Dialog } from './Dialog.jsx'
import { explain, getBoard, KEPT_FOR, isHandle, isOpen, myCode, removeMe, showCode, signIn, signOut, signUp } from './ranking.js'
import { ShareButton } from './ShareButton.jsx'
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

// children: more for the row of periods.
function Board({ children }) {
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
        {children}
      </fieldset>
      {handle && waiting > 0 && <p className="quiet" role="status">{rounds(waiting)} waiting to be sent. {problem}</p>}
      {!board && <p className="quiet" role="status">{error ?? 'Looking up the ranking…'}</p>}
      {board && !board.rows.length && <p className="quiet">Nobody is on this list yet. The first round counts!</p>}
      {board?.rows.length > 0 && (
        <div className="scroll" tabIndex={0} role="region" aria-label="Ranking">
          <table className="ranking">
            <thead><tr><th>Place</th><th>Player</th><th>Points</th><th>Rounds</th><th className="more">Wins</th><th className="more">Knockouts</th><th className="more">Accuracy</th></tr></thead>
            <tbody>{board.rows.map((row) => <Row key={row.id} row={row} you={isMe(row)} />)}</tbody>
            {handle && !listed && board.me && <tfoot><Row row={board.me} you /></tfoot>}
          </table>
        </div>
      )}
      {board && <Updated key={board.at} at={board.at} />}
      {board?.old && <p className="quiet">This list may be out of date: the ranking cannot be reached.</p>}
    </>
  )
}

// Taking a handle, or going on with one from another device.
function Join() {
  const waiting = useStore((s) => s.ranking.waiting)
  const [known, setKnown] = useState(false)
  const [handle, setHandle] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await (known ? signIn(handle, code) : signUp(handle))
    } catch (problem) {
      setError(explain(problem))
      setBusy(false)
    }
  }
  return (
    <form className="join" onSubmit={submit}>
      <p className="quiet">
        {known ? 'Type your handle and the private code that came with it.'
          : `Choose a handle to join the ranking${waiting ? `, with the ${rounds(waiting)} you have already played` : ''}. Everybody can see it, with your score.`}
      </p>
      <div className="row">
        <label htmlFor="handle">Handle</label>
        <input id="handle" type="text" maxLength={12} value={handle} autoComplete="username" autoCapitalize="none" spellCheck={false}
          onChange={(e) => setHandle(e.target.value.replace(/[^A-Za-z0-9_]/g, ''))} />
        {!known && <button type="submit" className="primary" disabled={busy || !isHandle(handle)}>Join</button>}
      </div>
      {known && (
        <div className="row">
          <label htmlFor="handle-code">Code</label>
          <input id="handle-code" type="text" className="code" maxLength={12} value={code} autoComplete="current-password" autoCapitalize="characters" spellCheck={false}
            onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button type="submit" className="primary" disabled={busy || !isHandle(handle) || !code.trim()}>Sign in</button>
        </div>
      )}
      {!known && <p className="quiet">3 to 12 letters, digits or _.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="small" onClick={() => { setKnown(!known); setError('') }}>{known ? 'I need a new handle' : 'I already have a handle'}</button>
    </form>
  )
}

const LOST = 'If you lose the code and every device you are signed in on, your score cannot be recovered.'

function Code() {
  const handle = useStore((s) => s.ranking.handle)
  const code = showCode(myCode())
  return (
    <>
      <p>Handle <b>{handle}</b>, private code <b className="code private">{code}</b></p>
      <p className="quiet">You need both to go on with your score on another device, or after installing the game again. Keep the code to yourself. {LOST}</p>
      <ShareButton label="Copy or save the code" text={`Last Man Standing. Handle: ${handle}, private code: ${code}`} done="Copied" />
    </>
  )
}

function Mine() {
  const handle = useStore((s) => s.ranking.handle)
  const [shown, setShown] = useState('') // 'code' | 'out' | 'delete'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toggle = (what) => { setShown(shown === what ? '' : what); setError('') }
  const erase = async () => {
    setBusy(true)
    try {
      await removeMe()
    } catch (e) {
      setError(explain(e))
      setBusy(false)
    }
  }
  return (
    <div className="join">
      <div className="buttons extra">
        <button type="button" className="small" onClick={() => toggle('code')}>{shown === 'code' ? 'Hide my code' : 'Show my code'}</button>
        <button type="button" className="small" onClick={() => toggle('out')}>Sign out</button>
        <button type="button" className="small" onClick={() => toggle('delete')}>Delete my score</button>
      </div>
      {shown === 'code' && <Code />}
      {shown === 'out' && (
        <>
          <Code />
          <button type="button" className="primary" onClick={signOut}>I have kept my code: sign out {handle}</button>
        </>
      )}
      {shown === 'delete' && (
        <>
          <p>This deletes {handle} and its score for good, on every device.</p>
          <button type="button" className="primary" disabled={busy} onClick={erase}>Delete for good</button>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

export function Ranking({ onClose }) {
  const handle = useStore((s) => s.ranking.handle)
  const waiting = useStore((s) => s.ranking.waiting)
  const [seen, setSeen] = useState(myCode()) // the code that need not be shown any more
  const [account, setAccount] = useState('') // the handle whose buttons are shown
  const isNew = !!handle && myCode() !== seen
  return (
    <Dialog title="Global ranking" wide focusClose={false} onClose={onClose}>
      {!isOpen && <p className="quiet">The global ranking is not open yet. {waiting > 0 && `${rounds(waiting)} already counted on this device will be added when it is.`}</p>}
      {isOpen && isNew && (
        <div className="join">
          <p>You are in the ranking!</p>
          <Code />
          <button type="button" className="primary" onClick={() => setSeen(myCode())}>I have kept my code</button>
        </div>
      )}
      {isOpen && !isNew && (
        <>
          {!handle && <Join />}
          {handle && account === handle && <Mine />}
          <Board>{handle && <button type="button" className="small account" aria-expanded={account === handle} onClick={() => setAccount(account === handle ? '' : handle)}>My handle</button>}</Board>
        </>
      )}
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
      <button type="button" className="small" onClick={() => setOpen(true)}>{handle || !isOpen ? 'Ranking' : 'Join the ranking'}</button>
      {open && <Ranking onClose={() => setOpen(false)} />}
    </div>
  )
}

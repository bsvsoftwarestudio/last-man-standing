// Everybody plays under a name of their own, which is also their place in the ranking. In the code it is called a handle.
import { useState } from 'react'
import { Dialog } from './Dialog.jsx'
import { changeName, explain, isHandle, myCode, removeMe, showCode, signIn, signOut, signUp } from './ranking.js'
import { ShareButton } from './ShareButton.jsx'
import { getStore, setStore, useStore } from './store.js'

const NameInput = ({ value, onChange, enterKeyHint = 'go' }) => (
  <input type="text" autoFocus maxLength={12} value={value} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint={enterKeyHint}
    onChange={(e) => onChange(e.target.value.replace(/[^A-Za-z0-9_]/g, ''))} />
)

function Code() {
  const handle = useStore((s) => s.ranking.handle)
  const code = showCode(myCode())
  return (
    <>
      <p className="ticket"><span>Player name <b>{handle}</b></span><span>Private code <b className="code private">{code}</b></span></p>
      <p className="quiet">You need both to play under this name on another device, or after installing the game again. Keep the code to yourself. Without it, a lost name and its score cannot be recovered.</p>
      <ShareButton label="Copy or save the code" text={`Last Man Standing. Player name: ${handle}, private code: ${code}`} done="Copied" />
    </>
  )
}

// Asked for on the way into a game: see withName in ranking.js. Afterwards that goes on by itself.
export function AskName() {
  const waiting = useStore((s) => s.ranking.waiting)
  const [step, setStep] = useState('new') // 'new' | 'known' | 'code'
  const [name, setName] = useState(() => {
    const { name: before } = getStore().settings
    return isHandle(before) && before.toLowerCase() !== 'you' ? before : ''
  })
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState(null)
  const close = () => setStore({ asking: null })
  const goOn = () => {
    const then = getStore().asking
    close()
    then?.()
  }
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      if (step === 'known') {
        await signIn(name, code)
        return goOn()
      }
      await signUp(name)
      setStep('code')
    } catch (error) {
      setProblem(error)
    }
    setBusy(false)
  }
  if (step === 'code') {
    return (
      <Dialog title={`Welcome, ${getStore().ranking.handle}!`} onClose={goOn} action={<button type="button" className="primary" onClick={goOn}>I have kept my code: continue</button>}>
        <p>This is your private code. Please keep it.</p>
        <Code />
      </Dialog>
    )
  }
  const known = step === 'known'
  // The name is right, or may be: only the list of names is out of reach.
  const unreachable = problem && !['taken', 'wrong'].includes(problem.reason)
  return (
    <Dialog title={known ? 'Welcome back' : 'Choose your player name'} onClose={close}>
      <form className="ask" onSubmit={submit}>
        <p className="quiet">
          {known ? 'Type your player name and the private code that came with it.'
            : `Others see it in the game and in the ranking.${waiting ? ` The ${waiting} ${waiting === 1 ? 'round' : 'rounds'} you have already played will count for it.` : ''}`}
        </p>
        <label>Player name
          <NameInput value={name} onChange={setName} enterKeyHint={known ? 'next' : 'go'} />
        </label>
        {known ? (
          <label>Private code
            <input type="text" className="code" maxLength={12} value={code} autoComplete="current-password" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="go"
              onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
        ) : <p className="quiet">3 to 12 letters, digits or _. No e-mail address or password needed.</p>}
        {problem && <p className="error" role="alert">{explain(problem)}</p>}
        <button type="submit" className="primary" disabled={busy || !isHandle(name) || (known && !code.trim())}>{busy ? 'One moment…' : known ? 'Sign in' : 'Continue'}</button>
        {unreachable && <button type="button" onClick={goOn}>Go on without a name for now</button>}
        <button type="button" className="link" onClick={() => { setStep(known ? 'new' : 'known'); setProblem(null) }}>{known ? 'I need a new player name' : 'I already have a player name'}</button>
      </form>
    </Dialog>
  )
}

function ChangeName({ onDone }) {
  const handle = useStore((s) => s.ranking.handle)
  const [name, setName] = useState(handle)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setProblem('')
    try {
      await changeName(name)
      onDone()
    } catch (error) {
      setProblem(explain(error))
      setBusy(false)
    }
  }
  return (
    <form className="ask" onSubmit={submit}>
      <label>New player name<NameInput value={name} onChange={setName} /></label>
      <p className="quiet">3 to 12 letters, digits or _. Your score and private code stay the same. On your other devices, sign out and then in again with the new name. Others can then take the old one.</p>
      {problem && <p className="error" role="alert">{problem}</p>}
      <button type="submit" className="primary" disabled={busy || !isHandle(name) || name === handle}>{busy ? 'One moment…' : 'Save new name'}</button>
    </form>
  )
}

export function Account({ onClose }) {
  const handle = useStore((s) => s.ranking.handle)
  const [shown, setShown] = useState('') // 'name' | 'out' | 'delete'
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const erase = async () => {
    setBusy(true)
    try {
      await removeMe()
      onClose()
    } catch (e) {
      setProblem(explain(e))
      setBusy(false)
    }
  }
  return (
    <Dialog title="Your player name" onClose={onClose}>
      <Code />
      <div className="buttons">
        <button type="button" className="small" aria-expanded={shown === 'name'} onClick={() => setShown('name')}>Change my name</button>
        <button type="button" className="small" aria-expanded={shown === 'out'} onClick={() => setShown('out')}>Sign out</button>
        <button type="button" className="small" aria-expanded={shown === 'delete'} onClick={() => setShown('delete')}>Delete my name and score</button>
      </div>
      {shown === 'name' && <ChangeName onDone={() => setShown('')} />}
      {shown === 'out' && <button type="button" className="primary" onClick={() => { signOut(); onClose() }}>I have kept my code: sign out {handle}</button>}
      {shown === 'delete' && (
        <>
          <p>This deletes {handle} and its score for good, on every device.</p>
          <button type="button" className="primary" disabled={busy} onClick={erase}>Delete for good</button>
        </>
      )}
      {problem && <p className="error" role="alert">{problem}</p>}
    </Dialog>
  )
}

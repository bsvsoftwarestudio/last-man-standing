import { useState } from 'react'

const NOTES = { copied: 'Link copied', failed: 'Could not copy it' }

// Uses the share menu of a phone or tablet, and otherwise copies the link. Returns what happened.
async function share(text, url) {
  try {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title: 'Last Man Standing', text, ...(url && { url }) })
      return 'shared'
    }
    await navigator.clipboard.writeText(url ?? text)
    return 'copied'
  } catch (error) {
    return error?.name === 'AbortError' ? 'cancelled' : 'failed'
  }
}

// Without a url, it is about the text itself; `done` is what to say once that is copied.
// Says for a moment what happened, in place of its own label.
export function ShareButton({ label, text, url, done = NOTES.copied, className, children }) {
  const [note, setNote] = useState('')
  const press = async () => {
    const result = await share(text, url)
    setNote(result === 'copied' ? done : NOTES[result] ?? '')
    setTimeout(() => setNote(''), 2500)
  }
  return <button type="button" className={className} onClick={press}>{children}<span role="status">{note || label}</span></button>
}

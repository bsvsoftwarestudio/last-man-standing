import { useState } from 'react'

const NOTES = { copied: 'Link copied', failed: 'Could not copy the link' }

// Uses the share menu of a phone or tablet, and otherwise copies the link. Returns what happened.
async function share(text, url) {
  try {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title: 'Last Man Standing', text, url })
      return 'shared'
    }
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch (error) {
    return error?.name === 'AbortError' ? 'cancelled' : 'failed'
  }
}

// Says for a moment what happened, in place of its own label.
export function ShareButton({ label, text, url }) {
  const [note, setNote] = useState('')
  const press = async () => {
    setNote(NOTES[await share(text, url)] ?? '')
    setTimeout(() => setNote(''), 2500)
  }
  return <button type="button" onClick={press}><span role="status">{note || label}</span></button>
}

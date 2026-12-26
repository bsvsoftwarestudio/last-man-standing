import { useEffect, useState } from 'react'

/* global __VERSION__, __COMMIT__ */

// Which version this is, and whether the server has a newer one.
export function Version() {
  const [status, setStatus] = useState('')
  useEffect(() => {
    let gone = false
    const compare = async () => {
      try {
        const latest = await (await fetch('/version.json', { cache: 'no-store' })).json()
        const same = latest.version === __VERSION__ && latest.commit === __COMMIT__
        if (!gone) setStatus(same ? 'up to date' : `version ${latest.version} (${latest.commit}) is on its way: stay on this screen`)
      } catch {
        if (!gone) setStatus('') // offline, or in development
      }
    }
    compare()
    return () => { gone = true }
  }, [])
  return <p className="version">Version {__VERSION__} ({__COMMIT__}){status && `, ${status}`}</p>
}

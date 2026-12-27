import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { loadBuiltIn } from './game/levels.js'
import './pwa/install.js' // early, so as not to miss the browser's offer
import { startUpdates, whatToResume } from './pwa/update.js'
import { play } from './ui/actions.js'
import { App } from './ui/App.jsx'
import { createRoom, joinRoom } from './ui/online.js'
import { sync } from './ui/ranking.js'
import { getStore } from './ui/store.js'
import './ui/styles.css'

const root = createRoot(document.getElementById('root'))
root.render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// After an update taken on the way into a round or a room, carry straight on into it.
const resume = whatToResume()
if (resume === 'play') setTimeout(play)
else if (resume === 'create') setTimeout(createRoom)
else if (resume.startsWith('join:')) setTimeout(() => joinRoom(resume.slice(5)))
startUpdates()
setTimeout(sync, 2000) // after what the menu needs
loadBuiltIn(getStore().settings.arena) // gets the arena ready while the menu is open

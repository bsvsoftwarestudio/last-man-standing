import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { shouldResumeRound, startUpdates } from './pwa/update.js'
import { play } from './ui/actions.js'
import { App } from './ui/App.jsx'
import './ui/styles.css'

const root = createRoot(document.getElementById('root'))
root.render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// After an update taken on the way into a rematch, carry straight on into it.
if (shouldResumeRound()) setTimeout(play)
startUpdates()

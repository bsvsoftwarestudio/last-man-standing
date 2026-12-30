import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon.jsx'

// A pop-up over the page. The title with its cross and the buttons below stay in sight while the rest scrolls.
// Escape and a click beside it close it too. action: the buttons below. wide: room for a list or a grid.
// columns: two of them where there is little height.
// Keys pressed in it do nothing elsewhere, as in the pause menu or another pop-up underneath.
export function Dialog({ title, wide, columns, action, onClose, children }) {
  const panel = useRef(null)
  useEffect(() => { if (!panel.current.contains(document.activeElement)) panel.current.focus() }, [])
  // Outside the page's own forms, which must not react to what is pressed or typed here.
  return createPortal(
    <div className="overlay" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose() }} onSubmit={(e) => e.stopPropagation()}
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`dialog ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}>
        <header><h2>{title}</h2><button type="button" className="round" aria-label="Close" onClick={onClose}><Icon name="close" /></button></header>
        <div className={`body ${columns ? 'columns' : ''}`}>{children}</div>
        {action && <footer className="buttons">{action}</footer>}
      </div>
    </div>,
    document.body,
  )
}

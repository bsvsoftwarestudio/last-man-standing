import { createPortal } from 'react-dom'

// A pop-up over the menu or the room. Whatever is in an element with the class "scroll" scrolls, so the
// title and the button stay in sight. focusClose: false when something inside takes the focus.
// action: buttons before the one that closes it.
// Keys pressed in it do nothing elsewhere, as in the pause menu or another pop-up underneath.
// columns: two of them on a phone on its side, so that nothing has to scroll.
export function Dialog({ title, wide, columns, focusClose = true, action, closeLabel = 'Close', onClose, children }) {
  // Outside the page's own forms, which must not react to what is pressed or typed here.
  return createPortal(
    <div className="screen overlay" role="dialog" aria-modal="true" aria-label={title}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose() }} onSubmit={(e) => e.stopPropagation()}>
      <div className={`panel ${wide ? 'wide' : ''} ${columns ? 'columns' : ''}`}>
        <h2>{title}</h2>
        {children}
        <div className="buttons">
          {action}
          <button type="button" className={focusClose ? 'primary' : ''} autoFocus={focusClose} onClick={onClose}>{closeLabel}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

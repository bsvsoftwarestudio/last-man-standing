import { createPortal } from 'react-dom'

// A pop-up over the menu or the room. Whatever is in an element with the class "scroll" scrolls, so the
// title and the button stay in sight. focusClose: false when something inside takes the focus.
export function Dialog({ title, wide, focusClose = true, onClose, children }) {
  // Outside the page's own forms, which must not react to what is pressed or typed here.
  return createPortal(
    <div className="screen overlay" role="dialog" aria-modal="true" aria-label={title}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose() }} onSubmit={(e) => e.stopPropagation()}>
      <div className={wide ? 'panel wide' : 'panel'}>
        <h2>{title}</h2>
        {children}
        <div className="buttons"><button type="button" className={focusClose ? 'primary' : ''} autoFocus={focusClose} onClick={onClose}>Close</button></div>
      </div>
    </div>,
    document.body,
  )
}

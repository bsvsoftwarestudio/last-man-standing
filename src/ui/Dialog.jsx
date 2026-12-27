// A pop-up over the menu or the room.
export function Dialog({ title, onClose, children }) {
  return (
    <div className="screen overlay" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      <div className="panel">
        <h2>{title}</h2>
        {children}
        <div className="buttons"><button type="button" className="primary" autoFocus onClick={onClose}>Close</button></div>
      </div>
    </div>
  )
}

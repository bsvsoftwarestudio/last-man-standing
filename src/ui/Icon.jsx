// Small line drawings for buttons.
const SHAPES = {
  play: <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" strokeLinejoin="round" />,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  trophy: <><path d="M7 4h10v6a5 5 0 0 1-10 0zM12 15v5M8 20h8" /><path d="M7 6H3.5c0 3.5 1.5 5 4 5M17 6h3.5c0 3.5-1.5 5-4 5" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.3 9.2a2.8 2.8 0 1 1 3.9 2.7c-.8.4-1.2.9-1.2 1.9M12 17v.2" /></>,
  settings: <path d="M4 7h9m5 0h2M4 17h2m5 0h9M15.5 4.5v5M8.5 14.5v5" />,
  public: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18" /></>,
  private: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  back: <path d="m15 5-7 7 7 7" />,
  share: <path d="M12 15V4m0 0L8 8m4-4 4 4M5 12v7h14v-7" />,
}

export const Icon = ({ name }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SHAPES[name]}</svg>
)

// Which Firebase project keeps the global ranking. These are not secret: every visitor's browser gets them, and
// firestore.rules decides what anybody may do. Null until the project has been set up; see the README.
export const FIREBASE = null

// Handles become addresses here, on the game's own domain, so nobody else can get their post. firestore.rules has it too.
export const HANDLE_DOMAIN = 'players.last-man-standing-2026.web.app'

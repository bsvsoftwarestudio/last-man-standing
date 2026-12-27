// Which Firebase project keeps the global ranking. These are not secret: every visitor's browser gets them, and
// firestore.rules decides what anybody may do. Null would mean that there is no ranking; see the README.
export const FIREBASE = {
  apiKey: 'AIzaSyBafQqn1trMcl-JpICbu47cC6gpYvkEPYA',
  authDomain: 'last-man-standing-2026.firebaseapp.com',
  projectId: 'last-man-standing-2026',
  appId: '1:178515327769:web:bb46a2109b0ae743ed6388',
}

// Handles become addresses here, on the game's own domain, so nobody else can get their post. firestore.rules has it too.
export const HANDLE_DOMAIN = 'players.last-man-standing-2026.web.app'

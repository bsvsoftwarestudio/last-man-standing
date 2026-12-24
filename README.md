# Last Man Standing

A platform arena shooter that runs in the browser. Up to 10 characters, one arena, one winner. This version is single player against 1 to 9 bots, and it can be installed and played offline.

## Set up
You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev
```

Open the address it prints. The "Network" address works from other devices on the same network, though installing and offline play need HTTPS or `localhost`.

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | Local development |
| `npm run build` | Production build into `dist` |
| `npm run preview` | Try the production build locally |
| `npm test` | Run all tests once |
| `npm run lint` | Check the code for common mistakes |
| `npm run icons` | Redraw the app icons |
| `npm run deploy` | Test, build, then deploy to Firebase Hosting |

## Controls
| Action | Keys |
|---|---|
| Move | A D or ← → |
| Jump | W, ↑ or Space |
| Drop, or walk past stairs | S or ↓ |
| Shoot | F or J |
| Open or close door | E or K |
| Mute | M |
| Pause | Esc or P |

You start with 8 bullets and 100 health. Each hit takes 20, and slows you down. Green boxes hold ammo.

## Practice alone
"Practice alone" on the menu starts a round with no bots and no ending. Sliders change speed, jumping and gravity as you play. They affect practice only: to keep values you like, choose "Copy values" and paste them over the same lines in the `player` section of `src/config.js`, then run `npm test`.

## Changing the game
- Rules and tuning: `src/config.js`
- The arena: `src/level/levels/foundry.json`. `npm test` reports what is wrong with a broken level.
- How the code is organised: `CLAUDE.md`

## Deploy to Firebase Hosting
The free Spark plan is enough. First time only:

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com) and stay on the Spark plan.
2. Log in: `npx firebase-tools@16 login`
3. Link this folder to the project: `npx firebase-tools@16 use --add`

Then, for every release:

```
npm run deploy
```

Players get the new version the next time they are on the menu. A round is never interrupted. The first visit downloads about 0.5 MB.

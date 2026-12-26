# Last Man Standing

2D arena shooter PWA: JavaScript, React, Vite, Phaser. Everything must stay free: no paid services, assets or accounts.
**Iteration 1 is built. Iterations 2 and 3 are designed for, not built.** Do not start one unless asked.

## Commands
npm only (never yarn, pnpm or bun); commit `package-lock.json`.
`npm run dev` (also on the local network), `npm run build`, `npm run preview`, `npm test`, `npm run lint`, `npm run icons`, `npm run deploy`.
Run `npm test` and `npm run build` before calling anything finished.

## Never without asking
Create a Firebase project, deploy, push to GitHub, or use anything needing Firebase's Blaze plan. Never commit secrets.

## Architecture rules
- `src/sim`, `src/level`, `src/bots`, `src/net` are pure: no Phaser, React or browser APIs. `tests/architecture.test.js` enforces it.
- All rules live in the simulation: `step(state, inputsByPlayerId)` at a fixed 60 steps per second. It changes the state in place and returns events.
- Phaser (`src/game`) only draws, animates and plays sounds. It never decides hits, health or pickups. No Phaser physics.
- React (`src/ui`) does menus and HUD. Never re-render it every frame: `setHud` drops unchanged values.
- Humans, bots and remote players all act through the same input object (`src/sim/input.js`, packs to one byte).
- Use player IDs. Never assume there is only one human.
- State is plain JSON. Randomness comes from the seeded generator in the state (bots keep their own seed). Lifts and escalators depend only on `state.tick`.
- Must give identical results everywhere: only `+ - * /`, `Math.sqrt`, `Math.imul`, rounding and min/max. No `Math.sin`, `Math.random` or `Date`.
- All rule values go in `src/config.js`. Units are pixels and steps.
- The game talks to the referee only through the transport interface (`src/net/transport.js`). `Host` is the referee and is reusable by a remote one.

- Practice mode (one player, no ending) changes `CONFIG.player` live through `src/game/tuning.js`. That is the only place allowed to alter config; it resets before every real round.

- Down means crawl on floors and lifts, and drop through on stairs and escalators. `chooseStance` in `src/sim/movement.js` decides; lying down changes the height bullets, doors and ceilings see (`bodyHeight`), never the walking width.
- Hits are to the `legs` or `body`. Leg wounds count extra in `mobility`, which sets speed and jump height; nobody ever moves worse than at `CONFIG.health.crippled`.

- Items (ammo, health, grenades, machine guns) all use the level's `ammo` points. `src/sim/items.js` places them at random, with the timings in `CONFIG.items`.
- All damage goes through `damage` in `src/sim/combat.js`, one victim at a time, so there is always exactly one winner.
- A door somebody has gone through locks for `CONFIG.door.lockFor` steps once shut.

- Touch screens (`src/game/view.js`): the canvas fills the screen and a camera follows the player, always covering the edges. On-screen controls (`src/ui/TouchControls.jsx`) write to `src/game/touch.js`, which is merged with the keyboard into the same input. Computers keep the whole arena in view.

## Levels
- Plain JSON, never code. Block types, properties and ranges are in `src/level/schema.js`.
- `validateLevel` / `parseLevel` is the only gate. Treat every imported or received level as untrusted, and use only the clean copy it returns.
- `navgraph.js` finds routes by running the real movement code at several fitness levels; a link's `needs` is the least fitness that manages it, and bots only plan links they are fit for. The validator and bots share it. Never hard-code paths.
- Levels need only be fully reachable by a healthy player. A badly hurt one jumps about 24 px (over a half-height box, 22, not a full one, 44), is slower than an escalator, and may have to go round. The built-in arena keeps a way round to every platform, so no round gets stuck.
- Changing movement values can make levels invalid; the tests show it.
- Derived data (geometry, route graph) is cached per level object, so never edit a level object in place; make a new one.

## Updates
Raise `version` in `package.json` in every pull request that changes the game. The build writes it, with the commit, to the menu and to `version.json`.
`src/pwa/update.js` applies new versions only on the menu or on the way into a rematch, never during a round, even if another tab updates first. Keep `index.html`, `sw.js` and the manifest `no-cache` in `firebase.json`.

## Iteration 1 (built)
One human against 1 to 9 bots (easy, normal, hard), keyboard or touch, installable, offline, one built-in arena. Decided: no round time limit.

## Iteration 2 (not built): online multiplayer
- 2 to 10 players on separate computers, joining with a room code.
- WebRTC data channels, with PeerJS's free service for introductions. The room creator's browser is host and referee.
- Clients send only inputs. The host decides movement, hits, health, ammo and pickups.
- Compact binary snapshots about 20 times a second over unordered, unreliable channels; a reliable channel for joins, level data, eliminations and results.
- The host sends the level on joining (validate it). Players on another game version are told to update.
- A bullet is sent once, when fired; each computer simulates its flight.
- Clients predict their own movement and correct from the host. Others are drawn about 100 ms behind, interpolated.
- The introduction service and transport must each be replaceable (Firebase, WebSocket).

## Iteration 3 (not built): level editor
- Drag and drop the existing blocks, snapped to a grid, with undo and adjustable properties.
- A Test play button. Levels must pass the validator before hosting, with clear messages (errors carry the block's index).
- Save any number of levels in IndexedDB; import and export files. Host a game on any saved level.
- Optional later: a public online library, possibly on Firebase.

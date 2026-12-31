# Last Man Standing

2D arena shooter PWA: JavaScript, React, Vite, Phaser. Everything must stay free: no paid services, assets or accounts.
**Iterations 1 and 2 are built. Iteration 3 is designed for, not built.** Do not start it unless asked.

## Commands
npm only (never yarn, pnpm or bun); commit `package-lock.json`.
`npm run dev` (also on the local network), `npm run build`, `npm run preview`, `npm test`, `npm run lint`, `npm run icons`, `npm run thumbnails`, `npm run front`, `npm run deploy`.
Run `npm test` and `npm run build` before calling anything finished.

## Never without asking
Create a Firebase project, deploy, push to GitHub, or use anything needing Firebase's Blaze plan. Never commit secrets.

## Architecture rules
- `src/sim`, `src/level`, `src/bots`, `src/net`, `src/score` are pure: no Phaser, React or browser APIs. `tests/architecture.test.js` enforces it.
- All rules live in the simulation: `step(state, inputsByPlayerId)` at a fixed 60 steps per second. It changes the state in place and returns events.
- Phaser (`src/game`) only draws, animates and plays sounds. It never decides hits, health or pickups. No Phaser physics.
- React (`src/ui`) does menus and HUD. Never re-render it every frame: `setHud` drops unchanged values.
- Humans, bots and remote players all act through the same input object (`src/sim/input.js`, packs to one byte).
- Use player IDs. Never assume there is only one human.
- State is plain JSON. Randomness comes from the seeded generator in the state (bots keep their own seed). Lifts and escalators depend only on `state.tick`.
- Must give identical results everywhere: only `+ - * /`, `Math.sqrt`, `Math.imul`, rounding and min/max. No `Math.sin`, `Math.random` or `Date`.
- All rule values go in `src/config.js`. Units are pixels and steps.
- The game talks to the referee only through the transport interface (`src/net/transport.js`). `Host` is the referee, wherever it runs.
- Get levels in the interface from `src/game/levels.js`: it checks them on another thread (seconds of work on a phone) and keeps the result. Show the loading screen before anything slow.

- Practice mode (one player, no ending) can change `CONFIG.player` live through `src/game/tuning.js`. The button for it and its sliders are hidden from players by `SHOW_TUNING`; keep the code. That is the only place allowed to alter config; it resets before every real round.

- Down means crawl on floors and lifts, and drop through on stairs and escalators. Nobody ever falls through a lift. `chooseStance` in `src/sim/movement.js` decides; lying down changes the height bullets, doors and ceilings see (`bodyHeight`), never the walking width.
- Hits are to the `legs` or `body`. Leg wounds count extra in `mobility`, which sets speed and jump height; nobody ever moves worse than at `CONFIG.health.crippled`.

- Items (health, grenades and every gun) appear at the level's `ammo` points; what a knocked out player leaves behind (`dropItems`) lies anywhere and has `point: -1`. Use a pickup's `x`, `y` and `amount`. `src/sim/items.js` places them at random, with the timings in `CONFIG.items`.
- Weapons: `src/sim/weapons.js`. `ROUNDS` lists the guns by rank, from the pistol (`gun`) up, and says where a player's rounds for each are kept; the knife ranks below them all and is always there. Everybody starts with only the knife. `player.gun` is the chosen one, `weapon(player)` the one in hand: the knife once the chosen one is empty. Tapping one in the display (`chooseWeapon` in `touch.js`) presses "switch" until it is in hand, since an input has no room for more. Picking one up never changes what is in hand: only the player does that, or running out. A new gun needs a place in `ROUNDS`, a config section (`maxRounds`, `cooldown`, damage fields; or `deadly`, `explodes`, `single`), an entry in `items`, art and a name (`gunArt.js`), a hold (`characterArt.js`), and entries in `SHOTS` and `ITEMS` (`ArenaScene.js`). Items, snapshots and the display follow from `ROUNDS`.
- `single` guns fire once for each press, so that one picked up while the key is held does not go off by itself.
- The knife: `stab` in `combat.js`, after everybody has moved. For players elsewhere it goes by where they saw the others (`player.trail`). Stabs are not counted as shots.
- Explosions, of grenades and rockets alike, start with `explode` in `combat.js` and hurt through `hurt` in `grenades.js`. A rocket goes off once, at the same place for everybody.
- All damage goes through `damage` in `src/sim/combat.js`, one victim at a time, so there is always exactly one winner.
- Portals (`portal` blocks, two with the same `pair`) act inside `moveBody`, so prediction and route finding include them. They are doorways in the arena's side walls (`x` 0 or 1920), and `CONFIG.portal.reach` covers everything up to the wall, so nobody can get behind one. `body.portal` is the one somebody has just come out of, which does nothing until they step away. Shots do not pass through.
- One-way lifts: a `lift` block with `cars` above 1. They only go up. `getGeometry` makes one lift per platform and groups them in `geom.shafts`. Use `liftMove` for how far a platform moved: it is 0 on the step it wraps back to the start, so nobody is carried along. In the route graph such a lift has a node per floor it passes, joined by `ride` links.
- Rules a player can choose: `fallDamage`, `hazards` and `respawn` (shown to players as the "Game": "Last man standing" or "Timed"), in the settings, the state, and `rules` in a room (`cleanRules` in `room.js`). All are on by default for players (`DEFAULT_SETTINGS` in `store.js`), and off for a state made without them.
- Respawning (`respawn`, the third such rule): `src/sim/respawn.js`, values in `CONFIG.respawn`. Such a round has no last one standing: it ends when its time is up (`minutes`, at most `mostMinutes`, 0 for endless, which players cannot choose; `state.endTick`), through `transport.end()` (host or solo player only), or, unless `state.open`, when everybody else has left. A client waits for the referee's `over`, whatever its own clock says. `credit` tells who did best; keep it in step on clients through `countKnockout`. Anything new about a player that starts afresh with each life belongs in `newLife`. What is dropped lies there for a limited time, so items do not pile up.
- Falls: `CONFIG.fall`, measured from `player.highest`. Links in the route graph have a `height`, and `findRoute` avoids harmful falls when given the bot's health.
- Hazards: `hazard` blocks, `src/sim/hazards.js`. They depend only on `state.tick`, and warn before they strike. Each theme draws its own in `src/game/hazardArt.js`. The validator checks them, but routes ignore them.
- Bots (`src/bots/bot.js`) avoid crowds and prefer somebody on their own: `CONFIG.bots.crowd`. After changing them, check that whole rounds still finish: two bots can keep each other from getting anywhere, as on either side of a door.
- A door somebody has gone through locks for `CONFIG.door.lockFor` steps once shut.

- Touch screens (`src/game/view.js`): the canvas fills the screen and a camera follows the player, always covering the edges (`MARGIN`: sky above for the display, ground below for the controls). On-screen controls (`src/ui/TouchControls.jsx`; a button that goes away must let go of its key) write to `src/game/touch.js`, which is merged with the keyboard into the same input. Computers keep the whole arena in view. Anything at the top must stay below `--covered` (`styles.css`): iPads draw their status bar or window buttons over the page, and do not always say so (`ipad-app`, set in `install.js`; `ipadApp` in `view.js` also gives them more sky).

- The front page (`src/ui/Home.jsx`): "Play now" is the main way to play, online; "Play offline" stays small. `playNow` in `online.js` joins an open public game, or else opens a public room and starts it at once (`openOwn`); `prepareQuick` gets an arena ready before that. A name comes first: put anything that starts playing inside `withName` (`src/ui/ranking.js`), which asks for one (`AskName` in `PlayerName.jsx`) and then goes on. It can only be put off when names cannot be reached.
- Players read "player name", never "handle"; the code still says handle. They read "front page", since "Menu" is the one during a round.
- `src/ui/menu.css` styles the pages and pop-ups, `styles.css` the round. Every pop-up is a `Dialog`: a title with a cross, a `.body` that scrolls, and buttons (`action`) that always stay in view. Anything opened from one that covers the page needs a higher `z-index` than `.overlay`. Check changes at 568x320, 390x844, a tablet both ways, and a computer.
- Safari lays out differently from Chrome: a picture with a height in % inside a grid row can become as tall as the page. Put it in a frame, as `.team` does. Playwright's WebKit, installed outside the project, shows this on Windows.
- To change a starting value in `DEFAULT_SETTINGS` for those who have played before as well, add it to `RENEWED` and raise `EDITION` (`store.js`).

- Players can change the controls, on their own device only (`keys`, `letters`, `layout` in the settings; `null` means the usual ones). `src/game/keys.js`: which key or mouse button does what; ask `actionOf`, and show keys with `keyNames`, never fixed text. `src/game/layout.js`: places and sizes of the on-screen controls, used by both `TouchControls.jsx` and `ButtonEditor.jsx`. A new action or button needs a place in both files.
- During a round nothing on the page may zoom or pan (`touch-action` in `styles.css`): the on-screen controls go away at a knockout with both thumbs still down.
- Use `div`s with `role="radiogroup"` (`Row` in `Settings.jsx`) rather than `fieldset` for a name with choices beside it: browsers place a `legend` differently.

- All art is drawn in code on canvases, once, and kept as textures: `characterArt.js`, `gunArt.js`, `itemArt.js`, `arenaArt.js`, with shared helpers in `draw.js`. No `ctx.filter`: Safari has none. `SHARP` and `DETAIL` in `view.js` say how finely, so give images their size through `part()` or a scale, never by their pixels.
- The pictures on the front page (`public/front`) come from `scripts/make-front.js`, drawn with the game's own art (`drawSoldier`, the backdrops): run `npm run front` after changing how soldiers look.
- The icons come from `scripts/icon.svg`; `npm run icons` needs an installed Edge or Chrome. It opens the browser as a guest: otherwise a page with the owner's e-mail address can end up in the picture.
- `makeFinder` in `ArenaScene.js` shows players where they are at the start of a round.
- Soldiers have no arms in their body frames: arms and gun are a second sprite on top. Their art must match `player.height`, `legHeight` and the bullet heights in the config.
- `src/game/effects.js` holds what only pleases the eye, blood included. It may use `Math.random`. Blood is each player's own setting (`some` by default), never one of the room's `rules`.

## Levels
- Plain JSON, never code. Block types, properties and ranges are in `src/level/schema.js`.
- `validateLevel` / `parseLevel` is the only gate. Treat every imported or received level as untrusted, and use only the clean copy it returns.
- `navgraph.js` finds routes by running the real movement code at several fitness levels; a link's `needs` is the least fitness that manages it, and bots only plan links they are fit for. The validator and bots share it. Never hard-code paths.
- Levels need only be fully reachable by a healthy player. A badly hurt one jumps about 24 px (over a half-height box, 22, not a full one, 44), is slower than an escalator, and may have to go round. The built-in arenas keep a way round to every platform, so no round gets stuck: put a half-height box on both sides of each full one.
- Where stairs and a floor on their other side end at the same height, leave a gap of about 80 px: less has no headroom on the stairs, more cannot be jumped. Stairs as steep as 180 by 190 make that possible.
- Everywhere must be reachable without a harmful fall. `tests/arena.js` checks both.
- Keep the floors beside a lift clear of stair tops, or people cannot step on and off. Platforms of a one-way lift need `CONFIG.level.carSpacing` between them.
- Changing movement values can make levels invalid; the tests show it.
- Derived data (geometry, route graph) is cached per level object, so never edit a level object in place; make a new one.

- The jungle, space, reef, retro and arcade themes each have a file in `src/game/looks`, scenery included. A theme can draw its own stairs, lift shafts, lifts, doors and side walls: see the top of `themes.js`. One-way shafts must show that they only go up.
- A new built-in arena needs its JSON file, a place in `src/level/levels/index.js`, a theme in `THEMES` (`schema.js`) and `LOOKS` (`src/game/themes.js`), a backdrop (`src/game/backdrops.js`), a hazard style and falling thing (`hazardArt.js`), a picture (`npm run thumbnails`), and a `tests/arena-*.test.js`. Themes only change looks. Keep doors clear of boxes: the validator does not check that. The arena picker (`src/ui/ArenaPicker.jsx`) shows whatever is in `BUILT_IN`.

## Global ranking
- Points: `src/score/points.js`, values in `CONFIG.points`. `startRound` calls `onCounted` once per round; practice does not count. Rounds with respawning count by `credit`, with a win for whoever did best at the end (`hasWon`), and `asRounds` splits long ones to stay within the limits of `firestore.rules`.
- Rounds wait in `src/score/outbox.js` (in the browser's storage) until sent, never lost or counted twice. `src/ui/ranking.js` ties it to the screens.
- `src/online/firebase.js`, `ranking.js` and `lobby.js` are the only files that know Firebase's libraries; they are loaded only when needed. Settings: `firebaseSettings.js`; `null` means the ranking is not open yet.
- A handle is a Firebase account with a made-up address (unique), and the private code is its password. Changing it (`changeName`) changes the address, so the account, score and code stay; Firebase refuses that while the project's e-mail enumeration protection is on. Never add real e-mail addresses.
- No server: `firestore.rules` is the only referee. Its numbers (405 points and 20 seconds a round, 50 rounds at once) must match `points.js` and `outbox.js`. Test changes to it in Firebase's emulator (needs Java 25), with a build made with `VITE_RANKING_EMULATOR=1`.
- Stay inside the free Spark plan: a list is kept for 10 minutes, and a round costs 2 writes and a few reads.
- `Dialog` is drawn outside the page's forms (a portal).

## Updates
Raise `version` in `package.json` in every pull request that changes the game. The menu shows it; the build writes it, with the commit, to `version.json`.
`src/pwa/update.js` applies new versions only on the menu or on the way into a rematch, never during a round, even if another tab updates first. Keep `index.html`, `sw.js` and the manifest `no-cache` in `firebase.json`.

## Iteration 1 (built)
One human against 1 to 9 bots (easy, normal, hard), keyboard or touch, installable, offline, ten built-in arenas. Decided: no time limit, except the one players can choose for rounds with respawning.

## Iteration 2 (built): online multiplayer
- `src/net/room.js`: members, versions, the arena (the host can change it between rounds), starting rounds. Refuses a handle that is already in the room (`twice`); a client only claims its handle, so never trust it for more. `hostTransport.js` / `clientTransport.js`: a round. `wire.js`: message formats, and the checks on everything received. All pure; `tests/net.test.js` runs them over a pretend network with delay and loss.
- Joining a timed round while it goes on: the client says `ready` once it has the arena; `enter` in `room.js`, `host.js` and `clientTransport.js` adds them with `addPlayer`, alive from the next step and shielded for `CONFIG.respawn.welcome`; they see nothing before they are in. Players are only ever added at the end of `state.players` and never taken out (`left` instead), because snapshots go by that order; at most `CONFIG.match.mostInRound`. A bot makes way when there are ten. Snapshots may have more or fewer players than a client knows of: `fitPlayers`. Such a round is `open`, and may begin with the host alone (`fewestFor`).
- Public rooms are listed in Firestore under `rooms`: `src/online/lobby.js` (an entry can only be changed with a key that only its room knows; `playing` must reach it, because "Play now" goes by that), `src/net/lobby.js` (checks on what others wrote), `announce` in `src/ui/online.js`. A sign of life every 90 seconds; keep reads and writes low.
- `src/online/peer.js` is the only file that knows PeerJS. When no route is found it tries once more through the relay alone. It gives out Links (`transport.js`), so another service or transport replaces just that file. `src/ui/online.js` ties it to the screens.
- `src/online/servers.js` holds the STUN servers and the TURN relay, whose values come from `.env.local`. PeerJS's built-in relays are dead. Test changes to connecting with `VITE_TURN_ONLY=1` as well: two browsers on one computer always connect directly and prove nothing about real networks.
- The room creator's browser is host and referee, also while its page is hidden (`src/online/awake.js`). Clients send only inputs, each marked with the step it is for. Late or missing ones repeat the last, and count as let go after 30 steps, except the keys in `ONCE` (`src/sim/input.js`: jump, door, throw, swap). Those must never seem let go and pressed again because of a break, or grenades throw themselves.
- Snapshots go out every 2 steps on a channel that may lose them; `sendFast` leaves them out while older ones are still waiting. Joins and starts go on the reliable one. Events go on both, and the client uses whichever copy comes first.
- `state.tick` on a client runs ahead of the host, so inputs arrive in time; `keepTime` and `rate` keep it there. A hiccup must not move the clock: it runs slightly faster or slower, and jumps only when far out. Own movement, shots, grenades and doors, and all lifts, are shown at that time. Everything of others is shown slightly behind the newest snapshot (more on an unsteady connection, judged over ten seconds, up to `CONFIG.net.maxDelay`), at its real speed; when snapshots are missing `guess` carries on, and wrong guesses are blended away; their events wait until then.
- Clients report how far behind they see others. The host keeps it in `player.delay`, and `moveBullets` and `hurt` judge hits on that player by what they saw. It is 0 for the host and bots, which changes nothing.
- After every snapshot a client replays its own inputs through `moveBody`, `shoot` and `throwGrenade`. New state that affects a player's own movement or shooting must go into `writeSnapshot`, and new events into `EVENTS` in `wire.js`.
- Mobile data holds messages up and then delivers them all at once. The "no jerks" tests in `tests/net.test.js` pretend so (`hold`, `every`, `few`); keep them passing.
- `relay/worker.js` is an optional helper on Cloudflare that hands out day-long relay passwords. The game asks it only if `VITE_RELAY_URL` is set in `.env.local`. It is not set up; never do so without asking.
- Players must have the same `version`, because both sides run the same rules.
- No pausing online, and no updates while in a room.

## Iteration 3 (not built): level editor
- Drag and drop the existing blocks, snapped to a grid, with undo and adjustable properties.
- A Test play button. Levels must pass the validator before hosting, with clear messages (errors carry the block's index).
- Save any number of levels in IndexedDB; import and export files. Host a game on any saved level.
- Optional later: a public online library, possibly on Firebase.

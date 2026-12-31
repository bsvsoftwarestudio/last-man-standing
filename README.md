# Last Man Standing

A platform arena shooter that runs in the browser. Up to 10 characters, ten arenas, one winner. Play online with up to 9 other people and bots, or offline against 1 to 9 bots. It can be installed.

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
| `npm run icons` | Redraw the app icons from `scripts/icon.svg` (needs Edge or Chrome) |
| `npm run thumbnails` | Redraw the pictures of the arenas for the arena picker (needs Edge or Chrome) |
| `npm run front` | Redraw the pictures on the front page from the game's own art (needs Edge or Chrome) |
| `npm run deploy` | Test, build, then deploy the game and the rules of the ranking to Firebase |

## Controls
| Action | Keys |
|---|---|
| Move | ← → or A D |
| Jump | ↑ or W |
| Lie down and crawl | Hold ↓ or S |
| Drop off stairs | ↓ or S |
| Shoot or stab | Space |
| Throw grenade | G |
| Switch weapon | Ctrl (Option on a Mac) or Q |
| Open or close door | Shift or E |
| Mute | M |
| Pause | Esc or P |

To change them, choose "Settings" on the front page, or pause, and then "Change keys". Each action has room for two keys, or buttons of the mouse. Esc always opens the menu. "Reset" brings back the keys above. Your choice is kept on that device only.

### On a phone or tablet
Hold it sideways. Slide your left thumb to move, and slide down to crawl or drop off stairs. The buttons on the right fire, jump, throw grenades, switch weapons and open doors. You can also tap a weapon at the top of the screen to take it in hand. The Door button lights up when a door is in reach. "Wide view" shows the whole width of the arena, and "Close up" goes back.

To move the stick and the buttons or change their sizes, choose "Settings" on the front page, or pause, and then "Move or resize the buttons". This too is kept on that device only.

For full screen, install the game. Playing in a browser tab instead makes the browser show its own message about leaving full screen, which the game cannot hide. To install, choose "Install the app" on the front page. It appears only where the browser can install the game and it is not running as an app already. On an iPhone, iPad or Mac with Safari it explains the steps, because Safari does not let a page do it. An app installed before version 1.1.0 may need removing and installing again.

You start with 100 health and only a knife, so run and find a weapon first. A pistol's hit to the body takes 6. A hit to the legs takes only 3, but slows you more and makes you limp. The more you are hurt, the slower you walk and the lower you jump. Shots from somebody standing pass over anybody lying down. Shots fired lying down hit the legs, and are stopped by low boxes. Doors close behind you, and cannot be opened again for 5 seconds.

Items appear at random places through the round: weapons, hand grenades, and white boxes that give back 25 health. The weapons, from the lowest in rank to the highest:

| Weapon | What it does | Rounds in each, and the most you can carry |
|---|---|---|
| Knife | Takes 20, so five stabs, from whoever is right in front of you. You always have it | |
| Pistol | 6 to the body, 3 to the legs | 20, 60 |
| Machine gun | Fires for as long as the key is held: 3 to the body, 1 to the legs | 40, 80 |
| Sniper rifle | One fast shot that knocks out whoever it hits, wherever it hits them and from any distance | 1, 3 |
| Shotgun | 80 to the body right next to somebody, only 8 far away | 2, 6 |
| Bazooka | Its rocket goes off like a grenade on the first person, box, door or wall it meets. It flies through stairs and escalators | 1, 3 |

Picking up a weapon adds it to what you carry, but does not change what is in your hand: switch to it whenever you like. When one runs out, you have the knife in hand, whatever else you carry. Whoever is knocked out leaves everything they carried behind for others.

A grenade or a rocket kills anybody within about a body length of it, and hurts those a little further away. That includes you, but it does not reach through walls or floors.

"Play now" picks an arena for you. Choose one yourself in a room you create, or when you play offline:

| Arena | What is special |
|---|---|
| The Foundry | Doors, stairs and escalators |
| Galleria Mall | Escalators, stairs and short lifts around two one-way lifts |
| Funfair Park | A one-way lift on each side, a roller coaster of stairs, two pairs of portals |
| Crystal Cave | Ledges at many heights, short lifts, three pairs of portals |
| High Rise | Girders with gaps, a one-way hoist on each side |
| Jungle Canopy | Branches to climb instead of stairs, platforms hauled up by ropes, no escalators |
| Star Station | A one-way lift through the middle, escalators, four pairs of portals |
| Sunken Temple | Stone stairs and many short lifts carried by bubbles |
| Neon Sunset | Straight out of the eighties: 17 short lifts, 10 escalators, four pairs of portals and no stairs |
| Pixel Arcade | Inside an old computer game: seven low storeys, 20 short lifts, 12 escalators and a portal at both ends of every storey |

Long lifts only go up. Several platforms follow each other, and each one starts again from the bottom. To come down, use the stairs, or step off the side: nobody falls through a lift. Short lifts go up and down.

Portals are glowing doorways in the arena's side walls. Walk into one and you come out of the other one in the same colour. Step out of it before going back. Bullets and grenades do not go through.

## Play
- **Play now** takes you straight into a game with others. If no open game can be joined, it opens a public room and starts at once with 5 bots, so that others can join you.
- **Find a room** lists the open rooms, and takes the code of a private one.
- **Create a room** lets you choose the arena and the rules, also to play alone with bots.
- **Play offline**, at the bottom, is against bots only and needs no connection.

The first time, the game asks for a [player name](#global-ranking), so that your points count in the ranking. Without a connection you can play offline first and choose the name later.

## Play with friends
To tell others about the game, choose "Share the game" on the front page. To play together:
1. One person chooses "Create a room", and who can join:
   - **Everybody** (public): it is listed under "Find a room", with the host's name.
   - **Only people I invite** (private): they need its 5-letter code, or the link from "Invite".
2. The others choose "Find a room" and then "Join", or type the code, or open the link. Everybody must have the same version of the game: the front page shows it.
3. The person who opened the room can add bots, and starts each round. A [timed game](#timed-games) can be joined at any time. If the last one standing wins, whoever joins during a round waits for the next one. You can be in a room on one device at a time.

Good to know:
- The game runs in the browser of whoever opened the room. They should have the best connection, and keep the page open: on a phone, switching to another app stops the round for everybody. If they leave, the room closes.
- While you wait in a room, and on the "Menu" during a round, everybody but the host sees how good their connection is. Below 100 ms feels immediate. Through the relay it is slower, the more so the further away the relay is. Once a round is under way it also says how steady it is:
  - "uneven": updates are being held up and then all arrive at once, as often happens on mobile data. The game hides this by showing the others slightly later.
  - "late": the share of updates that still came too late. A few percent does not show.
  - "(TCP)" after "relay": the network blocks the faster way (UDP), so expect more hiccups.
- There is no pausing online. "Menu" only opens a menu over the round.
- Browsers connect directly to each other, so players in a room can technically find out each other's internet address. That includes strangers in a public room. Make it private to play only with people you know.
- Connecting uses [PeerJS](https://peerjs.com)'s free public service. No account is needed, but there is no guarantee that it is always available.
- Many networks, mobile data above all, do not allow direct connections. Those players need the relay below.

### The list of open rooms
It is kept in the same Firebase database as the [ranking](#setting-it-up), and shares its free 50,000 reads and 20,000 writes a day. An open public room writes about 40 times an hour, and looking at the list reads each room in it every 20 seconds. If a day's share is used up, codes and links still work. A room that disappears without a word leaves the list after 4 minutes. Its rules are in `firestore.rules`, which `npm run deploy` sends along. To remove a rude entry, delete it in the Firebase console under `rooms`.

### The relay
A relay (a "TURN server") passes the game along when two networks cannot connect directly. PeerJS's own relays no longer exist, so the game needs one of its own. [ExpressTURN](https://www.expressturn.com) has a free plan of 1000 GB a month.

1. Create a free account there. Its dashboard shows a server address, a username and a password.
2. Make a file called `.env.local` in this folder, with your own values:
   ```
   VITE_TURN_URLS=free.expressturn.com:3478
   VITE_TURN_USERNAME=your-username
   VITE_TURN_PASSWORD=your-password
   ```
3. Build and deploy again. Every computer you deploy from needs this file.

Git ignores the file. The values can still be read in the published page, because browsers need them, so do not use that password anywhere else. To check that the relay works, add `VITE_TURN_ONLY=1`, run `npm run dev` and join a room from a second browser: it then never connects directly. Remove the line afterwards.

### A relay near every player (optional, not set up)
ExpressTURN's free relay seems to be in Europe only, so players far from there take a long detour. [Cloudflare's relay](https://developers.cloudflare.com/realtime/turn/) connects each player to its nearest location. Its passwords last two days at most, so a small helper has to hand them out: `relay/worker.js`. The game is ready for it.

**Check the cost first.** The first 1000 GB a month are free, then it is $0.05 per GB. See whether Cloudflare asks for a payment card, and whether you can set a limit, before you decide. The helper only answers pages on your own address, but somebody determined can get round that and use up your allowance.

1. Create a Cloudflare account. Under Realtime > TURN Server, create a TURN key, and keep the ID and secret it shows.
2. Under Workers, create a Worker, and replace its code with that of `relay/worker.js`.
3. In the Worker's settings, add the secrets `TURN_KEY_ID` and `TURN_KEY_API_TOKEN`, and the variable `GAME_ORIGINS`: the game's addresses, such as `https://your-game.web.app,https://your-game.firebaseapp.com`.
4. Add the Worker's address to `.env.local`, then build and deploy again:
   ```
   VITE_RELAY_URL=https://your-worker.your-name.workers.dev
   ```

Keep the ExpressTURN values: the game uses them when the helper does not answer within 3 seconds.

## Global ranking
Every round against bots or people earns points, also offline. Practising alone does not.
- **Outlasting an opponent:** 20 points for a person, 10 for a hard bot, 6 for a normal one, 2 for an easy one.
- **A knockout:** half of what the average opponent is worth.
- **Accuracy:** up to 50% more. Fewer than 5 shots count as 5.
- You may leave once you have been knocked out: the round still counts. Leaving earlier gives nothing.
- Timed games have other rules: see [Timed games](#timed-games).

"Ranking" on the front page shows the best 50 of this month and of all time, and your own place. To play, you choose a player name that nobody else has. The game gives you a private code with it: with both, you can go on with your score on another device or after installing the game again. There is no e-mail address and no password, so **a lost code cannot be replaced**. To see the code again, or to change your name, tap your name at the top of the front page. A new name keeps your score and code; the old one becomes free for others. Rounds played before choosing a name, or offline, wait on the device and are sent later. They count for the month in which they arrive.

Under the list you can see when it was last updated. It is kept for up to 10 minutes, so new scores may take that long to show.

Browsers report their own scores. The rules in `firestore.rules` refuse impossible ones, but cannot tell whether a round was really played.

### Setting it up
It uses Firebase's free Spark plan (50,000 reads and 20,000 writes a day; about 10,000 rounds). When a day's share is used up, rounds wait on the devices. Nothing is ever billed on this plan. Until it is set up, rounds are only counted on each device.

1. In the [Firebase console](https://console.firebase.google.com), open your project. Under Authentication > Sign-in method, switch on "Email/Password". Leave "Email link" off. The game uses it behind the scenes, without real addresses. Under Authentication > Settings > User actions, switch off "Email enumeration protection": with it on, players cannot change their names. It would protect nothing here, since the addresses are made up from names that everybody can see.
2. Under Firestore Database, create a database: Standard edition, production mode. Its location cannot be changed later.
3. Under Project settings > General > Your apps, add a web app. Copy the `firebaseConfig` it shows into `src/online/firebaseSettings.js`. These values are not secret.
4. If your project is not `last-man-standing-2026`, change the address in `firebaseSettings.js` and in `firestore.rules`: both must be the same.
5. Run `npm run deploy`.

To remove a cheater or a rude name, delete their entry in Firestore under `players` and under `months`, and disable their account in Authentication, or they can come back with it.

## Timed games
In a room, or before playing offline, choose what "Game" to play. It is "Timed", 5 minutes, unless you change it:
- **Last man standing:** one life each, and the last one left wins. In a room, people can only join before the round starts.
- **Timed:** it lasts 1 to 10 minutes, and people can join a room at any time, also while the game is going on.

Whoever is knocked out of a timed game comes back after 3 seconds, far from the others, with full health and only the knife. For 2 seconds nothing can hurt them, unless they shoot first.

The time left is shown during the game, and whoever did best when it is up comes first. "End round" in the menu of the round ends it sooner; in a room, only whoever opened it can do that and set the time. The host can also begin alone. If somebody joins when there are ten already, a bot makes way.

Being knocked out costs points, so living long pays:
- Each knockout scores 100. Each further one without being knocked out in between scores 25 more than the one before, up to 200.
- Each time you are knocked out costs 50.

So 4 knockouts in one life score 550. The same 4, with 3 times out in between, score 250.

These rounds count for the global ranking too, for what you did in them: the score (never below 0), times half of what the average opponent is worth, with the same bonus for accuracy. There are no points for outlasting others. Whoever comes first when the round ends gets a win; a shared first place or a round alone gives none. You may leave at any time and keep your points, but then you cannot win. A long round counts there as several.

## Fall damage and arena hazards
Both are on at first. Turn them off before playing offline, or in a room under "More rules". In a room, whoever opened it decides for everybody.
- **Fall damage:** dropping one floor is harmless, two floors or more hurts, and from very high it is deadly.
- **Arena hazards:** each arena has its own, such as flames in the Foundry, sparks in the mall, fireworks in the funfair, stalactites in the cave, loose bricks in High Rise, hornets' nests in the jungle, plasma in the station, anchors in the temple, lasers in Neon Sunset and falling blocks in the Pixel Arcade. The place lights up red for just over a second before it strikes.

## Blood
"Some" at first. Under Settings, choose "None", "Some" or "Lots". It sprays when somebody is hit, stays on the ground and fades away after about 12 seconds. Everybody chooses for their own screen, also online, and it changes nothing in play.

## Changing the game
- Trying out other movement values: set `SHOW_TUNING` to `true` in `src/game/tuning.js`. The front page then has "Practice alone", a round with no bots and no ending, with sliders for speed, jumping and gravity. To keep values you like, choose "Copy values" and paste them over the same lines in the `player` section of `src/config.js`, then run `npm test`.
- Rules and tuning: `src/config.js`
- The arenas: `src/level/levels/*.json`, listed in `index.js` there. Their looks: `src/game/themes.js` (what they are made of), `src/game/backdrops.js` (the scenery) and, for the newer arenas, `src/game/looks` (both). `npm test` reports what is wrong with a broken level. Run `npm run thumbnails` after changing one.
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

Raise `version` in `package.json` for each release (`npm version minor --no-git-tag-version`). The front page shows it, and says whether it is up to date. `version.json` on the site also has the commit it was built from.

Players get the new version the next time they are on the front page. A round is never interrupted. The first visit downloads about 0.5 MB.

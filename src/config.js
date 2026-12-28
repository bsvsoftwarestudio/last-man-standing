// Every rule and tuning value lives here.
// Distances are world pixels, speeds are pixels per step, durations are steps (60 per second).
export const CONFIG = {
  stepsPerSecond: 60,
  world: { width: 1920, height: 1080 },

  match: {
    minPlayers: 2,
    maxPlayers: 10,
    mostInRound: 60, // everybody who has been in one round with people coming and going, those who left included
    countdown: 120,
  },

  player: {
    width: 20,
    height: 48,
    proneHeight: 16,
    proneLength: 40, // how much of a character lying down a bullet can hit
    legHeight: 21, // a bullet below this, above the feet, hits the legs
    speed: 2.5,
    crawlFactor: 0.5, // crawling speed compared with walking
    groundAccel: 0.7,
    airAccel: 0.45,
    gravity: 0.6,
    maxFall: 14,
    jumpHeight: 70,
    jumpBuffer: 6, // a jump pressed this early still counts on landing
    coyote: 5, // a jump pressed this late after leaving a ledge still counts
    stepUp: 14, // ledges this low are walked over
    snapDown: 16, // keeps feet on slopes when walking down
    slopeCatch: 8, // how far above the feet a slope may be and still be walked onto
    doorReach: 46,
  },

  health: {
    start: 100,
    legSlowdown: 10, // each leg wound also slows movement as if this much more health were gone
    crippled: 20, // at this health or below, movement is at its worst:
    minSpeedFactor: 0.35,
    minJumpHeightFactor: 0.35, // must still clear a half-height box (22)
  },

  // Only in rounds with respawning. See src/sim/respawn.js.
  respawn: {
    wait: 180, // from being knocked out until coming back
    shield: 120, // nothing can hurt somebody who has just come back, for this long or until they shoot
    welcome: 300, // the same for somebody who joins, whose device still has to show the arena
    spawns: 3, // comes back at one of this many starting places furthest from everybody else
    streakBonus: 0.25, // each knockout without being knocked out in between counts this much more than the one before,
    bestStreak: 2, // up to this many times as much as the first
    setback: 0.5, // what being knocked out costs, as a part of a knockout
    dropsLast: 1800, // what people leave behind disappears after this long
    maxDrops: 40, // and the oldest goes when there is more than this
    mostMinutes: 10, // the longest time limit that can be chosen; 0 is none
  },

  // Only in rounds with fall damage. Measured from the highest point of the fall.
  fall: {
    safe: 260, // no harm up to here: a jump down from one floor to the next
    deadly: 600, // from here on nobody survives
  },

  // Only in rounds with arena hazards. Each burst or fall hurts anybody once.
  hazards: {
    warn: 75, // steps of warning before it strikes
    jet: { on: 70, damage: 15 },
    drop: { gravity: 0.5, size: 24, damage: 25 }, // size: how tall the falling thing is
  },

  // The one weapon everybody always has. It reaches whoever is in front, and not through anything solid.
  knife: {
    cooldown: 30,
    damage: 20,
    reach: 26, // from the middle of whoever holds it to the nearest part of the other
  },

  // The pistol
  gun: {
    cooldown: 36, // 600 ms
    bodyDamage: 6,
    legDamage: 3,
    legWound: 1,
    bulletSpeed: 9,
    bulletHeight: 30, // above the feet
    proneBulletHeight: 8,
    maxRounds: 60,
  },

  // Fires for as long as the key is held.
  machineGun: {
    cooldown: 8,
    bodyDamage: 3,
    legDamage: 1,
    legWound: 0.5,
    maxRounds: 80,
  },

  // Knocks out whoever it hits, wherever it hits them. single: one shot for each press of the key.
  sniper: {
    cooldown: 60,
    single: true,
    deadly: true,
    bulletSpeed: 24,
    maxRounds: 3,
  },

  // The further it has flown, the less it hurts: full strength up to
  // `near`, falling to the weakest at `far`.
  shotgun: {
    cooldown: 45,
    maxRounds: 6,
    near: 70,
    far: 420,
    bodyDamage: [80, 8],
    legDamage: [45, 4],
    legWound: 1,
  },

  // Its rocket goes off like a grenade, on the first person or solid thing it meets.
  bazooka: {
    cooldown: 60,
    single: true,
    explodes: true,
    bulletSpeed: 7,
    maxRounds: 3,
  },

  grenade: {
    maxCarried: 4,
    fuse: 100,
    killRange: 48, // kills outright within this of any part of the body: one body length
    radius: 120,
    maxDamage: 40, // further out, damage falls from this at the centre to minDamage at the edge
    minDamage: 10,
    throw: { height: 38, speed: 5.5, lift: 6 },
    proneThrow: { height: 12, speed: 5, lift: 3 },
    gravity: 0.35,
    maxFall: 11, // less than the thinnest wall, so nothing is ever flown through
    bounce: 0.4,
    grip: 0.65, // sideways speed kept at each bounce
  },

  // Items appear at random item points. every: average wait between them. max: how many can lie around,
  // not counting what players leave behind when they are knocked out.
  items: {
    pickupRadius: 24,
    gun: { amount: 20, atStart: 4, every: 480, max: 5 },
    health: { amount: 25, atStart: 2, every: 1200, max: 3 },
    grenade: { amount: 2, atStart: 1, every: 1200, max: 2 },
    machineGun: { amount: 40, atStart: 1, every: 1800, max: 1 },
    shotgun: { amount: 2, atStart: 1, every: 1500, max: 2 },
    sniper: { amount: 1, atStart: 1, every: 1800, max: 1 },
    bazooka: { amount: 1, atStart: 1, every: 1800, max: 1 },
    dropSpacing: 26, // between the things somebody leaves behind
  },

  door: {
    width: 12,
    openFor: 120, // closes after this if nobody goes through
    closeDelay: 12, // closes this soon after the doorway is clear again
    lockFor: 300, // then stays shut this long, giving whoever went through time to escape
  },

  // Portals are doorways in the arena's side walls. Whoever comes this near to one, across and above its
  // foot, comes out of the other one. More than half a player's width, so nobody fits between it and the wall.
  portal: { reach: 24, height: 64 },

  // The global ranking. Change firestore.rules as well if the most possible in a round changes.
  points: {
    worth: { person: 20, hard: 10, normal: 6, easy: 2 }, // for outlasting one opponent
    knockout: 0.5, // a knockout, as a part of what the average opponent is worth
    accuracy: 0.5, // how much more a round is worth when every shot hits
    fewestShots: 5, // fewer count as this many, so one lucky shot is not perfect accuracy
  },

  net: {
    maxDelay: 45, // steps: how far behind a player may see others and still have hits judged by what they saw
  },

  bots: {
    // reaction: steps before responding. missChance: chance a shot is badly timed.
    // noticeGrenade: chance of spotting a grenade in time to run from it.
    easy: { reaction: 42, missChance: 0.55, dodgeChance: 0.1, noticeGrenade: 0.25, heedHazard: 0.5 },
    normal: { reaction: 24, missChance: 0.3, dodgeChance: 0.4, noticeGrenade: 0.5, heedHazard: 0.75 },
    hard: { reaction: 11, missChance: 0.08, dodgeChance: 0.75, noticeGrenade: 0.75, heedHazard: 0.95 },
    range: 640,
    preferredDistance: 330, // comes no closer than this to somebody it can shoot
    minDistance: 200, // and backs away from anybody nearer than this
    shotgun: { preferredDistance: 150, minDistance: 70, range: 220 }, // the same with a shotgun, and how far it is worth using
    sniper: { range: 1300, aim: 50 }, // sees further with one, and takes at least this long to aim
    bazooka: { nearest: 180 }, // not used on anybody nearer than this
    knifePause: 20, // between two stabs, on top of what the knife itself needs
    knifeOnly: 800, // how much further away than a gun an enemy may seem, to somebody with only a knife
    // Bots keep away from places where several are together. across, up: how near counts. cost: how much further away each
    // other player there makes somebody seem; itemCost: the same for an item. again: least time between two escapes.
    crowd: { across: 320, up: 170, cost: 260, itemCost: 90, leaveFor: 300, again: 420 },
    lowAmmo: 10, // goes looking for ammo below this
    lowHealth: 60, // and for health at or below this
    grenadeRange: [150, 330],
    replanEvery: 45,
  },

  level: {
    formatVersion: 1,
    maxBytes: 100_000,
    maxBlocks: 200,
    maxSlopes: 30, // stairs and escalators; these limits keep route finding quick
    maxLifts: 20,
    maxHazards: 12,
    carSpacing: 80, // least distance between the platforms of a one-way lift
    minSpawns: 10,
  },
}

export const PLAYER_COLORS = [
  '#ff5d5d', '#4da3ff', '#ffd23f', '#4fd67a', '#c77dff',
  '#ff9b42', '#3fe0d0', '#ff7ac6', '#e8edf5', '#a8b545',
]

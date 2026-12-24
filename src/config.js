// Every rule and tuning value lives here.
// Distances are world pixels, speeds are pixels per step, durations are steps (60 per second).
export const CONFIG = {
  stepsPerSecond: 60,
  world: { width: 1920, height: 1080 },

  match: {
    minPlayers: 2,
    maxPlayers: 10,
    countdown: 120,
  },

  player: {
    width: 20,
    height: 36,
    speed: 4.2,
    groundAccel: 0.7,
    airAccel: 0.45,
    gravity: 0.6,
    maxFall: 14,
    jumpHeight: 130,
    jumpBuffer: 6, // a jump pressed this early still counts on landing
    coyote: 5, // a jump pressed this late after leaving a ledge still counts
    stepUp: 14, // ledges this low are walked over
    snapDown: 16, // keeps feet on slopes when walking down
    slopeCatch: 8, // how far above the feet a slope may be and still be walked onto
    doorReach: 46,
  },

  health: {
    start: 100,
    hitDamage: 20,
    minSpeedFactor: 0.6,
    minJumpHeightFactor: 0.75,
  },

  gun: {
    cooldown: 36, // 600 ms
    bulletSpeed: 9,
    bulletHeight: 22, // above the feet
    startAmmo: 8,
    maxAmmo: 24,
  },

  ammo: {
    interval: 270,
    amount: 6,
    maxOnMap: 4,
    pickupRadius: 24,
  },

  door: { width: 12 },

  bots: {
    // reaction: steps before responding. missChance: chance a shot is badly timed.
    easy: { reaction: 42, missChance: 0.55, dodgeChance: 0.1 },
    normal: { reaction: 24, missChance: 0.3, dodgeChance: 0.4 },
    hard: { reaction: 11, missChance: 0.08, dodgeChance: 0.75 },
    range: 640,
    preferredDistance: 260,
    replanEvery: 45,
  },

  level: {
    formatVersion: 1,
    maxBytes: 100_000,
    maxBlocks: 200,
    maxSlopes: 30, // stairs and escalators; these limits keep route finding quick
    maxLifts: 20,
    minSpawns: 10,
  },
}

export const PLAYER_COLORS = [
  '#ff5d5d', '#4da3ff', '#ffd23f', '#4fd67a', '#c77dff',
  '#ff9b42', '#3fe0d0', '#ff7ac6', '#e8edf5', '#a8b545',
]

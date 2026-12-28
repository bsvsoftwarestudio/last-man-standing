// What a player carries, and which of it is in hand.

// Where a player's rounds for each gun are kept. 'gun' is the pistol. From the lowest in rank to the highest.
export const ROUNDS = { gun: 'ammo', machineGun: 'machineGunRounds', sniper: 'sniperRounds', shotgun: 'shotgunRounds', bazooka: 'bazookaRounds' }
export const GUNS = Object.keys(ROUNDS)
export const WEAPONS = ['knife', ...GUNS]
export const noRounds = () => Object.fromEntries(Object.values(ROUNDS).map((field) => [field, 0]))
export const loadedGuns = (player) => GUNS.filter((gun) => player[ROUNDS[gun]] > 0)
export const canShoot = (player) => loadedGuns(player).length > 0
export const weaponsOf = (player) => ['knife', ...loadedGuns(player)]

// What is in hand: the chosen weapon, or the knife once that is empty, whatever else they carry.
export const weapon = (player) => (player[ROUNDS[player.gun]] > 0 ? player.gun : 'knife')

// Goes round everything that can be used, one for each press.
export function swapGun(player, pressed) {
  if (pressed && !player.swapHeld) {
    const all = weaponsOf(player)
    player.gun = all[(all.indexOf(weapon(player)) + 1) % all.length]
  }
  player.swapHeld = !!pressed
}

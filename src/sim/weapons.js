// What a player carries, and which of it is in hand.

// Where a player's rounds for each gun are kept. 'gun' is the pistol. From the lowest in rank to the highest.
export const ROUNDS = { gun: 'ammo', machineGun: 'machineGunRounds', sniper: 'sniperRounds', shotgun: 'shotgunRounds', bazooka: 'bazookaRounds' }
export const GUNS = Object.keys(ROUNDS)
export const WEAPONS = ['knife', ...GUNS]
export const noRounds = () => Object.fromEntries(Object.values(ROUNDS).map((field) => [field, 0]))
export const loadedGuns = (player) => GUNS.filter((gun) => player[ROUNDS[gun]] > 0)
export const canShoot = (player) => loadedGuns(player).length > 0
export const weaponsOf = (player) => ['knife', ...loadedGuns(player)]
const rank = (weapon) => WEAPONS.indexOf(weapon)

// What is in hand: the chosen weapon, or once that is empty the next one down. The knife is the last resort,
// so when only something higher is left, it is that.
export function weapon(player) {
  const loaded = loadedGuns(player)
  if (player.gun === 'knife' || loaded.includes(player.gun)) return player.gun
  return loaded.findLast((gun) => rank(gun) < rank(player.gun)) ?? loaded.at(-1) ?? 'knife'
}

// A better weapon than the one in hand goes straight into it.
export function takeGun(player, gun, rounds) {
  if (rank(gun) > rank(weapon(player))) player.gun = gun
  player[ROUNDS[gun]] += rounds
}

// Goes round everything that can be used, one for each press.
export function swapGun(player, pressed) {
  if (pressed && !player.swapHeld) {
    const all = weaponsOf(player)
    player.gun = all[(all.indexOf(weapon(player)) + 1) % all.length]
  }
  player.swapHeld = !!pressed
}

// Seeded generator (mulberry32). The holder is any object with an integer `rng` field,
// so the generator's position is saved along with the state it belongs to.
export function random(holder) {
  holder.rng = (holder.rng + 0x6d2b79f5) | 0
  let t = holder.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function randomInt(holder, n) {
  return Math.floor(random(holder) * n)
}

export function shuffled(holder, items) {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(holder, i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

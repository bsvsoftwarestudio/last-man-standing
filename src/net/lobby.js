// The list of open rooms, as far as it needs no browser: what an entry says, and the checks on what others wrote.
import { CONFIG } from '../config.js'
import { cleanMinutes } from '../sim/respawn.js'
import { cleanName } from './room.js'

export const STALE = 240_000 // ms: a room that has not been heard of for this long is taken to be gone

// { code, host, arena, players, respawn, minutes, playing, version, time } for each room that is open.
// Those that can be joined first, and the ones where people play right away at the top.
export function cleanRooms(list, { now, version }) {
  const seen = new Set()
  return list.map((r) => ({
    code: r.code, host: cleanName(r.host) || 'Somebody', arena: typeof r.arena === 'string' ? r.arena : '', players: r.players,
    respawn: r.respawn === true, minutes: cleanMinutes(r.minutes), playing: r.playing === true, version: r.version, time: r.time,
  })).filter(({ code, players, time }) => {
    if (typeof code !== 'string' || !/^[A-Z0-9]{5}$/.test(code) || seen.has(code)) return false
    if (!Number.isInteger(players) || players < 1 || players > CONFIG.match.maxPlayers || !(time > now - STALE)) return false
    seen.add(code)
    return true
  }).map((r) => ({ ...r, problem: r.version !== version ? 'version' : r.players >= CONFIG.match.maxPlayers ? 'full' : null }))
    .sort((a, b) => Boolean(a.problem) - Boolean(b.problem) || (a.playing && !a.respawn) - (b.playing && !b.respawn) || b.players - a.players || b.time - a.time)
}

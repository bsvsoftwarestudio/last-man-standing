import { describe, expect, it } from 'vitest'
import { cleanRooms, STALE } from '../src/net/lobby.js'

const now = 1_000_000_000
const entry = (code, changes = {}) => ({ code, host: 'Ann', arena: 'retro', players: 2, respawn: true, minutes: 5, playing: false, version: '1.0', time: now - 1000, ...changes })
const clean = (list) => cleanRooms(list, { now, version: '1.0' })

describe('the list of open rooms', () => {
  it('puts those that can be joined first, and says why others cannot', () => {
    const list = clean([
      entry('OTHER', { version: '0.9' }), entry('FULLL', { players: 10 }), entry('LASTM', { respawn: false, playing: true }), entry('TIMED', { playing: true }),
    ])
    expect(list.map((r) => [r.code, r.problem])).toEqual([['TIMED', null], ['LASTM', null], ['FULLL', 'full'], ['OTHER', 'version']])
  })

  it('leaves out rooms that have closed or gone silent', () => {
    expect(clean([entry('AAAAA', { players: 0 }), entry('BBBBB', { time: now - STALE - 1 }), entry('CCCCC', { time: undefined })])).toEqual([])
  })

  it('trusts nothing that others have written', () => {
    expect(clean([entry('<b>x</b>'), entry(5), entry('ABCDE', { players: '3' }), entry('ABCDE', { players: 99 }), {}])).toEqual([])
    const [room] = clean([entry('ABCDE', { host: '\u202e  far too long a name ', arena: { a: 1 }, minutes: 1e9, playing: 'yes' }), entry('ABCDE')])
    expect(room).toMatchObject({ host: 'far too long', arena: '', minutes: 0, playing: false })
    expect(clean([entry('ABCDE', { host: null })])[0].host).toBe('Somebody')
  })
})

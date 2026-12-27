import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from '../relay/worker.js'
import { cleanRelays, fetchRelays, relayUrls } from '../src/online/servers.js'
import { describeConnection } from '../src/ui/connection.js'

it('accepts relay addresses however the provider shows them', () => {
  const both = ['turn:a.com:3478?transport=udp', 'turn:a.com:3478?transport=tcp']
  expect(relayUrls('a.com:3478')).toEqual(both)
  expect(relayUrls(' turn:a.com:3478 ')).toEqual(both)
  expect(relayUrls('https://a.com:3478')).toEqual(both)
  expect(relayUrls('turn:a.com:3478?transport=tcp, turns:b.com:443')).toEqual(['turn:a.com:3478?transport=tcp', 'turns:b.com:443?transport=tcp'])
  expect(relayUrls('')).toEqual([])
  expect(relayUrls(undefined)).toEqual([])
})

describe('relays from a helper', () => {
  const relay = { urls: ['turn:turn.example.com:3478?transport=udp', 'turns:turn.example.com:5349?transport=tcp'], username: 'u', credential: 'c' }
  const answer = { iceServers: [{ urls: ['stun:stun.example.com:3478'] }, { ...relay, urls: [...relay.urls, 'turn:turn.example.com:53?transport=udp'] }] }
  const says = (body, ok = true) => async () => ({ ok, json: async () => body })
  afterEach(() => vi.unstubAllGlobals())

  it('are used, without what browsers refuse', async () => {
    expect(await fetchRelays('https://x', { get: says(answer) })).toEqual([relay])
    expect(cleanRelays({ iceServers: relay })).toEqual([relay])
  })

  it('are left alone when refused, too slow or malformed', async () => {
    expect(await fetchRelays('https://x', { get: says(answer, false) })).toBeNull()
    expect(await fetchRelays('https://x', { get: async () => { throw new Error('offline') } })).toBeNull()
    const never = (_, { signal }) => new Promise((_, no) => { signal.addEventListener('abort', () => no(signal.reason)) })
    expect(await fetchRelays('https://x', { get: never, patience: 20 })).toBeNull()
    for (const bad of [null, 5, {}, { iceServers: [null, 3] }, { iceServers: [{ urls: relay.urls }] }, { iceServers: { ...relay, urls: 'https://x' } }, { iceServers: { ...relay, urls: [7] } }]) {
      expect(cleanRelays(bad)).toBeNull()
    }
  })

  it('are handed out to the game only, and never with the key', async () => {
    const env = { TURN_KEY_ID: 'id', TURN_KEY_API_TOKEN: 'secret-key', GAME_ORIGINS: 'https://game.example/, https://other.example' }
    const ask = (origin, method = 'GET') => worker.fetch(new Request('https://helper.example', { method, headers: { Origin: origin } }), env)
    const service = vi.fn(async () => Response.json(answer, { status: 201 }))
    vi.stubGlobal('fetch', service)
    expect((await ask('https://elsewhere.example')).status).toBe(403)
    expect((await ask('https://game.example', 'POST')).status).toBe(405)
    expect(service).not.toHaveBeenCalled()
    const good = await ask('https://game.example')
    expect(good.headers.get('Access-Control-Allow-Origin')).toBe('https://game.example')
    const text = await good.text()
    expect(JSON.parse(text)).toEqual(answer)
    expect(text).not.toContain('secret-key')
    vi.stubGlobal('fetch', async () => new Response('no', { status: 401 }))
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    expect((await ask('https://game.example')).status).toBe(502)
  })
})

it('describes a connection in words', () => {
  expect(describeConnection({ ms: 40, relay: false, protocol: null })).toBe('40 ms, direct')
  expect(describeConnection({ ms: 180, relay: true, protocol: 'UDP', uneven: 12, late: 0.041 })).toBe('180 ms, through the relay (UDP), uneven (held up 200 ms), 4% late')
  expect(describeConnection({ ms: 90, relay: true, protocol: null, uneven: 2, late: 0 })).toBe('90 ms, through the relay, steady, 0% late')
})

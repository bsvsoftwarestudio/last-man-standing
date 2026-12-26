import { expect, it } from 'vitest'
import { relayUrls } from '../src/online/servers.js'

it('accepts relay addresses however the provider shows them', () => {
  const both = ['turn:a.com:3478?transport=udp', 'turn:a.com:3478?transport=tcp']
  expect(relayUrls('a.com:3478')).toEqual(both)
  expect(relayUrls(' turn:a.com:3478 ')).toEqual(both)
  expect(relayUrls('https://a.com:3478')).toEqual(both)
  expect(relayUrls('turn:a.com:3478?transport=tcp, turns:b.com:443')).toEqual(['turn:a.com:3478?transport=tcp', 'turns:b.com:443?transport=tcp'])
  expect(relayUrls('')).toEqual([])
  expect(relayUrls(undefined)).toEqual([])
})

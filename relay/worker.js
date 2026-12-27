// A small helper that hands out relay passwords which last a day, for Cloudflare's relay (see "A relay near
// every player" in the README). It runs on Cloudflare Workers, not in the game, and only if you set it up.
// Its settings, made on Cloudflare and never in this file:
//   TURN_KEY_ID, TURN_KEY_API_TOKEN   the relay's key (secrets)
//   GAME_ORIGINS                      the game's own addresses, separated by commas
const LASTS = 86_400 // seconds

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? ''
    const allowed = (env.GAME_ORIGINS ?? '').split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean)
    if (!allowed.includes(origin)) return new Response('Not allowed', { status: 403 })
    const headers = { 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store', Vary: 'Origin' }
    if (request.method !== 'GET') return new Response('Not allowed', { status: 405, headers })
    try {
      const answer = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: LASTS }),
      })
      if (!answer.ok) throw new Error(`The relay service answered ${answer.status}`)
      const { iceServers } = await answer.json()
      return Response.json({ iceServers }, { headers })
    } catch (error) {
      console.error(error.message) // shows in the Worker's logs
      return new Response('No relay', { status: 502, headers })
    }
  },
}

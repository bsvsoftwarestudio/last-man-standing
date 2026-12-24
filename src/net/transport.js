/**
 * The only link between a player's game and whoever referees it. The game never knows which
 * kind it has. Iteration 2 adds a WebRTC version (and could add WebSocket or Firebase ones).
 *
 * @typedef {object} Transport
 * @property {string} playerId            the player on this computer
 * @property {object} state               latest state to draw (see src/sim/index.js)
 * @property {(input: object) => void} sendInput   this player's keys for the next step
 * @property {() => object[]} advance     called once per fixed step; returns the events since the last call
 * @property {() => void} close           leaves the round
 */
export {}

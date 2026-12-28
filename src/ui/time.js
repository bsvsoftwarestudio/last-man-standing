// Time in words and figures, and what kind of game it makes.
export const minutesText = (minutes) => (minutes ? `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}` : 'no time limit')
export const gameText = ({ respawn, minutes }) => (respawn ? `Timed game, ${minutesText(minutes)}` : 'Last man standing')
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

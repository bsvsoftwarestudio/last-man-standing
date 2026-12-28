// Time in words and figures.
export const minutesText = (minutes) => (minutes ? `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}` : 'Endless')
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const LETTERS = 'ABCDEFGHJKMNPQRTUVWXY346789' // nothing that looks like something else

export const randomCode = (length) => Array.from(crypto.getRandomValues(new Uint32Array(length)), (n) => LETTERS[n % LETTERS.length]).join('')

export const CODE_LETTERS = "BCDFGHJKLMNPQRSTVWXZ"
export const CODE_LENGTH = 4
export const MAX_PLAYERS = 4
export const NAME_LENGTH = 16
export const LONG_COUNTDOWN_MS = 60000
export const SHORT_COUNTDOWN_MS = 5000

export function cleanCode(text) {
  const code = String(text || "").trim().toUpperCase()
  return code.length === CODE_LENGTH && Array.from(code).every(letter => CODE_LETTERS.includes(letter)) ? code : null
}

export function cleanName(text) {
  return String(text || "").replace(/\s+/g, " ").trim().slice(0, NAME_LENGTH)
}

export function randomCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(CODE_LENGTH)), value => CODE_LETTERS[value % CODE_LETTERS.length]).join("")
}

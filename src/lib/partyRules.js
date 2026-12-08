import { MAX_POINTS } from "./game.js"

export const CODE_LETTERS = "BCDFGHJKLMNPQRSTVWXZ"
export const CODE_LENGTH = 4
export const MAX_PLAYERS = 4
export const MIN_PLAYERS = 2
export const NAME_LENGTH = 16
export const LONG_COUNTDOWN_MS = 60000
export const SHORT_COUNTDOWN_MS = 5000
export const DUEL_HEALTH = 6000
export const DUEL_HEAL_ROUND = 5
export const DUEL_ROUNDS = 40
export const DUEL_CUTOFF_MS = 15000
export const DUEL_STEP_ROUNDS = 5
export const DUEL_PERFECT_HEAL = 100

export function duelRound(number) {
  return { heal: number === DUEL_HEAL_ROUND, multiplier: 2 ** (Math.ceil(number / DUEL_STEP_ROUNDS) - 1) }
}

export function perfectScore(score) {
  return score >= MAX_POINTS
}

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

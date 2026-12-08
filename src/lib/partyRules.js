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

export function duelStep(players, before, scores, number) {
  const [first, second] = players
  const { heal, multiplier } = duelRound(number)
  const leader = scores[first] > scores[second] ? first : scores[second] > scores[first] ? second : null
  const gap = Math.abs(scores[first] - scores[second])
  const health = Object.assign({}, before)
  const changes = { [first]: 0, [second]: 0 }
  let target = null
  let change = 0
  if (leader && heal) {
    target = leader
    change = Math.min(gap, DUEL_HEALTH - health[leader])
    health[leader] += change
  } else if (leader) {
    target = leader === first ? second : first
    change = -gap * multiplier
    health[target] = Math.max(health[target] + change, 0)
  }
  if (target) {
    changes[target] = change
  }
  players.filter(id => perfectScore(scores[id]) && health[id]).forEach(id => {
    const bonus = Math.min(DUEL_PERFECT_HEAL, DUEL_HEALTH - health[id])
    health[id] += bonus
    changes[id] += bonus
  })
  return { scores, heal, multiplier, target, change, changes, health }
}

export function duelWinner(players, health) {
  const [first, second] = players
  return !health[first] || !health[second] ? health[first] ? first : second : null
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

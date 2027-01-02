import { bitsToRules, gamesOf, rulesToBits } from "./rules.js"

const EPOCH = Date.UTC(2020, 0, 1) / 1000
const RULE_DIGITS = 6
const LIMIT_DIGITS = 2
const TIME_DIGITS = 6
const VIEW_DIGITS = 3
const HEAD = RULE_DIGITS + LIMIT_DIGITS
const ROUND_DIGITS = TIME_DIGITS + VIEW_DIGITS

function checksum(text) {
  let sum = 0
  for (let n = 0; n < text.length; n++) {
    sum = (sum * 31 + text.charCodeAt(n)) % 36
  }
  return sum.toString(36)
}

function nameToSeconds(name) {
  const match = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/.exec(name)
  if (!match) {
    return null
  }
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number)
  return Date.UTC(year, month - 1, day, hour, minute, second) / 1000 - EPOCH
}

function secondsToName(seconds) {
  const date = new Date((seconds + EPOCH) * 1000)
  const pad = value => String(value).padStart(2, "0")
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
}

export function seededRandom(code) {
  let state = code + 0x9e3779b9
  return () => {
    state = state + 0x6d2b79f5 | 0
    let value = Math.imul(state ^ state >>> 15, 1 | state)
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value
    return ((value ^ value >>> 14) >>> 0) / 4294967296
  }
}

export function encodeSeed({ rules, rounds, time }) {
  const body = rulesToBits(rules).toString(36).padStart(RULE_DIGITS, "0") + (time || 0).toString(36).padStart(LIMIT_DIGITS, "0") + rounds.map(round => nameToSeconds(round.name).toString(36).padStart(TIME_DIGITS, "0") + round.view.toString(36).padStart(VIEW_DIGITS, "0")).join("")
  return body + checksum(body)
}

export function seedLink(code, score, metres = null) {
  return `${location.origin}${import.meta.env.BASE_URL}challenge?seed=${code}${Number.isInteger(score) ? `&${scoreQuery(score, metres)}` : ""}`
}

export function scoreQuery(score, metres = null) {
  return `score=${score}${Number.isFinite(metres) ? `&m=${Math.round(metres * 100) / 100}` : ""}`
}

export function decodeScore(input, max) {
  const match = /[?&]score=(\d+)/.exec(String(input || ""))
  const score = match ? Number(match[1]) : null
  return score !== null && score <= max ? score : null
}

export function decodeMetres(input, max) {
  const match = /[?&]m=(\d+(?:\.\d+)?)/.exec(String(input || ""))
  return match && decodeScore(input, max) === max ? Number(match[1]) : null
}

export function decodeSeed(input) {
  const text = String(input || "").trim()
  const fromLink = /[?&]seed=([0-9a-z]+)/i.exec(text)
  const code = (fromLink ? fromLink[1] : text).toLowerCase()
  if (!/^[0-9a-z]+$/.test(code) || (code.length - HEAD - 1) % ROUND_DIGITS !== 0 || code.length <= HEAD + 1) {
    return null
  }
  const body = code.slice(0, -1)
  if (checksum(body) !== code.slice(-1)) {
    return null
  }
  const rounds = []
  for (let at = HEAD; at < body.length; at += ROUND_DIGITS) {
    rounds.push({ name: secondsToName(parseInt(body.slice(at, at + TIME_DIGITS), 36)), view: parseInt(body.slice(at + TIME_DIGITS, at + ROUND_DIGITS), 36) })
  }
  const rules = bitsToRules(parseInt(code.slice(0, RULE_DIGITS), 36))
  return { code, games: gamesOf(rules), rules, rounds, time: parseInt(code.slice(RULE_DIGITS, HEAD), 36) }
}

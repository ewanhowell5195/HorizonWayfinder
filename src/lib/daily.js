import { scoreQuery } from "./seed.js"

const HARD = "-hard"

export const DAILY_TIME = 180

export function dailyKey(day, hard = false) {
  return hard ? `${day}${HARD}` : day
}

export function keyDay(key) {
  return key.slice(0, 10)
}

export function isHard(key) {
  return key.endsWith(HARD)
}

export async function fetchDaily(key = null, score = null, { unsaved = false, hard = false } = {}) {
  const params = new URLSearchParams()
  hard = key ? isHard(key) : hard
  if (key) {
    params.set("day", keyDay(key))
  }
  if (hard) {
    params.set("mode", "hard")
  }
  if (score !== null) {
    params.set("score", score)
  }
  if (unsaved) {
    params.set("unsaved", "")
  }
  const response = await fetch(`/api/daily${params.size ? `?${params}` : ""}`, { cache: "no-store" })
  if (!response.ok) {
    throw new Error(`GET /api/daily: ${response.status}`)
  }
  const info = await response.json()
  return Object.assign(info, { day: dailyKey(info.day, hard) })
}

export async function fetchDailyHistory(hard = false) {
  const response = await fetch(`/api/daily?history${hard ? "&mode=hard" : ""}`, { cache: "no-store" })
  if (!response.ok) {
    throw new Error(`GET /api/daily?history: ${response.status}`)
  }
  return (await response.json()).days.map(row => Object.assign({}, row, { day: dailyKey(row.day, hard) }))
}

export async function postDaily(key, score) {
  const response = await fetch("/api/daily", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ day: keyDay(key), mode: isHard(key) ? "hard" : "normal", score }) })
  if (!response.ok) {
    throw new Error(`POST /api/daily: ${response.status}`)
  }
  const info = await response.json()
  return Object.assign(info, { day: key })
}

const DAY_MS = 86400000
const FIRST_DAILY = "2026-12-02"
const FIRST_HARD = "2026-12-04"

export function firstDay(hard = false) {
  return hard ? FIRST_HARD : FIRST_DAILY
}

export function todayUtc() {
  return new Date().toISOString().slice(0, 10)
}

export function yesterdayUtc() {
  return new Date(Date.now() - DAY_MS).toISOString().slice(0, 10)
}

export function dailyNumber(key) {
  return Math.round((Date.parse(`${keyDay(key)}T00:00:00Z`) - Date.parse(`${FIRST_DAILY}T00:00:00Z`)) / DAY_MS) + 1
}

export function dailyDay(number, hard = false) {
  const day = new Date(Date.parse(`${FIRST_DAILY}T00:00:00Z`) + (number - 1) * DAY_MS).toISOString().slice(0, 10)
  return number >= 1 && day <= todayUtc() && (!hard || day >= FIRST_HARD) ? dailyKey(day, hard) : null
}

export function dailyOfParams(params) {
  return /^\d+$/.test(params.get("daily") ?? "") ? dailyDay(Number(params.get("daily")), params.has("hard")) : null
}

export function dailyQuery(key) {
  return `daily=${dailyNumber(key)}${isHard(key) ? "&hard" : ""}`
}

export function dailyPath(key, score = null, metres = null) {
  return `daily/${isHard(key) ? "hard/" : ""}${dailyNumber(key)}${Number.isInteger(score) ? `?${scoreQuery(score, metres)}` : ""}`
}

export function dayLabel(key) {
  return new Date(`${keyDay(key)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })
}

export function dailyName(key) {
  return isHard(key) ? "Hard Daily" : "Daily"
}

export function untilLabel(ms) {
  const minutes = Math.max(Math.ceil(ms / 60000), 1)
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`
}

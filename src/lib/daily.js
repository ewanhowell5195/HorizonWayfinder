export async function fetchDaily(day = null, score = null, { unsaved = false } = {}) {
  const params = new URLSearchParams()
  if (day) {
    params.set("day", day)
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
  return response.json()
}

export async function fetchDailyHistory() {
  const response = await fetch("/api/daily?history", { cache: "no-store" })
  if (!response.ok) {
    throw new Error(`GET /api/daily?history: ${response.status}`)
  }
  return (await response.json()).days
}

export async function postDaily(day, score) {
  const response = await fetch("/api/daily", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ day, score }) })
  if (!response.ok) {
    throw new Error(`POST /api/daily: ${response.status}`)
  }
  return response.json()
}

const DAY_MS = 86400000
const FIRST_DAILY = "2026-12-02"

export function todayUtc() {
  return new Date().toISOString().slice(0, 10)
}

export function dailyNumber(day) {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${FIRST_DAILY}T00:00:00Z`)) / DAY_MS) + 1
}

export function dailyDay(number) {
  const day = new Date(Date.parse(`${FIRST_DAILY}T00:00:00Z`) + (number - 1) * DAY_MS).toISOString().slice(0, 10)
  return number >= 1 && day <= todayUtc() ? day : null
}

export function dailyPath(day, score = null) {
  return `daily/${dailyNumber(day)}${Number.isInteger(score) ? `?score=${score}` : ""}`
}

export function dayLabel(day) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })
}

export function untilLabel(ms) {
  const minutes = Math.max(Math.ceil(ms / 60000), 1)
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`
}

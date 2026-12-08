import { MAX_POINTS } from "./game.js"
import { TIME_LIMITS } from "./rules.js"

export const MISS_METRES = 10000
export const MAX_SECONDS = Math.max(...TIME_LIMITS)
export const TIMED_FROM = 90
const PRIOR_GUESSES = 2
const SCALE_PERCENTILE = 0.05
const TIME_WEIGHT = 0.25
// the Cache-Control max-age in functions/api/scores.js
const REFRESH_MS = 300000

let scores = null
let loadedAt = 0

export function recordGuess(name, guess) {
  fetch("/api/scores", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ name }, guess)) }).then(response => {
    if (!response.ok) {
      throw new Error(`POST /api/scores: ${response.status}`)
    }
  }).catch(error => console.warn(error))
}

export function loadScores() {
  if (!scores || performance.now() - loadedAt > REFRESH_MS) {
    loadedAt = performance.now()
    scores = fetch("/api/scores", { cache: "no-cache" }).then(response => response.ok ? response.json() : Promise.reject(new Error(`GET /api/scores: ${response.status}`))).then(rankDifficulty).catch(error => {
      console.warn(error)
      scores = null
      return {}
    })
  }
  return scores
}

function percentile(sorted, fraction) {
  const at = (sorted.length - 1) * fraction
  const below = Math.floor(at)
  return sorted[below] + (sorted[Math.min(below + 1, sorted.length - 1)] - sorted[below]) * (at - below)
}

function spread(entries, value, count) {
  const guesses = entries.reduce((sum, entry) => sum + count(entry), 0)
  if (!guesses) {
    return null
  }
  const mean = entries.reduce((sum, entry) => sum + value(entry) * count(entry), 0) / guesses
  const weighted = entries.map(entry => (value(entry) * count(entry) + mean * PRIOR_GUESSES) / (count(entry) + PRIOR_GUESSES))
  const sorted = weighted.toSorted((a, b) => a - b)
  const low = percentile(sorted, SCALE_PERCENTILE), high = percentile(sorted, 1 - SCALE_PERCENTILE)
  return high > low ? weighted.map(entry => Math.min(Math.max((entry - low) / (high - low), 0), 1)) : null
}

function rankDifficulty(all) {
  const entries = Object.values(all)
  const distance = spread(entries, entry => entry.distance, entry => entry.count)
  const time = spread(entries, entry => entry.seconds ?? 0, entry => entry.timed ?? 0)
  entries.forEach((entry, n) => {
    if (!distance) {
      entry.difficulty = 5
      return
    }
    const blend = time ? distance[n] * (1 - TIME_WEIGHT) + time[n] * TIME_WEIGHT : distance[n]
    entry.difficulty = Math.round(10 + 90 * blend) / 10
  })
  return all
}

export function scoreColour(stats) {
  return stats ? `hsl(${Math.round(stats.average / MAX_POINTS * 120)} 80% 50%)` : "#8a8f96"
}

export function loadGuesses(name) {
  return fetch(`/api/scores?name=${encodeURIComponent(name)}`, { cache: "no-cache" }).then(response => response.ok ? response.json() : Promise.reject(new Error(`GET /api/scores?name=${name}: ${response.status}`)))
}

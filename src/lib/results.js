import { dailyQuery } from "./daily.js"

const SCALE = 10000

function encodeNumber(value) {
  const scaled = Math.round(value * SCALE)
  return (scaled < 0 ? "-" : "") + Math.abs(scaled).toString(36)
}

function decodeNumber(text) {
  if (!/^-?[0-9a-z]+$/.test(text)) {
    return null
  }
  const value = parseInt(text.replace("-", ""), 36) / SCALE
  return text.startsWith("-") ? -value : value
}

export function guessCode(results) {
  return results.map(entry => entry.guess ? `${encodeNumber(entry.guess.x)}.${encodeNumber(entry.guess.y)}` : "x").join("_")
}

export function decodeGuesses(code, count) {
  const parts = String(code || "").split("_")
  if (parts.length !== count) {
    return null
  }
  const guesses = parts.map(part => {
    if (part === "x") {
      return null
    }
    const [x, y] = part.split(".").map(decodeNumber)
    return x === null || y === null || x === undefined || y === undefined ? undefined : { x, y }
  })
  return guesses.includes(undefined) ? null : guesses
}

export function resultsPath({ daily, seed, code, total, seconds }) {
  return `results?${daily ? dailyQuery(daily) : `seed=${seed}`}&g=${code}&s=${total}${Number.isFinite(seconds) ? `&t=${Math.round(seconds)}` : ""}`
}

export function decodeSeconds(text) {
  return /^\d+$/.test(text || "") ? Number(text) : null
}

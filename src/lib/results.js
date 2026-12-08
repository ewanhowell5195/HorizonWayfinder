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

const FORMAT = 0
const OFFSET_ORDER = 10
const SECONDS_ORDER = 7
const MAX_PLAYERS = 4

function bitWriter() {
  const bits = []
  function put(value, width) {
    for (let n = width - 1; n >= 0; n--) {
      bits.push(Math.floor(value / 2 ** n) % 2)
    }
  }
  function golomb(value, order) {
    const shifted = value + 2 ** order
    let width = 0
    while (2 ** width <= shifted) {
      width++
    }
    put(0, width - order - 1)
    put(shifted, width)
  }
  function signed(value, order) {
    golomb(value < 0 ? -2 * value - 1 : 2 * value, order)
  }
  return { bits, put, golomb, signed }
}

function bitReader(bits) {
  let at = 0
  function take(width) {
    if (at + width > bits.length) {
      throw new Error("results code ends early")
    }
    let value = 0
    for (let n = 0; n < width; n++) {
      value = value * 2 + bits[at++]
    }
    return value
  }
  function golomb(order) {
    let zeros = 0
    while (take(1) === 0) {
      zeros++
    }
    at--
    return take(zeros + order + 1) - 2 ** order
  }
  function signed(order) {
    const value = golomb(order)
    return value % 2 ? -(value + 1) / 2 : value / 2
  }
  return { take, golomb, signed }
}

function toBase64Url(bits) {
  const bytes = new Uint8Array(Math.ceil(bits.length / 8))
  bits.forEach((bit, n) => bytes[n >> 3] |= bit << (7 - n % 8))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function fromBase64Url(text) {
  const bytes = atob(text.replace(/-/g, "+").replace(/_/g, "/"))
  return Array.from(bytes, char => char.charCodeAt(0)).flatMap(byte => Array.from({ length: 8 }, (_, n) => byte >> (7 - n) & 1))
}

export function encodeResults(players, answers) {
  const writer = bitWriter()
  const shown = players.slice(0, MAX_PLAYERS)
  writer.put(FORMAT, 2)
  writer.put(shown.length - 1, 2)
  for (const player of shown) {
    if (shown.length > 1) {
      const name = new TextEncoder().encode(player.name || "")
      writer.put(player.colour, 2)
      writer.put(name.length, 6)
      name.forEach(byte => writer.put(byte, 8))
    }
    const timed = Number.isFinite(player.seconds)
    writer.put(timed ? 1 : 0, 1)
    if (timed) {
      writer.golomb(Math.max(Math.round(player.seconds), 0), SECONDS_ORDER)
    }
    answers.forEach((answer, n) => {
      const guess = player.guesses[n]
      writer.put(guess ? 1 : 0, 1)
      if (guess) {
        writer.signed(Math.round(guess.x * SCALE) - Math.round(answer.x * SCALE), OFFSET_ORDER)
        writer.signed(Math.round(guess.y * SCALE) - Math.round(answer.y * SCALE), OFFSET_ORDER)
      }
    })
  }
  return toBase64Url(writer.bits)
}

export function decodeResults(code, answers) {
  if (!/^[A-Za-z0-9_-]+$/.test(code || "")) {
    return null
  }
  try {
    const reader = bitReader(fromBase64Url(code))
    if (reader.take(2) !== FORMAT) {
      return null
    }
    const count = reader.take(2) + 1
    return Array.from({ length: count }, () => {
      const player = { name: null, colour: null, seconds: null, guesses: [] }
      if (count > 1) {
        player.colour = reader.take(2)
        const name = Uint8Array.from({ length: reader.take(6) }, () => reader.take(8))
        player.name = new TextDecoder("utf-8", { fatal: true }).decode(name)
      }
      if (reader.take(1)) {
        player.seconds = reader.golomb(SECONDS_ORDER)
      }
      player.guesses = answers.map(answer => reader.take(1) ? { x: (Math.round(answer.x * SCALE) + reader.signed(OFFSET_ORDER)) / SCALE, y: (Math.round(answer.y * SCALE) + reader.signed(OFFSET_ORDER)) / SCALE } : null)
      return player
    })
  } catch (error) {
    console.warn(error)
    return null
  }
}

export function resultsPath({ daily, seed, results, code, total, seconds, duel }) {
  const base = `results?${daily ? dailyQuery(daily) : `seed=${seed}`}`
  if (results) {
    return `${base}&r=${results}&s=${total}${duel ? `&d=${duel.rounds}${duel.forfeit === null ? "" : `&f=${duel.forfeit}`}` : ""}`
  }
  return `${base}&g=${code}&s=${total}${Number.isFinite(seconds) ? `&t=${Math.round(seconds)}` : ""}`
}

export function decodeSeconds(text) {
  return /^\d+$/.test(text || "") ? Number(text) : null
}

import { loadAnswers } from "../../src/lib/answers.js"
import { MAX_POINTS, ROUNDS } from "../../src/lib/game.js"
import { ensureGuesses } from "../../src/lib/guesses.js"
import { MODE_RULES } from "../../src/lib/rules.js"
import { decodeSeed, encodeSeed, seededRandom } from "../../src/lib/seed.js"

const DAY_MS = 86400000
const FRESH_DAYS = 30
const SPREAD_METRES = 1500
const NEAR_WEIGHT = 0.1
const VIEW_CODES = 36 ** 3
const PAST_GUESSES = 500
const MIN_PAST_GUESSES = 100
const PAST_PLAYERS = 30
const SAMPLES = 2000
const BINS = 25
const HISTORY_DAYS = 60
const TIME_LIMIT = 180
const TABLES = { normal: { seeds: "daily", scores: "daily_scores" }, hard: { seeds: "daily_hard", scores: "daily_hard_scores" } }
const OTHER = { normal: "hard", hard: "normal" }

let schemaReady = null

function ensureSchema(db) {
  schemaReady ??= Promise.all([ensureGuesses(db), db.batch(Object.values(TABLES).flatMap(({ seeds, scores }) => [
    db.prepare(`CREATE TABLE IF NOT EXISTS ${seeds} (day TEXT PRIMARY KEY, seed TEXT NOT NULL)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS ${scores} (id INTEGER PRIMARY KEY, day TEXT NOT NULL, score INTEGER NOT NULL)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS ${scores}_day ON ${scores} (day)`)
  ]))]).catch(error => {
    schemaReady = null
    throw error
  })
  return schemaReady
}

function dayOf(ms) {
  return new Date(ms).toISOString().slice(0, 10)
}

function dayNumber(day) {
  return Date.parse(`${day}T00:00:00Z`) / DAY_MS
}

function modeOf(value) {
  return value === "hard" ? "hard" : "normal"
}

function spreadWeight(round, picked) {
  const nearest = Math.min(...picked.filter(other => other.game === round.game).map(other => Math.hypot(other.x - round.x, other.y - round.y)))
  return Math.min(Math.max(nearest / SPREAD_METRES, NEAR_WEIGHT), 1)
}

async function storedSeed(db, mode, day) {
  return (await db.prepare(`SELECT seed FROM ${TABLES[mode].seeds} WHERE day = ?`).bind(day).first())?.seed ?? null
}

async function pickSeed(env, request, mode, day) {
  const answers = await loadAnswers(env, request)
  const [own, other] = await Promise.all([mode, OTHER[mode]].map(name => env.DB.prepare(`SELECT seed FROM ${TABLES[name].seeds} WHERE day < ? ORDER BY day DESC LIMIT ?`).bind(day, FRESH_DAYS).all()))
  const today = await storedSeed(env.DB, OTHER[mode], day)
  const seeds = own.results.concat(other.results).map(row => row.seed).concat(today ? [today] : [])
  const used = new Set(seeds.flatMap(seed => decodeSeed(seed)?.rounds.map(round => round.name) ?? []))
  const taken = new Set(today ? decodeSeed(today).rounds.map(round => round.name) : [])
  const all = Array.from(answers, ([name, answer]) => Object.assign({ name }, answer)).filter(round => !taken.has(round.name)).sort((a, b) => a.name.localeCompare(b.name))
  const fresh = all.filter(round => !used.has(round.name))
  const left = fresh.length >= ROUNDS ? fresh : all
  const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32
  const picked = []
  while (picked.length < ROUNDS && left.length) {
    const weights = left.map(round => spreadWeight(round, picked))
    let roll = random() * weights.reduce((sum, weight) => sum + weight, 0)
    const choice = left.find((round, n) => (roll -= weights[n]) < 0) ?? left[left.length - 1]
    picked.push(choice)
    left.splice(left.indexOf(choice), 1)
  }
  return encodeSeed({ rules: MODE_RULES[mode], time: TIME_LIMIT, rounds: picked.map(round => ({ name: round.name, code: Math.floor(random() * VIEW_CODES) })) })
}

function timed(seed) {
  return encodeSeed(Object.assign(decodeSeed(seed), { time: TIME_LIMIT }))
}

async function dailySeed(env, request, mode, day) {
  const stored = await storedSeed(env.DB, mode, day)
  if (stored) {
    return timed(stored)
  }
  if (mode === "hard") {
    await dailySeed(env, request, "normal", day)
  }
  await env.DB.prepare(`INSERT OR IGNORE INTO ${TABLES[mode].seeds} (day, seed) VALUES (?, ?)`).bind(day, await pickSeed(env, request, mode, day)).run()
  return timed(await storedSeed(env.DB, mode, day))
}

async function pastScores(db, mode, names) {
  return (mode === "hard" ? await pastFrom(db, "mode = 'hard'", names) : null) ?? pastFrom(db, "TRUE", names)
}

function expected(past) {
  return past.reduce((sum, list) => sum + list.reduce((total, score) => total + score, 0) / list.length, 0)
}

async function pastFrom(db, matching, names) {
  const { results } = await db.prepare(`SELECT score FROM guesses WHERE ${matching} ORDER BY id DESC LIMIT ?`).bind(PAST_GUESSES).all()
  if (results.length < MIN_PAST_GUESSES) {
    return null
  }
  const overall = results.map(row => row.score)
  const lists = await Promise.all(names.map(name => db.prepare(`SELECT score FROM guesses WHERE name = ? AND ${matching} ORDER BY id DESC LIMIT ?`).bind(name, PAST_GUESSES).all().then(({ results }) => results.map(row => row.score))))
  return lists.map(list => list.length ? list : overall)
}

async function standing(env, mode, day, seed, score, saved = true) {
  const { results } = await env.DB.prepare(`SELECT score FROM ${TABLES[mode].scores} WHERE day = ?`).bind(day).all()
  const players = results.length
  const others = results.map(row => row.score)
  const own = saved ? others.indexOf(score) : -1
  if (own >= 0) {
    others.splice(own, 1)
  }
  const max = ROUNDS * MAX_POINTS
  const bins = new Array(BINS).fill(0)
  const bin = value => Math.min(Math.floor(value / max * BINS), BINS - 1)
  const below = others.reduce((sum, other) => sum + (other < score ? 1 : other === score ? 0.5 : 0), 0)
  others.forEach(other => bins[bin(other)]++)
  let total = others.reduce((sum, other) => sum + other, 0)
  let weight = others.length
  let share = below
  const past = await pastScores(env.DB, mode, decodeSeed(seed).rounds.map(round => round.name))
  if (past) {
    const random = seededRandom(dayNumber(day) + 1)
    let simulatedBelow = 0
    let simulatedTotal = 0
    for (let n = 0; n < SAMPLES; n++) {
      const sample = past.reduce((sum, list) => sum + list[Math.floor(random() * list.length)], 0)
      simulatedBelow += sample < score ? 1 : sample === score ? 0.5 : 0
      simulatedTotal += sample
      bins[bin(sample)] += PAST_PLAYERS / SAMPLES
    }
    share += PAST_PLAYERS * simulatedBelow / SAMPLES
    total += PAST_PLAYERS * simulatedTotal / SAMPLES
    weight += PAST_PLAYERS
  }
  if (!weight) {
    return { players, percentile: null, average: null, spread: null }
  }
  const peak = Math.max(...bins)
  return { players, percentile: Math.round(share / weight * 1000) / 10, average: Math.round(total / weight), spread: bins.map(value => Math.round(value / peak * 100) / 100) }
}

function validDay(day, now) {
  return typeof day === "string" && [dayOf(now), dayOf(now - DAY_MS)].includes(day)
}

export async function onRequestGet({ env, request }) {
  await ensureSchema(env.DB)
  const params = new URL(request.url).searchParams
  const mode = modeOf(params.get("mode"))
  const { seeds, scores } = TABLES[mode]
  const now = Date.now()
  const next = Date.parse(`${dayOf(now)}T00:00:00Z`) + DAY_MS
  if (params.has("history")) {
    await dailySeed(env, request, mode, dayOf(now))
    const { results } = await env.DB.prepare(`SELECT ${seeds}.day, ${seeds}.seed, COUNT(${scores}.id) AS players, ROUND(AVG(${scores}.score)) AS average FROM ${seeds} LEFT JOIN ${scores} ON ${scores}.day = ${seeds}.day WHERE ${seeds}.day <= ? GROUP BY ${seeds}.day ORDER BY ${seeds}.day DESC LIMIT ?`).bind(dayOf(now), HISTORY_DAYS).all()
    return Response.json({ days: results.map(row => Object.assign({}, row, { seed: timed(row.seed) })) }, { headers: { "Cache-Control": "no-store" } })
  }
  const asked = params.get("day")
  const past = !validDay(asked, now) && /^\d{4}-\d{2}-\d{2}$/.test(asked ?? "") && asked < dayOf(now) ? await storedSeed(env.DB, mode, asked) : null
  const day = validDay(asked, now) || past ? asked : dayOf(now)
  const seed = past ? timed(past) : await dailySeed(env, request, mode, day)
  const score = Number(params.get("score"))
  if (params.has("score") && Number.isInteger(score) && score >= 0 && score <= ROUNDS * MAX_POINTS) {
    return Response.json(Object.assign({ day, seed, next }, await standing(env, mode, day, seed, score, !params.has("unsaved"))), { headers: { "Cache-Control": "no-store" } })
  }
  const { players, total } = await env.DB.prepare(`SELECT COUNT(*) AS players, SUM(score) AS total FROM ${scores} WHERE day = ?`).bind(day).first()
  const guesses = await pastScores(env.DB, mode, decodeSeed(seed).rounds.map(round => round.name))
  const average = guesses ? Math.round(((total ?? 0) + PAST_PLAYERS * expected(guesses)) / (players + PAST_PLAYERS)) : players ? Math.round(total / players) : null
  return Response.json({ day, seed, next, players, average }, { headers: { "Cache-Control": "no-store" } })
}

export async function onRequestPost({ env, request }) {
  const { day, score, mode: asked } = await request.json().catch(() => ({}))
  if (!validDay(day, Date.now()) || !Number.isInteger(score) || score < 0 || score > ROUNDS * MAX_POINTS) {
    return Response.json({ error: `Needs today's or yesterday's day and a score from 0 to ${ROUNDS * MAX_POINTS}` }, { status: 400 })
  }
  const mode = modeOf(asked)
  await ensureSchema(env.DB)
  const seed = await dailySeed(env, request, mode, day)
  await env.DB.prepare(`INSERT INTO ${TABLES[mode].scores} (day, score) VALUES (?, ?)`).bind(day, score).run()
  return Response.json(Object.assign({ day, seed }, await standing(env, mode, day, seed, score)))
}

import { loadAnswers } from "../../src/lib/answers.js"
import { MAX_POINTS, ROUNDS } from "../../src/lib/game.js"
import { MODE_RULES } from "../../src/lib/rules.js"
import { decodeSeed, encodeSeed, seededRandom } from "../../src/lib/seed.js"

const DAY_MS = 86400000
const FRESH_DAYS = 30
const SPREAD_METRES = 1500
const NEAR_WEIGHT = 0.1
const VIEW_CODES = 36 ** 3
const PAST_GUESSES = 500
const PAST_PLAYERS = 30
const SAMPLES = 2000
const BINS = 25
const HISTORY_DAYS = 60
const TIME_LIMIT = 180

let schemaReady = null

function ensureSchema(db) {
  schemaReady ??= db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS daily (day TEXT PRIMARY KEY, seed TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS daily_scores (id INTEGER PRIMARY KEY, day TEXT NOT NULL, score INTEGER NOT NULL)"),
    db.prepare("CREATE INDEX IF NOT EXISTS daily_scores_day ON daily_scores (day)")
  ]).catch(error => {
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

function spreadWeight(round, picked) {
  const nearest = Math.min(...picked.filter(other => other.game === round.game).map(other => Math.hypot(other.x - round.x, other.y - round.y)))
  return Math.min(Math.max(nearest / SPREAD_METRES, NEAR_WEIGHT), 1)
}

async function pickSeed(env, request, day) {
  const answers = await loadAnswers(env, request)
  const { results } = await env.DB.prepare("SELECT seed FROM daily WHERE day < ? ORDER BY day DESC LIMIT ?").bind(day, FRESH_DAYS).all()
  const used = new Set(results.flatMap(row => decodeSeed(row.seed)?.rounds.map(round => round.name) ?? []))
  const all = Array.from(answers, ([name, answer]) => Object.assign({ name }, answer)).sort((a, b) => a.name.localeCompare(b.name))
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
  return encodeSeed({ rules: MODE_RULES.normal, time: TIME_LIMIT, rounds: picked.map(round => ({ name: round.name, code: Math.floor(random() * VIEW_CODES) })) })
}

function timed(seed) {
  return encodeSeed(Object.assign(decodeSeed(seed), { time: TIME_LIMIT }))
}

async function dailySeed(env, request, day) {
  const stored = await env.DB.prepare("SELECT seed FROM daily WHERE day = ?").bind(day).first()
  if (stored) {
    return timed(stored.seed)
  }
  await env.DB.prepare("INSERT OR IGNORE INTO daily (day, seed) VALUES (?, ?)").bind(day, await pickSeed(env, request, day)).run()
  return timed((await env.DB.prepare("SELECT seed FROM daily WHERE day = ?").bind(day).first()).seed)
}

async function pastScores(db, names) {
  const lists = await Promise.all(names.map(name => db.prepare("SELECT score FROM guesses WHERE name = ? ORDER BY id DESC LIMIT ?").bind(name, PAST_GUESSES).all().then(({ results }) => results.map(row => row.score))))
  if (lists.every(list => list.length)) {
    return lists
  }
  const { results } = await db.prepare("SELECT score FROM guesses ORDER BY id DESC LIMIT ?").bind(PAST_GUESSES).all()
  const overall = results.map(row => row.score)
  return overall.length ? lists.map(list => list.length ? list : overall) : null
}

async function standing(env, day, seed, score, saved = true) {
  const { results } = await env.DB.prepare("SELECT score FROM daily_scores WHERE day = ?").bind(day).all()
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
  const past = await pastScores(env.DB, decodeSeed(seed).rounds.map(round => round.name))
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
  const now = Date.now()
  const next = Date.parse(`${dayOf(now)}T00:00:00Z`) + DAY_MS
  if (params.has("history")) {
    const { results } = await env.DB.prepare("SELECT daily.day, daily.seed, COUNT(daily_scores.id) AS players, ROUND(AVG(daily_scores.score)) AS average FROM daily LEFT JOIN daily_scores ON daily_scores.day = daily.day WHERE daily.day < ? GROUP BY daily.day ORDER BY daily.day DESC LIMIT ?").bind(dayOf(now), HISTORY_DAYS).all()
    return Response.json({ days: results.map(row => Object.assign({}, row, { seed: timed(row.seed) })) }, { headers: { "Cache-Control": "no-store" } })
  }
  const asked = params.get("day")
  const stored = !validDay(asked, now) && /^\d{4}-\d{2}-\d{2}$/.test(asked ?? "") && asked < dayOf(now) ? await env.DB.prepare("SELECT seed FROM daily WHERE day = ?").bind(asked).first() : null
  const day = validDay(asked, now) || stored ? asked : dayOf(now)
  const seed = stored ? timed(stored.seed) : await dailySeed(env, request, day)
  const score = Number(params.get("score"))
  if (params.has("score") && Number.isInteger(score) && score >= 0 && score <= ROUNDS * MAX_POINTS) {
    return Response.json(Object.assign({ day, seed, next }, await standing(env, day, seed, score, !params.has("unsaved"))), { headers: { "Cache-Control": "no-store" } })
  }
  const { players, average } = await env.DB.prepare("SELECT COUNT(*) AS players, ROUND(AVG(score)) AS average FROM daily_scores WHERE day = ?").bind(day).first()
  return Response.json({ day, seed, next, players, average }, { headers: { "Cache-Control": "no-store" } })
}

export async function onRequestPost({ env, request }) {
  const { day, score } = await request.json().catch(() => ({}))
  if (!validDay(day, Date.now()) || !Number.isInteger(score) || score < 0 || score > ROUNDS * MAX_POINTS) {
    return Response.json({ error: `Needs today's or yesterday's day and a score from 0 to ${ROUNDS * MAX_POINTS}` }, { status: 400 })
  }
  await ensureSchema(env.DB)
  const seed = await dailySeed(env, request, day)
  await env.DB.prepare("INSERT INTO daily_scores (day, score) VALUES (?, ?)").bind(day, score).run()
  return Response.json(Object.assign({ day, seed }, await standing(env, day, seed, score)))
}

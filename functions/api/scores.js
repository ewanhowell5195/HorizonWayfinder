import { loadAnswers } from "../../src/lib/answers.js"
import { MAX_POINTS } from "../../src/lib/game.js"
import { ensureGuesses } from "../../src/lib/guesses.js"
import { MAX_SECONDS, MISS_METRES, TIMED_FROM } from "../../src/lib/stats.js"

const GAMES = ["hzd", "hfw"]
const HEAT_GUESSES = 256

function distance(answer, guess) {
  return guess.game === answer.game ? Math.min(Math.hypot(guess.x - answer.x, guess.y - answer.y), MISS_METRES) : MISS_METRES
}

export async function onRequestGet({ env, request }) {
  await ensureGuesses(env.DB)
  const name = new URL(request.url).searchParams.get("name")
  if (name) {
    const { results } = await env.DB.prepare("SELECT game, x, y FROM guesses WHERE name = ? ORDER BY id DESC LIMIT ?").bind(name, HEAT_GUESSES).all()
    return Response.json(results.map(row => [row.game, row.x, row.y]), { headers: { "Cache-Control": "public, max-age=300" } })
  }
  const { results } = await env.DB.prepare("SELECT name, count, total, distance, seconds, timed FROM totals").all()
  return Response.json(Object.fromEntries(results.map(row => [row.name, { count: row.count, average: Math.round(row.total / row.count), distance: Math.round(row.distance / row.count), seconds: row.timed ? Math.round(row.seconds / row.timed * 10) / 10 : null, timed: row.timed }])), { headers: { "Cache-Control": "public, max-age=300" } })
}

export async function onRequestPost({ env, request }) {
  const guess = await request.json().catch(() => ({}))
  const { name, score, game, x, y, mode, seconds, limit } = guess
  const answer = typeof name === "string" && (await loadAnswers(env, request)).get(name)
  if (!answer || !Number.isInteger(score) || score < 0 || score > MAX_POINTS || !GAMES.includes(game) || !Number.isFinite(x) || !Number.isFinite(y)) {
    return Response.json({ error: "Needs a known photosphere name, a score from 0 to 5000, a game and the guess x and y" }, { status: 400 })
  }
  const timed = Number.isFinite(seconds) && seconds >= 0 && Number.isInteger(limit) && limit >= 0
  const spent = timed ? Math.min(seconds, limit || MAX_SECONDS, MAX_SECONDS) : null
  const counted = timed && (!limit || limit >= TIMED_FROM)
  await ensureGuesses(env.DB)
  await env.DB.batch([
    env.DB.prepare("INSERT INTO guesses (name, score, game, x, y, mode, seconds, time_limit) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)").bind(name, score, game, x, y, mode === "hard" ? "hard" : null, spent, timed ? limit : null),
    env.DB.prepare("INSERT INTO totals (name, count, total, distance, seconds, timed) VALUES (?1, 1, ?2, ?3, ?4, ?5) ON CONFLICT (name) DO UPDATE SET count = count + 1, total = total + ?2, distance = distance + ?3, seconds = seconds + ?4, timed = timed + ?5").bind(name, score, distance(answer, guess), counted ? spent : 0, counted ? 1 : 0)
  ])
  return new Response(null, { status: 204 })
}

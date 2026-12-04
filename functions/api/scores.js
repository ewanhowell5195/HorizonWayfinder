import { loadAnswers } from "../../src/lib/answers.js"
import { MAX_POINTS } from "../../src/lib/game.js"
import { ensureGuesses } from "../../src/lib/guesses.js"
import { MISS_METRES } from "../../src/lib/stats.js"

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
  const { results } = await env.DB.prepare("SELECT name, count, total, distance FROM totals").all()
  return Response.json(Object.fromEntries(results.map(row => [row.name, { count: row.count, average: Math.round(row.total / row.count), distance: Math.round(row.distance / row.count) }])), { headers: { "Cache-Control": "public, max-age=300" } })
}

export async function onRequestPost({ env, request }) {
  const guess = await request.json().catch(() => ({}))
  const { name, score, game, x, y, mode } = guess
  const answer = typeof name === "string" && (await loadAnswers(env, request)).get(name)
  if (!answer || !Number.isInteger(score) || score < 0 || score > MAX_POINTS || !GAMES.includes(game) || !Number.isFinite(x) || !Number.isFinite(y)) {
    return Response.json({ error: "Needs a known photosphere name, a score from 0 to 5000, a game and the guess x and y" }, { status: 400 })
  }
  await ensureGuesses(env.DB)
  await env.DB.batch([
    env.DB.prepare("INSERT INTO guesses (name, score, game, x, y, mode) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(name, score, game, x, y, mode === "hard" ? "hard" : null),
    env.DB.prepare("INSERT INTO totals (name, count, total, distance) VALUES (?1, 1, ?2, ?3) ON CONFLICT (name) DO UPDATE SET count = count + 1, total = total + ?2, distance = distance + ?3").bind(name, score, distance(answer, guess))
  ])
  return new Response(null, { status: 204 })
}

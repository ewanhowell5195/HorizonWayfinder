import { decodePosition } from "./position.js"

let answers = null

export function loadAnswers(env, request) {
  answers ??= env.ASSETS.fetch(new URL("/photospheres/photospheres.json", request.url)).then(response => response.json()).then(async index => {
    const entries = Object.entries(index).flatMap(([game, list]) => Object.entries(list).map(([name, text]) => ({ name, game, text })))
    return new Map(await Promise.all(entries.map(async ({ name, game, text }) => {
      const [x, y] = await decodePosition(name, text)
      return [name, { game, x, y }]
    })))
  }).catch(error => {
    answers = null
    throw error
  })
  return answers
}

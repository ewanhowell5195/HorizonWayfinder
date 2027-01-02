import { dailyDay, dailyKey, dailyName, dailyOfParams, dailyPath, dayLabel, todayUtc } from "./daily.js"
import { MAX_POINTS, ROUNDS, formatDistance } from "./game.js"
import { decodeMetres, decodeScore, decodeSeed, scoreQuery } from "./seed.js"

export const PAGES = {
  play: {
    name: "New Game",
    description: "Pick Zero Dawn, Forbidden West or both, choose your rules, then guess where each photosphere was taken.",
    image: "social/play.jpg",
    buttons: [["Play", "play"], ["Open the map", "map"]]
  },
  map: {
    name: "World Map",
    description: "Explore the maps of Horizon Zero Dawn and Horizon Forbidden West, and every photosphere you have found.",
    image: "social/map.jpg",
    buttons: [["Open the map", "map"], ["Play", "play"]]
  },
  daily: {
    name: "Daily Challenge",
    description: "The same five photospheres for everyone, every day. One scored try, ranked against everyone who plays.",
    image: "social/daily.jpg",
    buttons: [["Play the Daily", "daily"], ["Play", "play"]]
  },
  privacy: {
    name: "Privacy Policy",
    description: "How Horizon Wayfinder handles your data.",
    image: "social/home.jpg",
    buttons: [["Play", "play"], ["Open the map", "map"]]
  },
  results: {
    name: "Results",
    description: "See every guess on the map, then play the same photospheres and try to beat it.",
    image: "social/challenge.jpg",
    buttons: [],
    linked: false
  },
  challenge: {
    name: "Challenge",
    description: "Play the same photospheres and try to beat their score.",
    image: "social/challenge.jpg",
    buttons: [],
    linked: false
  }
}

export const PAGE_ALIASES = { setup: "play", game: "play" }

export function pageFor(route) {
  return Object.hasOwn(PAGES, route) ? route : PAGE_ALIASES[route] ?? null
}

function scoreToBeat(score, max, metres) {
  return `Score to beat: ${score.toLocaleString("en")} out of ${max.toLocaleString("en")}${metres === null ? "" : ` (${formatDistance(metres)} off)`}.`
}

export function challengeDetail(search, origin) {
  const seed = decodeSeed(search)
  if (!seed) {
    return null
  }
  const max = seed.rounds.length * MAX_POINTS
  const score = decodeScore(search, max)
  const metres = decodeMetres(search, max)
  const url = `${origin}/challenge?seed=${seed.code}${score === null ? "" : `&${scoreQuery(score, metres)}`}`
  return {
    description: score === null ? PAGES.challenge.description : `${scoreToBeat(score, max, metres)} Play the same ${seed.rounds.length} photospheres and see if you can do better.`,
    url,
    buttons: [["Accept the Challenge", url]]
  }
}

export function dailyDetail(number, search, origin, hard = false) {
  const day = dailyDay(number, hard) ?? dailyKey(todayUtc(), hard)
  const max = ROUNDS * MAX_POINTS
  const score = dailyDay(number, hard) ? decodeScore(search, max) : null
  const metres = score === null ? null : decodeMetres(search, max)
  const url = `${origin}/${dailyPath(day, score, metres)}`
  return {
    name: `${dailyName(day)} · ${dayLabel(day)}`,
    description: score === null ? `The ${hard ? "hard daily" : "daily"} from ${dayLabel(day)}. The same five photospheres for everyone.` : `${scoreToBeat(score, max, metres)} Play the same five photospheres and see if you can do better.`,
    url,
    buttons: [[`Play the ${dailyName(day)}`, url]]
  }
}

export function resultsDetail(search, origin) {
  const params = new URLSearchParams(search)
  const day = dailyOfParams(params)
  const seed = params.has("daily") ? null : decodeSeed(params.get("seed"))
  if (!day && !seed) {
    return null
  }
  const max = (seed ? seed.rounds.length : ROUNDS) * MAX_POINTS
  const score = /^\d+$/.test(params.get("s") ?? "") && Number(params.get("s")) <= max ? Number(params.get("s")) : null
  const url = `${origin}/results?${params}`
  return {
    name: day ? `Results · ${dailyName(day)} · ${dayLabel(day)}` : "Results",
    description: `${score === null ? "See" : `Scored ${score.toLocaleString("en")} out of ${max.toLocaleString("en")}. See`} every guess on the map, then try to beat it.`,
    image: day ? "social/daily.jpg" : null,
    url,
    buttons: [["See the Results", url]]
  }
}

function embedJson(json, title, url, description, imageUrl, buttons) {
  const embed = JSON.parse(json)
  embed.component.components = [
    { type: 10, content: `## ${url ? `[${title}](${url})` : title}\n${description}` },
    { type: 12, items: [{ media: { url: imageUrl } }] }
  ].concat(buttons.length ? [{ type: 1, components: buttons.map(([label, link]) => ({ type: 2, style: 5, url: link, label })) }] : [])
  return JSON.stringify(embed)
}

export function pageHtml(index, page, origin, detail = {}, app = "") {
  const base = PAGES[page]
  const title = `${detail.name ?? base.name} · Horizon Wayfinder`
  const description = detail.description ?? base.description
  const url = detail.url ?? (base.linked === false ? null : `${origin}/${page}`)
  const buttons = detail.buttons ?? base.buttons.map(([label, route]) => [label, `${origin}/${route}`])
  const imageUrl = `${origin}/${detail.image ?? base.image}`
  const swaps = [
    [/<title>[^<]*<\/title>/, `<title>${title}</title>`],
    [/(<meta name="description" content=")[^"]*/, `$1${description}`],
    url ? [/(<link rel="canonical" href=")[^"]*/, `$1${url}`] : [/\s*<link rel="canonical"[^>]*>/, ""],
    [/(<meta property="og:title" content=")[^"]*/, `$1${title}`],
    [/(<meta property="og:description" content=")[^"]*/, `$1${description}`],
    url ? [/(<meta property="og:url" content=")[^"]*/, `$1${url}`] : [/\s*<meta property="og:url"[^>]*>/, ""],
    [/(<meta property="og:image" content=")[^"]*/, `$1${imageUrl}`],
    [/(<script id="discord:component-embed" type="application\/json">)([\s\S]*?)(<\/script>)/, (whole, open, json, close) => open + embedJson(json, title, url, description, imageUrl, buttons) + close],
    [/(<div id="app">)[\s\S]*?(<\/div>\s*<noscript>)/, (whole, open, close) => open + app + close]
  ]
  let html = index
  for (const [pattern, replacement] of swaps) {
    if (!pattern.test(html)) {
      throw new Error(`${page}.html: index.html has no match for ${pattern}`)
    }
    html = html.replace(pattern, replacement)
  }
  return html
}

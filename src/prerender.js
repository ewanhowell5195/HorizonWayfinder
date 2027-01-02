import { createSSRApp, h, provide, ref } from "vue"
import { renderToString } from "vue/server-renderer"
import ChallengeScreen from "./components/ChallengeScreen.vue"
import DailyScreen from "./components/DailyScreen.vue"
import GamesScreen from "./components/GamesScreen.vue"
import HomeScreen from "./components/HomeScreen.vue"
import LoadingEmblem from "./components/LoadingEmblem.vue"
import MenuMark from "./components/MenuMark.vue"
import PrivacyScreen from "./components/PrivacyScreen.vue"
import { dailyDay } from "./lib/daily.js"
import { MAX_POINTS, ROUNDS } from "./lib/game.js"
import { LOCATIONS, TRIBES, fullRules, tribeOrder, tribesOf } from "./lib/rules.js"
import { decodeMetres, decodeScore, decodeSeed } from "./lib/seed.js"

const SCREENS = {
  home: ({ counts }) => h(HomeScreen, { visible: true, prerendered: true, count: counts.both, ready: false, best: null, last: null, average: null, dailyMode: "normal" }),
  games: ({ counts }) => h(GamesScreen, { visible: true, back: true, ready: false, counts, locationCounts: Object.fromEntries(LOCATIONS.map(location => [location.id, 0])), available: 0, games: "both", preview: null, lit: [], litTribes: [], tribeAreas: null, frames: null, tribes: tribeOrder(tribesOf("both").filter(tribe => tribe.tribe)), tribeFilter: false, tribeCounts: Object.fromEntries(TRIBES.map(tribe => [tribe.id, 0])), matched: true, customRules: fullRules(null), seed: "", seedError: "", phone: false }),
  map: () => h("div", { class: "map-cover" }, [h(LoadingEmblem)]),
  daily: ({ number, search, hard = false }) => {
    const day = number === undefined ? null : dailyDay(number, hard)
    return h(DailyScreen, { visible: true, back: true, ready: false, mode: hard ? "hard" : "normal", today: null, focus: day ? { day, score: decodeScore(search, ROUNDS * MAX_POINTS), metres: decodeMetres(search, ROUNDS * MAX_POINTS), seed: null } : null, results: {}, progress: [], finished: [], history: null, now: 0, max: ROUNDS * MAX_POINTS })
  },
  privacy: () => h(PrivacyScreen, { visible: true, back: true }),
  challenge: ({ search }) => {
    const seed = decodeSeed(search)
    if (!seed) {
      throw new Error(`challenge: no seed in ${search}`)
    }
    return h(ChallengeScreen, { visible: true, ready: false, rules: seed.rules, games: seed.games, rounds: seed.rounds.length, time: seed.time || 0, score: decodeScore(search, seed.rounds.length * MAX_POINTS), metres: decodeMetres(search, seed.rounds.length * MAX_POINTS), error: "" })
  }
}

export function renderPage(page, options = {}) {
  if (!Object.hasOwn(SCREENS, page)) {
    throw new Error(`no prerendered screen for ${page}`)
  }
  return renderToString(createSSRApp({
    setup() {
      provide("firstLoad", ref(true))
      return () => h("div", { class: "prerendered" }, [h(MenuMark, { class: "shown", home: page === "home" }), SCREENS[page](options)])
    }
  }))
}

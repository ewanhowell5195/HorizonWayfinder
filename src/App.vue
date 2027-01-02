<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, toRaw, watch, watchEffect } from "vue"
import AtlasScreen from "./components/AtlasScreen.vue"
import LoadingEmblem from "./components/LoadingEmblem.vue"
import ChallengeScreen from "./components/ChallengeScreen.vue"
import DailyScreen from "./components/DailyScreen.vue"
import GameHud from "./components/GameHud.vue"
import GuessPanel from "./components/GuessPanel.vue"
import HomeScreen from "./components/HomeScreen.vue"
import MenuMark from "./components/MenuMark.vue"
import MapView from "./components/MapView.vue"
import PhotoSphere from "./components/PhotoSphere.vue"
import ScoreReveal from "./components/ScoreReveal.vue"
import SwapText from "./components/SwapText.vue"
import RoundIntro from "./components/RoundIntro.vue"
import SlideBackdrop from "./components/SlideBackdrop.vue"
import GamesScreen from "./components/GamesScreen.vue"
import AreasScreen from "./components/AreasScreen.vue"
import SetupScreen from "./components/SetupScreen.vue"
import ScoresScreen from "./components/ScoresScreen.vue"
import PrivacyScreen from "./components/PrivacyScreen.vue"
import CustomiseScreen from "./components/CustomiseScreen.vue"
import FinalResults from "./components/FinalResults.vue"
import ResultsGate from "./components/ResultsGate.vue"
import PartyScreen from "./components/PartyScreen.vue"
import PlayScreen from "./components/PlayScreen.vue"
import PartyBoard from "./components/PartyBoard.vue"
import DuelBoard from "./components/DuelBoard.vue"
import DuelResults from "./components/DuelResults.vue"
import SpectateBar from "./components/SpectateBar.vue"
import PartyGuessed from "./components/PartyGuessed.vue"
import NavLink from "./components/NavLink.vue"
import { PARTY_COLOURS, createParty, joinParty, leaveParty, localTime, onParty, onPartyView, party, partyName, partyView, savedSeat, sendParty, setPartyAway, setPartyName } from "./lib/party.js"
import { DUEL_HEALTH, DUEL_HEAL_ROUND, DUEL_PERFECT_HEAL, DUEL_ROUNDS, cleanCode, duelRound, duelStep, duelWinner } from "./lib/partyRules.js"
import { MAX_POINTS, ROUNDS, distanceLabel, formatDistance, perfectMetres, points, readStore, shuffle, wait, writeStore } from "./lib/game.js"
import { cauldronFor, loadCard } from "./lib/cauldrons.js"
import { answerMarker, devMarker, partyPin, pin } from "./lib/markers.js"
import { pointLocation } from "./lib/locations.js"
import { decodePosition } from "./lib/position.js"
import { DEFAULT_MODE, DEFAULT_PARTY_TIME, DEFAULT_TIME, GAME_NAMES, LOCATIONS, MODE_NAMES, MODE_RULES, PARTY_LIMITS, RULES, TIME_LIMITS, TRIBES, timeLabel, fullRules, gamesOf, modeOf, offTribes, SHARED_TRIBES, tribeOn, tribeOrder, tribeRules, tribesOf, wholeGames, withGames } from "./lib/rules.js"
import { loadGuesses, loadScores, recordGuess, scoreColour } from "./lib/stats.js"
import { landBoxes, loadTribes, tribeAt } from "./lib/tribes.js"
import { decodeMetres, decodeScore, decodeSeed, encodeSeed, seededRandom, seedLink } from "./lib/seed.js"
import { useMedia } from "./lib/media.js"
import { codeView, pickView, viewCode } from "./lib/view.js"
import { fetchImage, inLockedFrame, lockedSpan } from "./lib/sphere.js"
import { dailyDay, dailyKey, dailyName, dailyOfParams, dailyPath, dailyQuery, dayLabel, fetchDaily, fetchDailyHistory, firstDay, isHard, keyDay, postDaily, todayUtc, yesterdayUtc } from "./lib/daily.js"
import { decodeGuesses, decodeResults, decodeSeconds, encodeResults, guessCode, resultsPath } from "./lib/results.js"

const COUNTDOWN = 3
const SEPARATE_PIECE = "hfw-east"
// after RoundIntro's per tick ring step (0.45 s) and pulse (0.7 s) have finished
const QUIET_MS = 700
const MAP_DELAY_MS = 1200
const SWAP_FADE_MS = 200
const SPHERE_COUNTS = __SPHERE_COUNTS__
const SCREEN_PATHS = { home: "", scores: "", games: "play", areas: "play", setup: "setup", customise: "setup", challenge: "challenge", game: "game", atlas: "map", daily: "daily", results: "results", privacy: "privacy", party: "party", modes: "play" }
const PARTY_TIME = "partyTime"
const PARTY_DUEL = "partyDuel"
// the PartyBoard width plus its margin
const PARTY_BOARD_ROOM = 360
const VIEW_SEND_MS = 200
// .party-slot's bottom on narrow screens
const PARTY_NARROW_BOTTOM = 84
// PartyBoard's .status height and offset, plus a margin
const PARTY_NARROW_GAP = 56
const FOUND = "found"
const MAP_TAB = "atlasTab"
const DAILY_RESULTS = "dailyResults"
const DAILY_KEEP = 30
const DAILY_GAMES = "dailyGames"
const DAILY_MODE = "dailyMode"
const CLOCK_TICK_MS = 30000
const MAP_SORT = "atlasSort"
const FOCUS_METRES = 1500
const SIDEBAR = { width: 320, edge: [20, 0.036, 34], gap: 16 }
const SIDEBAR_PHONE = { top: 64, height: 0.4, gap: 12 }
const RECENT = "recentRounds"
const RECENT_GAMES = 2
const SPREAD_METRES = 1500
const NEAR_WEIGHT = 0.1
const HEAL_DEFAULT_DIFFICULTY = 5
const HEAL_BIAS = 2
const BEST_GUESSES = "bestGuesses"
const MISSED = { "Wrong game": "You guessed the wrong game", "Too far away": "Your guess was too far away", "Out of time": "You ran out of time" }
const ATLAS_RADIUS_METRES = 400
const MOVE_MIN_METRES = 15
const MOVE_CHOICES = 3
const MOVE_SPREAD_METRES = 80
const MOVE_IN_VIEW = 2
const MOVE_FRAME_SHARE = 0.85
const ATLAS_CHOICES = 5
const ATLAS_BUBBLES = "atlasBubbles"
const MAP_READY_TIMEOUT_MS = 10000
// the .bigmap opacity transition
const MAP_FADE_MS = 450
// --tuck in GuessPanel.vue
const MINIMAP_TUCK = 40 - 8 * Math.SQRT2
const MINIMAP_PAD = 6
const MINIMAP_MARGIN = 1.04
// the .marker.atlas opacity transition in styles.css
const PIN_FADE_MS = 400
const REVEAL_COUNT_DELAY_MS = 1000
const REVEAL_COUNT_MS = 1600
const REVEAL_DOCK_MS = 3000
const SAVED_GAME = "savedGame"
const REVEALED_GAMES = "revealedGames"
const FOCUS_BAR_HEIGHT = 110
// the <title> in index.html
const HOME_TITLE = "Horizon Wayfinder · A GeoGuessr Style Game for Horizon"
const GAME_SUFFIXES = { both: "", hzd: "ZeroDawn", hfw: "ForbiddenWest" }
const GAME_TITLES = { hzd: "Horizon Zero Dawn Remastered", hfw: "Horizon Forbidden West" }
const COMBINATIONS = ["easy", "normal", "hard"].flatMap(modeName => Object.keys(GAME_SUFFIXES).flatMap(which => TIME_LIMITS.map(time => [modeName, which, time])))
const TIPS = [
  "Hover the map in the corner to open it. The button in its corner makes it bigger.",
  "Right drag pans the map without moving your pin.",
  "Click your pin again to take it back.",
  "Space or Enter locks in your guess.",
  "Look for landmarks on the skyline: ruins, mountains and machine sites."
]
const COMPASS_TIP = "The compass at the top shows which way you are facing."
const PAN_TIP = "Drag to look around."
const ZOOM_TIP = "Scroll or pinch to zoom in on far off details."
const LOCKED_TIP = "The view is locked. Everything you get is already in frame."

const phase = ref("menu")
const mode = ref(["easy", "hard", "custom"].includes(readStore("mode")) ? readStore("mode") : DEFAULT_MODE)
const customRules = ref(fullRules(readJson("customRules")))
const tribeFilter = ref(readStore("tribeFilter") === "true")
const timeLimit = ref(readStore("timeLimit") !== null && TIME_LIMITS.includes(Number(readStore("timeLimit"))) ? Number(readStore("timeLimit")) : DEFAULT_TIME)
const timeLeft = ref(null)
const games = ref("both")
const intro = ref(false)
const setup = ref(false)
const customising = ref(false)
const phone = useMedia("(max-width: 760px)")
const narrow = useMedia("(max-width: 899px)")
const choosing = ref(false)
const pickingAreas = ref(false)
const dailyPage = ref(false)
const scoresPage = ref(false)
const privacyPage = ref(false)
const partyPage = ref(false)
const modesPage = ref(false)
const partySetup = ref(false)
const partyPrefill = ref("")
const playerName = ref(partyName())
const partyTime = ref(TIME_LIMITS.includes(Number(readStore(PARTY_TIME))) && Number(readStore(PARTY_TIME)) ? Number(readStore(PARTY_TIME)) : DEFAULT_PARTY_TIME)
const partyDuel = ref(readStore(PARTY_DUEL) === "true")
const duelGame = ref(false)
const duelView = ref(null)
const partyLocked = ref(false)
const partyGame = ref(null)
const partySeed = ref(null)
const watching = ref(null)
const watched = ref(null)
const panelOpen = ref(false)
const breakdown = ref([])
const atlas = ref(false)
const found = ref(new Set(readJson(FOUND) || []))
const bestGuesses = ref(readJson(BEST_GUESSES) || {})
const swapped = ref(false)
const restoring = ref(false)
const resuming = ref(false)
const booting = ref(true)
const firstLoad = ref(true)
provide("firstLoad", firstLoad)
const swapFading = ref(false)
const pool = ref([])
const mapsReady = ref(false)
let mapsLoading = null
let poolLoading = null
const best = ref(null)
const last = ref(null)
const average = ref(null)
const overall = ref(null)
const heading = ref(0)
const holding = ref(false)
const clearView = computed(() => holding.value && !swapView.value)
const framed = ref(false)
const bars = ref(readStore("bars") === "true")
const barsTitle = computed(() => bars.value ? "Fill the screen" : "Show black bars")
const hasGuess = ref(false)
const status = reactive({ index: 1, count: ROUNDS, total: 0, progress: 0, label: "", tip: "", countdown: COUNTDOWN, waiting: false, held: false })
const result = ref(null)
const summary = ref(null)
const seedInput = ref(new URLSearchParams(location.search).get("seed") || "")
const seedError = ref("")
const challenge = ref(readChallenge(location.search))
const viewing = ref(null)
const focusedRound = ref(null)
const focusedPlayer = ref(null)
const focusPeek = ref(0)
const resultsCollapsed = ref(false)
const viewStats = ref(null)
const daily = ref(null)
const hardDaily = ref(null)
const dailyMode = ref(savedDailyMode())
const dailyResults = ref(readJson(DAILY_RESULTS) || {})
const clockNow = ref(Date.now())
const dailyHistory = ref({ normal: null, hard: null })
const dailyFocus = ref(null)
const dailyGames = ref(readJson(DAILY_GAMES) || {})
const dailyFinished = computed(() => Object.keys(dailyResults.value).filter(day => dailyResults.value[day].g))
const resultsGate = ref(null)
const dailyProgress = computed(() => Object.keys(dailyGames.value).filter(day => dailyGames.value[day].state !== "summary" && dailyGames.value[day].results.length))
const dailyCard = computed(() => cardOf(daily.value))
const hardDailyCard = computed(() => cardOf(hardDaily.value))
const dailyUnplayed = computed(() => [["normal", daily.value], ["hard", hardDaily.value]].filter(([mode, today]) => today && !dailyResults.value[today.day]).map(([mode]) => mode))
const atlasPicked = ref(null)
const atlasHovered = ref(null)
const atlasScores = ref(null)
const atlasSort = ref(readStore(MAP_SORT) || "newest")
const homeFold = ref(Infinity)
const menuMark = ref(null)
const markPush = computed(() => menuMark.value ? Math.min(homeFold.value - menuMark.value.$el.offsetTop - menuMark.value.$el.offsetHeight, 0) : 0)
if (seedInput.value && !challenge.value) {
  seedError.value = "That seed doesn't look right. Check it was copied in full."
}

const sphere = ref(null)
const backdrop = ref(null)
const minimap = ref(null)
const bigmap = ref(null)
const resultCard = ref(null)
const partyBoard = ref(null)
const finalResults = ref(null)

const isMenu = computed(() => phase.value === "menu")
const isRound = computed(() => phase.value === "round")
const homeShown = computed(() => !booting.value && isMenu.value && !challenge.value && !setup.value && !choosing.value && !atlas.value && !dailyPage.value && !scoresPage.value && !privacyPage.value && !partyPage.value && !modesPage.value && !restoring.value && !resultsGate.value)
const markShown = computed(() => !booting.value && !restoring.value && !resuming.value)
const showsMap = computed(() => (phase.value === "result" || phase.value === "summary" || atlas.value || Boolean(resultsGate.value)) && !viewing.value)
const devMode = ref(readStore("devMode") === "1")
const foundRounds = computed(() => pool.value.filter(round => found.value.has(round.name)))
const atlasRounds = computed(() => listTab.value === "dev" ? pool.value : foundRounds.value)
const atlasRows = computed(() => {
  const order = new Map(Array.from(found.value).map((name, n) => [name, n]))
  return atlasRounds.value.map(round => ({ name: round.name, game: round.game, area: LOCATIONS.find(location => location.id === round.location)?.name || "", tribe: TRIBES.find(tribe => tribe.tribe && tribe.tribe === round.tribe)?.name || "", stats: atlasScores.value?.[round.name] || null, colour: scoreColour(atlasScores.value?.[round.name]), best: bestGuesses.value[round.name] ?? null, order: order.get(round.name) ?? -1 }))
})
const playing = computed(() => isRound.value && !intro.value)
const swapView = computed(() => swapped.value && playing.value)
const infoBar = computed(() => {
  if (phase.value === "summary" && summary.value && focusedRound.value !== null) {
    return { title: `Round ${focusedRound.value + 1}`, focus: true, seconds: game.results[focusedRound.value]?.seconds }
  }
  const picked = atlas.value && pool.value.find(round => round.name === atlasPicked.value)
  if (picked) {
    return Object.assign(atlasInfo(picked), { focus: true })
  }
  return viewing.value && !viewing.value.loading && (phase.value !== "result" || atlas.value) ? viewing.value : null
})
const spot = ref(null)
const spotLoading = ref(null)
const nearby = ref([])
const viewedRound = ref(null)
const atlasBubbles = ref(readStore(ATLAS_BUBBLES) === "true")
const bubbles = computed(() => atlas.value ? atlasBubbles.value && viewing.value && !viewing.value.loading ? nearby.value : [] : gameRules.value.moving && (playing.value ? !partyLocked.value && !watching.value : viewedRound.value !== null && viewing.value && !viewing.value.loading) ? nearby.value : [])
const sphereActive = computed(() => playing.value || Boolean(viewing.value && !viewing.value.loading))
const choices = computed(() => pool.value.filter(round => rules.value[round.location] && tribeOn(rules.value, round.tribe)))
const tribeCounts = computed(() => Object.fromEntries(TRIBES.map(tribe => [tribe.id, pool.value.filter(round => rules.value[round.location] && tribeRules(round.tribe).includes(tribe.id)).length])))
const counts = computed(() => pool.value.length ? { both: pool.value.length, hzd: pool.value.filter(round => round.game === "hzd").length, hfw: pool.value.filter(round => round.game === "hfw").length } : SPHERE_COUNTS)
const locationCounts = computed(() => Object.fromEntries(LOCATIONS.map(location => [location.id, pool.value.filter(round => round.location === location.id).length])))
const roundCount = computed(() => Math.min(ROUNDS, choices.value.length))
const canPlay = computed(() => pool.value.length > 0)
const rules = computed(() => customLocations(mode.value === "custom" ? customRules.value : MODE_RULES[mode.value]))
const scored = computed(() => modeOf(rules.value) !== "custom")
const litAreas = computed(() => LOCATIONS.filter(location => rules.value[location.id]).map(location => location.id))
const tribeAreas = ref(null)
const tribeFrames = ref(null)
const availableTribes = computed(() => {
  const on = LOCATIONS.filter(location => customRules.value[location.id])
  if (!tribeAreas.value) {
    return tribeOrder(tribesOf(gamesOf(customRules.value)).filter(tribe => tribe.tribe))
  }
  return tribeOrder(TRIBES.filter(tribe => on.some(location => tribeAreas.value[location.game]?.[location.id]?.some(present => tribeRules(present).includes(tribe.id)))))
})
const litTribes = computed(() => TRIBES.filter(tribe => tribe.tribe && tribeOn(rules.value, tribe.tribe)).map(tribe => tribe.tribe).concat(Object.keys(SHARED_TRIBES).filter(tribe => tribeOn(rules.value, tribe))))
const chosenGames = computed(() => games.value === "custom" && choices.value.length && wholeGames(rules.value) && !offTribes(rules.value).length ? gamesOf(rules.value) : games.value)
const previewGame = computed(() => isMenu.value && choosing.value && !challenge.value ? gamesOf(rules.value) : null)
refreshScores()
const gameRules = ref(MODE_RULES.normal)
const gameTime = ref(0)
const gameMode = computed(() => modeOf(gameRules.value))
const isPartyHost = computed(() => Boolean(party.state && party.state.host === party.state.you))
const partyWaiting = computed(() => {
  if (!partyLocked.value) {
    return ""
  }
  const left = party.state?.phase === "round" ? party.state.players.filter(player => !player.left && !player.guessed) : []
  return left.length === 1 ? `Waiting for ${left[0].name}` : left.length ? `Waiting for ${left.length} players` : "Waiting"
})
const partyHere = computed(() => {
  if (!party.state) {
    return false
  }
  if (partyPage.value || (partySetup.value && isMenu.value && (choosing.value || setup.value))) {
    return true
  }
  return !isMenu.value && partyGame.value === party.code && partySeed.value === party.state.game?.seed
})
const spectating = computed(() => Boolean(partyGame.value && isRound.value && partyLocked.value && party.state?.phase === "round"))
const duelPlayers = computed(() => {
  const state = duelView.value
  if (!duelGame.value || !state) {
    return null
  }
  const players = party.state?.players || game?.partyPlayers || []
  const you = party.state?.you || (game?.shared ? null : game?.partyYou)
  return state.players.map(id => {
    const player = players.find(entry => entry.id === id)
    return { id, you: id === you, name: player?.name || state.names[id], colour: PARTY_COLOURS[player?.colour ?? state.colours[id]], health: state.health[id] }
  }).sort((a, b) => b.you - a.you)
})
const duelStake = computed(() => duelGame.value && status.index ? duelRound(status.index) : null)
const duelRush = computed(() => {
  const state = party.state
  if (!duelGame.value || state?.phase !== "round" || !state.game?.cutoff || state.game.index !== status.index - 1) {
    return null
  }
  const first = state.players.find(player => player.id !== state.you && player.guessed && state.game.duel?.players.includes(player.id))
  return { name: first?.name || null }
})
const boardState = computed(() => partyGame.value && party.state ? party.state : summary.value?.board || null)
const partyLastRound = computed(() => Boolean(party.state?.game && (party.state.game.duel ? party.state.game.duel.winner : party.state.game.index + 1 >= party.state.game.count)))

let game = null
let world = null
let tribeMaps = null
let viewRanges = {}
let guessMarker = null
let scoreReveal = null
let resultMarkers = []
let summaryParts = []
let statsFor = null
let presentedRound = -1
let presentedAtlas = null
let viewToken = 0
let spotToken = 0
let shownSpot = null
let thumbList = null
const spotFiles = new Map()
const spotDetails = new Set()
let thumbsWanted = null
let thumbsReady = null
let paused = null
let introRunning = false
let beginRound = null
let partyGo = null
let settingsTurn = 0
let partyStarting = null
let skipCountdown = null
let swallowClick = false
let clock = null
let atlasMarkers = []
let clockTimer = 0
let atlasFramed = false
let atlasReveal = null
let cloudsHidden = false
let atlasLeaving = null
const atlasMap = ref(false)
const mapTab = ref(defaultMapTab())
const listTab = ref(mapTab.value === "dev" ? "dev" : "photospheres")
const atlasReady = ref(false)
const mapWaiting = ref(false)
const loadingKey = ref(0)

function readJson(key) {
  try {
    return JSON.parse(readStore(key))
  } catch {
    return null
  }
}

function readChallenge(input) {
  const seed = decodeSeed(input)
  return seed ? { seed, score: decodeScore(input, seed.rounds.length * MAX_POINTS), metres: decodeMetres(input, seed.rounds.length * MAX_POINTS) } : null
}

function openChallenge(input) {
  const found = readChallenge(input)
  if (!found) {
    seedError.value = "That seed doesn't look right. Check it was copied in full."
    return
  }
  seedError.value = ""
  enter("challenge", seedLink(found.seed.code, found.score, found.metres))
  show("challenge")
}

function markClick(event) {
  if (!homeShown.value) {
    event.preventDefault()
    goTo("home")
  }
}

function screenUrl(screen) {
  return import.meta.env.BASE_URL + SCREEN_PATHS[screen]
}

function screenFromPath() {
  const path = location.pathname.slice(import.meta.env.BASE_URL.length).replace(/\/$/, "")
  return /^daily\/(?:hard\/)?\d+$/.test(path) ? "daily" : /^party\/[a-z]+$/i.test(path) ? "party" : Object.keys(SCREEN_PATHS).find(screen => SCREEN_PATHS[screen] === path) || "home"
}

function partyFromPath() {
  return cleanCode(/^party\/([a-z]+)$/i.exec(location.pathname.slice(import.meta.env.BASE_URL.length).replace(/\/$/, ""))?.[1])
}

function partyUrl(code) {
  return `${screenUrl("party")}/${code}`
}

function goGames() {
  partySetup.value = false
  setGames("both")
  enter("games")
  show("games")
}

function saveDailyResult(day, result) {
  const kept = Object.entries(Object.assign({}, dailyResults.value, { [day]: result })).sort(([a], [b]) => b.localeCompare(a))
  dailyResults.value = Object.fromEntries(kept)
  writeStore(DAILY_RESULTS, JSON.stringify(dailyResults.value))
}

async function refreshDailyResult(key) {
  const result = dailyResults.value[key]
  if (!result || result.final || !Number.isInteger(result.players)) {
    return null
  }
  const final = keyDay(key) < yesterdayUtc()
  try {
    const { percentile, players, average, spread } = await fetchDaily(key, result.score)
    const fresh = Object.assign({}, dailyResults.value[key], { percentile, players, average, spread, final })
    saveDailyResult(key, fresh)
    return fresh
  } catch (error) {
    console.warn(error)
    return null
  }
}

function gameUrl({ seed, id, daily: day }) {
  return `${screenUrl("game")}?${day ? dailyQuery(day) : `seed=${seed}&id=${id}`}`
}

function dailyOfGameUrl() {
  return screenFromPath() === "game" ? dailyOfParams(new URLSearchParams(location.search)) : null
}

function dailyFromPath() {
  const match = /\/daily\/(hard\/)?(\d+)\/?$/.exec(location.pathname)
  if (!match) {
    return null
  }
  const day = dailyDay(Number(match[2]), Boolean(match[1]))
  if (!day) {
    replaceScreen("daily")
    return null
  }
  return { day, score: decodeScore(location.search, ROUNDS * MAX_POINTS), metres: decodeMetres(location.search, ROUNDS * MAX_POINTS), seed: null }
}

function dailyUrl(day) {
  return import.meta.env.BASE_URL + dailyPath(day)
}

function openDaily(day) {
  enter("daily", dailyUrl(day))
  show("daily")
}

watch(dailyFocus, focus => {
  if (focus) {
    dailyMode.value = isHard(focus.day) ? "hard" : "normal"
  }
  if (!focus || focus.seed || keyDay(focus.day) === todayUtc()) {
    return
  }
  const known = dailyHistory.value[isHard(focus.day) ? "hard" : "normal"]?.find(row => row.day === focus.day)?.seed
  if (known) {
    dailyFocus.value = Object.assign({}, focus, { seed: known })
    return
  }
  fetchDaily(focus.day).then(({ day, seed }) => {
    if (dailyFocus.value !== focus) {
      return
    }
    if (day === focus.day) {
      dailyFocus.value = Object.assign({}, focus, { seed })
    } else {
      replaceScreen("daily")
      dailyFocus.value = null
    }
  }, error => console.warn(error))
})

function loadDailyHistory() {
  for (const mode of ["normal", "hard"]) {
    fetchDailyHistory(mode === "hard").then(days => dailyHistory.value = Object.assign({}, dailyHistory.value, { [mode]: days }), error => console.warn(error))
  }
}

watch(dailyPage, open => {
  if (open) {
    if (!dailyFocus.value) {
      dailyMode.value = savedDailyMode()
    }
    loadDaily()
    loadDaily(true)
    loadDailyHistory()
    Object.keys(dailyResults.value).filter(key => keyDay(key) !== todayUtc()).forEach(refreshDailyResult)
  }
})

function savedDailyMode() {
  return readStore(DAILY_MODE) === `hard ${todayUtc()}` ? "hard" : "normal"
}

function rememberDailyMode(mode) {
  dailyMode.value = mode
  writeStore(DAILY_MODE, `${mode} ${todayUtc()}`)
}

function setDailyMode(mode) {
  rememberDailyMode(mode)
  if (dailyFocus.value && isHard(dailyFocus.value.day) !== (mode === "hard")) {
    replaceScreen("daily")
    dailyFocus.value = null
  }
}

function cardOf(today) {
  return today ? { day: today.day, title: dayLabel(today.day), played: Boolean(dailyResults.value[today.day]), result: dailyResults.value[today.day] || null, average: today.average, next: today.next, progress: dailyProgress.value.includes(today.day), finished: dailyFinished.value.includes(today.day) } : null
}

function goDaily(mode) {
  setDailyMode(mode)
  goTo("daily")
}

async function loadDaily(hard = false) {
  const today = hard ? hardDaily : daily
  if (today.value && Date.now() < today.value.next) {
    return today.value
  }
  try {
    today.value = await fetchDaily(null, null, { hard })
  } catch (error) {
    console.warn(error)
    return null
  }
  refreshDailyResult(today.value.day)
  return today.value
}

async function playDaily(hard = false) {
  const today = await loadDaily(hard)
  if (!today) {
    return
  }
  startDaily(today.day, today.seed, !dailyResults.value[today.day])
}

async function playNextDaily(key) {
  if (keyDay(key) === todayUtc()) {
    playDaily(isHard(key))
    return
  }
  const seed = dailyHistory.value[isHard(key) ? "hard" : "normal"]?.find(row => row.day === key)?.seed ?? (await fetchDaily(key)).seed
  startDaily(key, seed)
}

function startDaily(day, seed, scored = false) {
  rememberDailyMode(isHard(day) ? "hard" : "normal")
  const saved = savedGame({ daily: day })
  if (saved && saved.state !== "summary") {
    enter("game", gameUrl(saved))
    restoreGame(saved)
    return
  }
  playSeed(seed, { daily: day, dailyScored: scored })
}

function submitDaily(day, score, g, t) {
  saveDailyResult(day, { score, g, t, percentile: null, players: null, average: null, spread: null })
  postDaily(day, score).then(({ percentile, players, average, spread }) => {
    const result = { score, g, t, percentile, players, average, spread }
    saveDailyResult(day, result)
    if (summary.value?.daily?.day === day) {
      summary.value.daily = Object.assign({}, summary.value.daily, result, { state: "scored" })
    }
  }, error => console.warn(error))
}

function defaultMapTab() {
  const stored = readStore(MAP_TAB)
  if (stored === "map" || stored === "photospheres" || stored === "dev" && devMode.value) {
    return stored
  }
  return found.value.size ? "photospheres" : "map"
}

function goAtlas() {
  mapTab.value = defaultMapTab()
  enter("atlas")
  show("atlas")
}

function rememberRecent(rounds) {
  const recent = (readJson(RECENT) || []).filter(name => !rounds.some(round => round.name === name))
  writeStore(RECENT, JSON.stringify(rounds.map(round => round.name).concat(recent).slice(0, ROUNDS * RECENT_GAMES)))
}

function spreadWeight(round, picked) {
  const nearest = Math.min(...picked.filter(other => other.game === round.game).map(other => Math.hypot(other.x - round.x, other.y - round.y)))
  return Math.min(Math.max(nearest / SPREAD_METRES, NEAR_WEIGHT), 1)
}

function pickRounds(available, count = ROUNDS) {
  const recent = new Set(readJson(RECENT) || [])
  const tier = round => !found.value.has(round.name) ? 0 : recent.has(round.name) ? 2 : 1
  const left = available.slice()
  const picked = []
  while (picked.length < count && left.length) {
    const best = Math.min(...left.map(tier))
    const pool = left.filter(round => tier(round) === best)
    const weights = pool.map(round => spreadWeight(round, picked))
    let roll = Math.random() * weights.reduce((sum, weight) => sum + weight, 0)
    const choice = pool.find((round, n) => (roll -= weights[n]) < 0) ?? pool[pool.length - 1]
    picked.push(choice)
    left.splice(left.indexOf(choice), 1)
  }
  return shuffle(picked)
}

function cycleRounds(rounds, length, code) {
  let cycled = rounds
  for (let cycle = 1; cycled.length < length; cycle++) {
    const random = seededRandom(parseInt(code.slice(-6), 36) + cycle)
    const order = rounds.slice()
    for (let n = order.length - 1; n > 0; n--) {
      const k = Math.floor(random() * (n + 1))
      const swap = order[n]
      order[n] = order[k]
      order[k] = swap
    }
    cycled = cycled.concat(order.map(round => Object.assign({}, round)))
  }
  return cycled
}

function growRounds() {
  if (!game.duel || game.rounds.length >= game.index + 2) {
    return
  }
  const base = game.rounds.slice(0, decodeSeed(game.seed).rounds.length).map(({ name, game: which, x, y, z, view }) => ({ name, game: which, x, y, z, view }))
  game.rounds = game.rounds.concat(cycleRounds(base, game.index + 2, game.seed).slice(game.rounds.length))
}

function duelNote(number) {
  const { heal, multiplier } = duelRound(number)
  return heal ? "Healing round. The better guess wins back the difference in health." : multiplier > 1 ? `Damage ×${multiplier} this round. The lower score loses the difference.` : `The lower score loses the difference in health. A perfect ${MAX_POINTS.toLocaleString()} heals ${DUEL_PERFECT_HEAL}.`
}

function setDuelState(state) {
  game.duelState = state ? structuredClone(toRaw(state)) : null
  duelView.value = game.duelState
  if (result.value) {
    result.value.lastRound = Boolean(game.duelState?.winner)
  }
}

function addFound(name) {
  if (found.value.has(name)) {
    return
  }
  found.value = new Set(found.value).add(name)
  writeStore(FOUND, JSON.stringify(Array.from(found.value)))
}

function setMapTab(tab) {
  mapTab.value = tab
  if (tab !== "dev") {
    setDevParam(null)
  }
  if (found.value.size) {
    writeStore(MAP_TAB, tab)
  }
}

function applyMapTab() {
  const map = atlasMap.value && mapTab.value === "map"
  bigmap.value?.setFeatures({ modes: map || !atlasMap.value, readouts: map, compass: map, icons: map, instant: !atlasMap.value })
  bigmap.value?.setIconZoom(map)
}

function clearAtlas() {
  const leaving = atlasMarkers
  atlasMarkers = []
  leaving.forEach(({ element }) => element.classList.add("leaving"))
  setTimeout(() => leaving.forEach(({ marker }) => marker.remove()), PIN_FADE_MS)
  bigmap.value?.setReveal(null)
  atlasPicked.value = null
  atlasHovered.value = null
  cloudsHidden = false
  bigmap.value?.setHeat(null)
}

function setDevParam(name) {
  const url = new URL(location.href)
  if (name) {
    url.searchParams.set("dev", name)
  } else {
    url.searchParams.delete("dev")
  }
  if (url.href !== location.href) {
    history.replaceState(history.state, "", url)
  }
}

function sidebarRoom() {
  if (mapTab.value === "map") {
    return {}
  }
  const [least, share, most] = SIDEBAR.edge
  return innerWidth > 760 ? { right: SIDEBAR.width + Math.min(Math.max(least, innerHeight * share), most) + SIDEBAR.gap } : { top: SIDEBAR_PHONE.top + innerHeight * SIDEBAR_PHONE.height + SIDEBAR_PHONE.gap }
}

function unpickAtlas() {
  const round = pool.value.find(entry => entry.name === atlasPicked.value)
  atlasPicked.value = null
  if (mapTab.value === "dev") {
    setDevParam(null)
  }
  atlasMarkers.forEach(({ element }) => element.classList.remove("selected", "dimmed"))
  bigmap.value.setHeat(null)
  showClouds(round && bigmap.value.place(round.game, round.x, round.y))
}

function showClouds(from = null) {
  if (cloudsHidden && atlasReveal) {
    bigmap.value.setReveal(...atlasReveal, false, from)
  }
  cloudsHidden = false
}

function hideClouds(from = null) {
  if (!cloudsHidden && atlasReveal) {
    bigmap.value.setReveal(null, null, null, false, from)
  }
  cloudsHidden = true
}

function pickAtlas(round, focus = false) {
  if (atlasPicked.value === round.name) {
    unpickAtlas()
    return
  }
  if (mapTab.value === "dev") {
    setDevParam(round.name)
  }
  atlasPicked.value = round.name
  showStats(round.name)
  atlasMarkers.forEach(({ element }) => {
    element.classList.toggle("selected", element.dataset.name === round.name)
    element.classList.toggle("dimmed", element.dataset.name !== round.name)
  })
  const place = bigmap.value.place(round.game, round.x, round.y)
  if (focus) {
    const reach = FOCUS_METRES / 256
    bigmap.value.fit([{ x: place.x - reach, y: place.y - reach }, { x: place.x + reach, y: place.y + reach }], Object.assign({ inset: FOCUS_BAR_HEIGHT }, sidebarRoom()))
  }
  bigmap.value.setHeat(null)
  hideClouds(place)
  if (!atlasScores.value?.[round.name]) {
    return
  }
  loadGuesses(round.name).then(guesses => {
    if (atlasPicked.value === round.name) {
      bigmap.value.setHeat(guesses.map(([game, x, y]) => bigmap.value.place(game, x, y)), pool.value.map(round => bigmap.value.place(round.game, round.x, round.y)))
    }
  }, error => console.warn(error))
}

function pickAtlasRow(name) {
  const round = pool.value.find(entry => entry.name === name)
  if (round) {
    pickAtlas(round, true)
  }
}

function setAtlasSort(sort) {
  atlasSort.value = sort
  writeStore(MAP_SORT, sort)
}

async function drawAtlas() {
  loadMaps()
  await whenMounted(bigmap)
  await Promise.all([bigmap.value.load(), poolLoading])
  if (!atlas.value) {
    return
  }
  const tab = mapTab.value
  const photospheres = tab !== "map"
  const scores = photospheres ? await loadScores() : null
  if (!atlas.value || mapTab.value !== tab) {
    return
  }
  clearAtlas()
  atlasScores.value = scores
  bigmap.value.setLocations(null)
  applyMapTab()
  const dev = tab === "dev"
  const points = (photospheres ? atlasRounds.value : []).map(round => {
    const place = bigmap.value.place(round.game, round.x, round.y)
    const stats = scores[round.name]
    const element = devMarker(scoreColour(stats))
    element.classList.add("atlas")
    element.title = `${LOCATIONS.find(location => location.id === round.location)?.name || ""}\n${statsLabel(stats)}`
    element.dataset.name = round.name
    const dot = element.querySelector(".dot")
    dot.addEventListener("click", () => pickAtlas(round))
    dot.addEventListener("mouseenter", () => atlasHovered.value = round.name)
    dot.addEventListener("mouseleave", () => atlasHovered.value = null)
    atlasMarkers.push({ element, marker: bigmap.value.addMarker(element, place.x, place.y) })
    return { x: place.x, y: place.y }
  })
  const remembered = dev && atlasRounds.value.find(round => round.name === new URLSearchParams(location.search).get("dev"))
  if (remembered) {
    pickAtlas(remembered)
  }
  const sites = pool.value.map(round => {
    const place = bigmap.value.place(round.game, round.x, round.y)
    return { x: place.x, y: place.y }
  })
  atlasReveal = photospheres ? [points, ATLAS_RADIUS_METRES / 256, sites] : null
  bigmap.value.setReveal(atlasReveal?.[0] ?? null, ATLAS_RADIUS_METRES / 256, sites, !atlasFramed)
  if (!atlasFramed) {
    atlasFramed = true
    bigmap.value.fit(null, Object.assign({ snap: true }, sidebarRoom()))
    await Promise.race([bigmap.value.whenReady(), wait(MAP_READY_TIMEOUT_MS)])
    atlasReady.value = atlas.value
  }
}

function showStats(name) {
  if (statsFor === name && viewStats.value) {
    return
  }
  statsFor = name
  viewStats.value = null
  loadScores().then(scores => {
    if (statsFor === name && (viewing.value || focusedRound.value !== null || atlasPicked.value === name)) {
      viewStats.value = scores[name] || null
    }
  })
}

function statsLabel(stats) {
  if (!stats) {
    return "No stats yet"
  }
  const plays = `${stats.count} ${stats.count === 1 ? "player" : "players"}`
  const time = stats.seconds ? `, average time ${clockLabel(stats.seconds)}` : ""
  return `Difficulty ${stats.difficulty} / 10, average score ${stats.average.toLocaleString("en")}, average distance ${formatDistance(stats.distance)}${time}, from ${plays}`
}

function clockLabel(seconds) {
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`
}

function atlasInfo(round) {
  const unfound = !found.value.has(round.name)
  return { title: unfound && !devMode.value ? "Unknown" : LOCATIONS.find(location => location.id === round.location)?.name || "This", best: bestGuesses.value[round.name], unfound }
}

async function viewAtlas(round) {
  const token = ++viewToken
  viewedRound.value = null
  showStats(round.name)
  sphere.value.setControls({ pan: true, zoom: true })
  sphere.value.setOutline(false)
  const { title, best, unfound } = atlasInfo(round)
  sphere.value.setSpare(atlasBubbles.value)
  if (atlasBubbles.value) {
    showThumbs(round.game)
  }
  if (presentedAtlas === round.name) {
    viewing.value = { title, best, unfound, loading: false }
    showNearby()
    return
  }
  viewing.value = { title, best, unfound, loading: true }
  try {
    const texture = await sphere.value.load(`/photospheres/${round.name}.avif`)
    if (token !== viewToken) {
      sphere.value.discard(texture)
      return
    }
    sphere.value.present(texture, 0, 0)
    presentedRound = -1
    presentedAtlas = round.name
    viewing.value = { title, best, unfound, loading: false }
    showNearby()
  } catch (error) {
    console.warn(error)
    if (token === viewToken) {
      viewing.value = null
    }
  }
}

function goBack() {
  if (customising.value) {
    goTo("setup")
  } else if (setup.value) {
    goTo(phone.value && games.value === "custom" ? "areas" : "games")
  } else if (pickingAreas.value) {
    goTo("games")
  } else if (choosing.value && partySetup.value) {
    goParty()
  } else {
    goTo(choosing.value ? "modes" : "home")
  }
}

function customLocations(base) {
  return games.value === "custom" ? Object.assign({}, base, Object.fromEntries(LOCATIONS.map(location => [location.id, customRules.value[location.id]]).concat(TRIBES.map(tribe => [tribe.id, !tribeFilter.value || customRules.value[tribe.id] || !availableTribes.value.includes(tribe)])))) : Object.assign(withGames(base, games.value), Object.fromEntries(TRIBES.map(tribe => [tribe.id, true])))
}

function enter(screen, url = screenUrl(screen)) {
  history.pushState({ screen }, "", url)
}

function goTo(screen) {
  enter(screen)
  show(screen)
}

function replaceScreen(screen, url = screenUrl(screen)) {
  history.replaceState({ screen }, "", url)
}

function show(screen) {
  resultsGate.value = null
  if (screen === "results") {
    if (game?.state === "summary" && location.pathname + location.search === resultsUrl(game)) {
      resumeGame()
    } else {
      openResults()
    }
    return
  }
  resultsToken++
  if (screen === "game") {
    const params = gameParams()
    if (game && sameGame(game, params)) {
      resumeGame()
      return
    }
    const saved = savedGame(params)
    if (saved) {
      restoreGame(saved)
      return
    }
    const day = dailyOfGameUrl()
    if (day) {
      replaceScreen("daily", import.meta.env.BASE_URL + dailyPath(day))
      show("daily")
      return
    }
    replaceScreen("challenge", screenUrl("challenge") + location.search)
    show("challenge")
    return
  }
  pauseGame()
  seedError.value = ""
  challenge.value = screen === "challenge" ? readChallenge(location.search) : null
  if (screen === "challenge" && !challenge.value) {
    replaceScreen("home")
  }
  setup.value = screen === "setup" || screen === "customise"
  customising.value = screen === "customise"
  choosing.value = screen === "games" || screen === "areas"
  pickingAreas.value = screen === "areas"
  dailyPage.value = screen === "daily"
  dailyFocus.value = screen === "daily" ? dailyFromPath() : null
  scoresPage.value = screen === "scores"
  privacyPage.value = screen === "privacy"
  partyPage.value = screen === "party"
  modesPage.value = screen === "modes"
  atlas.value = screen === "atlas"
  if (screen === "party") {
    showParty()
  }
}

function showParty() {
  const code = partyFromPath()
  partyPrefill.value = code || ""
  if (code && code !== party.code && savedSeat(code)) {
    joinParty(code)
  } else if (!code && party.code) {
    replaceScreen("party", partyUrl(party.code))
  }
}

function goParty() {
  enter("party", party.code ? partyUrl(party.code) : screenUrl("party"))
  show("party")
}

function namePlayer(name) {
  playerName.value = setPartyName(name)
}

function startParty() {
  party.error = null
  createParty()
}

function enterParty(code) {
  party.error = null
  joinParty(code)
}

function quitParty() {
  leaveParty()
  dropParty()
  replaceScreen("party")
  partyPrefill.value = ""
}

function customiseParty() {
  partySetup.value = true
  goTo("games")
}

function finishSetup() {
  if (partySetup.value) {
    goParty()
  } else {
    newGame()
  }
}

function setPartyTime(value) {
  partyTime.value = value
  writeStore(PARTY_TIME, String(value))
}

function setPartyDuel(on) {
  partyDuel.value = on
  writeStore(PARTY_DUEL, String(on))
}

function resumePartyGame() {
  const state = toRaw(party.state)
  if (!state?.game) {
    return
  }
  if (game?.party === state.code && game.seed === state.game.seed) {
    enter("game", gameUrl(game))
    show("game")
    applyParty(state)
  } else {
    startPartyGame(state)
  }
}

function backToParty() {
  if (isPartyHost.value && party.state?.phase !== "lobby") {
    sendParty({ type: "lobby" })
  }
  goParty()
}

function partyOthers(index) {
  if (!game?.party && !game?.partyYou) {
    return []
  }
  return (game.partyPlayers || []).filter(player => player.id !== game.partyYou).map(player => ({ player, entry: game.partyRounds[index]?.[player.id] || null }))
}

function partyRoom() {
  if (!boardState.value) {
    return {}
  }
  if (narrow.value) {
    const board = partyBoard.value?.$el
    return game?.state === "result" && board ? { inset: PARTY_NARROW_BOTTOM + board.offsetHeight + PARTY_NARROW_GAP } : {}
  }
  if (game?.state === "summary") {
    return game.duel ? {} : { right: PARTY_BOARD_ROOM }
  }
  return { left: PARTY_BOARD_ROOM }
}

function partyColour(id) {
  const player = (game?.partyPlayers || []).find(entry => entry.id === id)
  return player ? PARTY_COLOURS[player.colour] : null
}

function focusPoints(n) {
  const entry = focusedPlayer.value ? game.partyRounds[n]?.[focusedPlayer.value] : game.results[n]
  return [entry?.guess, game.results[n].answer].filter(Boolean)
}

const nextDaily = computed(() => {
  const played = summary.value?.daily?.day
  if (!played || summary.value.shared) {
    return null
  }
  const hard = !isHard(played)
  const key = dailyKey(keyDay(played), hard)
  return keyDay(played) >= firstDay(hard) && !dailyResults.value[key] ? key : null
})
const summaryShown = computed(() => {
  const id = focusedPlayer.value
  if (!summary.value || !id || !game?.partyRounds) {
    return summary.value
  }
  const entries = game.rounds.map((_, n) => game.partyRounds[n]?.[id] || null)
  const total = entries.reduce((sum, entry) => sum + (entry?.score || 0), 0)
  const player = game.partyPlayers.find(entry => entry.id === id)
  const seconds = player ? partySeconds(game, player) : null
  return Object.assign({}, summary.value, { total, results: entries.map(entry => entry ? { distance: distanceLabel(entry), metres: entry.metres, score: entry.score } : { distance: "No guess", score: 0 }), time: seconds === null ? null : clockLabel(seconds), share: null, daily: null })
})

function focusPlayer(id) {
  if (!game?.partyYou || (game.state !== "result" && game.state !== "summary")) {
    return
  }
  const rounds = game.state === "summary" ? game.partyRounds : [game.partyRounds[game.index]]
  if (id !== game.partyYou && !rounds.some(round => round?.[id]?.guess)) {
    return
  }
  focusedPlayer.value = id === game.partyYou || id === focusedPlayer.value ? null : id
  if (game.state === "summary") {
    nextTick(fitSummary)
    return
  }
  finishReveal(true)
  bigmap.value.fit(focusPoints(game.index), Object.assign(resultCard.value?.insets() || {}, partyRoom()))
}

function partyStart(current) {
  const state = toRaw(party.state)
  if (state?.game && state.game.seed === current.seed && state.game.index === current.index && (state.phase === "round" || state.phase === "result")) {
    return Promise.resolve(state.game.startedAt)
  }
  return new Promise(resolve => partyGo = startedAt => {
    partyGo = null
    resolve(startedAt)
  })
}

function partyResults(state, count, rounds = game.rounds, rules = game.rules) {
  return state.game.results.slice(0, count).map((entries, n) => entries[state.you] || scoreGuess(rounds[n], null, rules).entry)
}

async function startPartyGame(state) {
  const seed = decodeSeed(state.game.seed)
  if (!seed) {
    return
  }
  partyStarting = state.game.seed
  partySeed.value = state.game.seed
  await poolLoading
  if (!pool.value.length) {
    await loadPool()
  }
  partyStarting = null
  const fresh = toRaw(party.state)
  const byName = new Map(pool.value.map(round => [round.name, round]))
  if (!fresh?.game || fresh.game.seed !== state.game.seed || fresh.phase === "lobby" || seed.rounds.some(round => !byName.has(round.name))) {
    partySeed.value = game?.party ? game.seed : null
    return
  }
  const index = fresh.game.index
  const duel = Boolean(fresh.game.duel)
  const rounds = cycleRounds(seed.rounds.map(round => Object.assign({}, byName.get(round.name), { view: round.view })), duel ? index + 2 : 0, fresh.game.seed)
  const results = partyResults(fresh, index, rounds, fullRules(seed.rules))
  begin(rounds, seed.rules, seed.time, { party: fresh.code, seed: fresh.game.seed, index, results, duel })
  applyParty(fresh)
}

function rebuildParty(state) {
  closeView()
  stopClock()
  game.results = partyResults(state, state.game.index)
  game.total = game.results.reduce((sum, entry) => sum + entry.score, 0)
  game.partyRounds = state.game.results.slice()
  game.index = state.game.index
  growRounds()
  game.state = "round"
  game.guess = null
  game.pending = null
  game.started = null
  partyLocked.value = false
  saveGame()
  preload(game.index)
  startRound()
}

function finishPartyRound(state) {
  const round = game.rounds[game.index]
  const entries = state.game.results[game.index] || {}
  game.partyRounds = state.game.results.slice()
  setDuelState(state.game.duel)
  const mine = entries[state.you] || game.pending || scoreGuess(round, null, game.rules).entry
  game.pending = null
  partyLocked.value = false
  finishRound(round, Object.assign({}, mine))
}

function applyParty(state) {
  const current = state.game
  if (game?.party === state.code) {
    game.partyPlayers = state.players.slice()
  }
  if (!current || state.phase === "lobby") {
    return
  }
  const mine = game?.party === state.code && game.seed === current.seed
  if (!mine) {
    if (!party.away && state.phase !== "result" && partyStarting !== current.seed) {
      startPartyGame(state)
    }
    return
  }
  if (game.state === "summary") {
    return
  }
  if (game.duel && current.index === game.index) {
    setDuelState(current.duel)
  }
  if (game.index < current.index) {
    if (game.state === "result" && game.index + 1 === current.index) {
      next()
    } else {
      rebuildParty(state)
    }
    return
  }
  if (game.index > current.index || game.state !== "round") {
    return
  }
  const you = state.players.find(player => player.id === state.you)
  if (state.phase === "intro" && game.loaded && !you?.loaded) {
    sendParty({ type: "loaded", round: game.index })
  }
  if (state.phase === "round" || state.phase === "result") {
    partyGo?.(current.startedAt)
  }
  if (state.phase === "round" && game.pending && !you?.guessed) {
    sendParty({ type: "guess", round: game.index, entry: game.pending })
  }
  if (state.phase === "result") {
    finishPartyRound(state)
  }
}

function canSendSettings() {
  return isPartyHost.value && party.state?.phase === "lobby" && !party.state.countdown && choices.value.length
}

function hardenHealRound(rounds, scores) {
  const slot = DUEL_HEAL_ROUND - 1
  if (rounds.length <= slot) {
    return
  }
  const weights = rounds.map(round => (scores[round.name]?.difficulty ?? HEAL_DEFAULT_DIFFICULTY) ** HEAL_BIAS)
  let roll = Math.random() * weights.reduce((sum, weight) => sum + weight, 0)
  const pick = Math.max(weights.findIndex(weight => (roll -= weight) < 0), 0)
  const swap = rounds[slot]
  rounds[slot] = rounds[pick]
  rounds[pick] = swap
}

async function sendPartySettings() {
  if (!canSendSettings()) {
    return
  }
  const turn = ++settingsTurn
  const picked = pickRounds(choices.value, partyDuel.value ? DUEL_ROUNDS : ROUNDS).map(round => Object.assign({}, round, { view: viewCode(pickView(viewRanges[round.name], Math.random)) }))
  if (partyDuel.value) {
    hardenHealRound(picked, await loadScores())
    if (turn !== settingsTurn || !canSendSettings()) {
      return
    }
  }
  const modeName = modeOf(rules.value)
  sendParty({ type: "settings", settings: { seed: encodeSeed({ rules: rules.value, rounds: picked, time: partyTime.value }), time: partyTime.value, count: picked.length, duel: partyDuel.value, mode: modeName, games: chosenGames.value, label: `${GAME_NAMES[chosenGames.value]}, ${MODE_NAMES[modeName]}` } })
}

function dropParty() {
  partyGame.value = null
  partySeed.value = null
  if (!game?.party) {
    return
  }
  game.party = null
  partyGo?.(null)
  if (game.state === "round" && game.pending) {
    const entry = game.pending
    game.pending = null
    partyLocked.value = false
    finishRound(game.rounds[game.index], entry)
  }
}

function onHistory() {
  if (!history.state) {
    history.replaceState({ screen: screenFromPath() }, "", location.href)
  }
  show(history.state.screen)
  if (history.state?.view) {
    showView(history.state.view)
  } else if (viewing.value) {
    closeView()
  }
}

function openView(view) {
  history.pushState({ screen: history.state.screen, view }, "", view.atlas ? `${screenUrl("atlas")}?view=${encodeURIComponent(view.atlas)}${location.hash}` : location.href)
  showView(view)
}

async function showView(view) {
  if (view.atlas) {
    viewing.value ??= { title: "", loading: true }
    await poolLoading
    const round = pool.value.find(entry => entry.name === view.atlas)
    if (round && atlas.value) {
      viewAtlas(round)
    } else if (viewing.value?.loading) {
      viewing.value = null
    }
  } else if (game && view.round < game.rounds.length) {
    viewRound(view.round)
  }
}

function leaveView() {
  if (history.state?.view) {
    history.back()
  } else {
    closeView()
  }
}

function playChallenge() {
  playSeed(challenge.value.seed.code)
}

function scoreKey(name, modeName = mode.value, which = gamesOf(rules.value), time = timeLimit.value) {
  return `${name}${{ easy: "Easy", hard: "Hard" }[modeName] || ""}${GAME_SUFFIXES[which]}${time ? `Timed${time}` : ""}`
}

function refreshScores() {
  const scored = modeOf(rules.value) !== "custom"
  best.value = scored ? storedScore(scoreKey("bestScore")) : null
  last.value = scored ? storedScore(scoreKey("lastScore")) : null
  average.value = scored ? averageScore() : null
  overall.value = overallScores()
  breakdown.value = scoreBreakdown()
}

function replay({ mode: modeName, games: which, time }) {
  setGames(which)
  setMode(modeName)
  setTimeLimit(time)
  newGame()
}

function viewBest(key) {
  const saved = readJson(key)
  enter("game", gameUrl(saved))
  restoreGame(saved)
}

function scoreBreakdown() {
  const order = Object.keys(GAME_SUFFIXES)
  return ["easy", "normal", "hard"].map(modeName => ({
    mode: modeName,
    name: MODE_NAMES[modeName],
    rows: COMBINATIONS.filter(([entryMode]) => entryMode === modeName).map(([, games, time]) => {
      const key = name => scoreKey(name, modeName, games, time)
      const played = storedScore(key("gamesPlayed")) || 0
      return { key: key(""), games, time, played, bestGame: readStore(key("bestGame")) ? key("bestGame") : null, best: storedScore(key("bestScore")), last: storedScore(key("lastScore")), average: played ? Math.round(storedScore(key("scoreSum")) / played) : null }
    }).filter(row => row.played).sort((a, b) => order.indexOf(a.games) - order.indexOf(b.games) || a.time - b.time)
  })).filter(group => group.rows.length)
}

function overallScores() {
  const total = name => COMBINATIONS.reduce((sum, [modeName, which, time]) => sum + (storedScore(scoreKey(name, modeName, which, time)) || 0), 0)
  const bests = COMBINATIONS.map(([modeName, which, time]) => storedScore(scoreKey("bestScore", modeName, which, time))).filter(value => value !== null)
  const played = total("gamesPlayed")
  const lasts = COMBINATIONS.map(([modeName, which, time]) => storedScore(scoreKey("lastScore", modeName, which, time))).filter(value => value !== null)
  return { best: bests.length ? Math.max(...bests) : null, last: storedScore("lastScoreOverall") ?? lasts[0] ?? null, average: played ? Math.round(total("scoreSum") / played) : null }
}

function setMode(value) {
  mode.value = value
  writeStore("mode", value)
  refreshScores()
}

function resetRules() {
  customRules.value = Object.assign({}, customRules.value, Object.fromEntries(RULES.map(rule => [rule.id, true])))
  writeStore("customRules", JSON.stringify(customRules.value))
  refreshScores()
}

function setRule(id, value) {
  customRules.value = Object.assign({}, customRules.value, { [id]: value })
  writeStore("customRules", JSON.stringify(customRules.value))
  refreshScores()
}

function setTimeLimit(value) {
  timeLimit.value = value
  writeStore("timeLimit", String(value))
  refreshScores()
}

function setTribeFilter(value) {
  tribeFilter.value = value
  writeStore("tribeFilter", String(value))
  refreshScores()
}

function setGames(value) {
  games.value = value
  refreshScores()
}

function averageScore() {
  const games = storedScore(scoreKey("gamesPlayed"))
  return games ? Math.round(storedScore(scoreKey("scoreSum")) / games) : null
}

function storedScore(key) {
  const value = readStore(key)
  return value === null || value === "" ? null : Number(value)
}

function setHeading(value, view) {
  heading.value = value
  if (view && !watching.value) {
    lastCamera = view
  }
}

let lastCamera = null
let lastShared = ""
let ownSwap = null
let watchedPin = null

function shareView() {
  if (!game?.party || game.state !== "round" || partyLocked.value || watching.value || !lastCamera) {
    return
  }
  const view = { yaw: lastCamera.yaw, pitch: lastCamera.pitch, fov: lastCamera.fov, spot: spot.value, map: minimap.value?.getView() || null, open: panelOpen.value, swap: swapped.value, guess: game.guess ? { x: game.guess.x, y: game.guess.y } : null }
  const text = JSON.stringify([game.index, view])
  if (text !== lastShared) {
    lastShared = text
    sendParty({ type: "view", round: game.index, view })
  }
}

function watchPlayer(id) {
  const view = id && partyView(id)
  if (id && !watching.value) {
    ownSwap = swapped.value
  }
  watching.value = id
  watchedPin?.remove()
  watchedPin = null
  if (id && view?.round === game?.index) {
    showWatched(view)
    return
  }
  watched.value = null
  sphere.value?.follow(id ? true : null)
  if (!id) {
    showSpot(spot.value, () => !watching.value)
    minimap.value?.follow(null)
    guessMarker?.element.classList.remove("watching")
    if (ownSwap !== null && swapped.value !== ownSwap) {
      toggleSwap()
    }
    ownSwap = null
  }
}

function showWatched(view) {
  watched.value = view
  sphere.value?.follow(view)
  showSpot(view.spot || null, () => watching.value && watched.value === view)
  if (view.map) {
    minimap.value?.follow(view.map)
  }
  guessMarker?.element.classList.add("watching")
  if (view.guess && watchedPin) {
    watchedPin.move(view.guess.x, view.guess.y)
  } else if (view.guess) {
    const player = party.state?.players.find(entry => entry.id === watching.value)
    watchedPin = minimap.value.addMarker(partyPin(PARTY_COLOURS[player?.colour ?? 0], player?.name || ""), view.guess.x, view.guess.y)
  } else {
    watchedPin?.remove()
    watchedPin = null
  }
  if (view.swap !== swapped.value && !swapFading.value) {
    toggleSwap()
  }
}

function pickSpots(origin, candidates, count, seen = null) {
  const picked = []
  const bearing = entry => Math.atan2(entry.y - origin.y, entry.x - origin.x)
  function cost(entry) {
    const gaps = picked.map(member => Math.abs(Math.atan2(Math.sin(bearing(entry) - bearing(member)), Math.cos(bearing(entry) - bearing(member)))))
    const spread = gaps.length ? Math.min(Math.min(...gaps) / (Math.PI / 2), 1) : 1
    return Math.hypot(entry.x - origin.x, entry.y - origin.y) - MOVE_SPREAD_METRES * spread
  }
  let left = candidates.filter(entry => entry.game === origin.game && entry.name !== origin.name)
  while (picked.length < count) {
    left = left.filter(entry => [origin].concat(picked).every(member => Math.hypot(entry.x - member.x, entry.y - member.y) >= MOVE_MIN_METRES))
    const visible = seen && picked.filter(seen).length < MOVE_IN_VIEW ? left.filter(seen) : []
    const from = visible.length ? visible : left
    if (!from.length) {
      break
    }
    picked.push(from.reduce((a, b) => cost(b) < cost(a) ? b : a))
  }
  return picked
}

function spotGroup(current, round) {
  if (!round.spots && pool.value.length) {
    const taken = new Set(current.rounds.map(entry => entry.name))
    const view = current.rules.pan ? null : codeView(round.view)
    const seen = view && (entry => inLockedFrame([entry.x - round.x, entry.y - round.y, entry.z - round.z], view.yaw, view.pitch, MOVE_FRAME_SHARE))
    round.spots = [round.name].concat(pickSpots(round, pool.value.filter(entry => !taken.has(entry.name)), MOVE_CHOICES, seen).map(entry => entry.name))
  }
  return round.spots ?? []
}

function spotRound() {
  if (!game?.rules.moving || atlas.value) {
    return null
  }
  return game.state === "round" ? game.index : viewedRound.value
}

function atlasSpot() {
  return atlas.value && atlasBubbles.value && viewing.value && viewedRound.value === null ? pool.value.find(entry => entry.name === presentedAtlas) ?? null : null
}

function nearbySpots(at, group) {
  const here = pool.value.find(entry => entry.name === at)
  if (!here) {
    return []
  }
  const names = thumbsReady === here.game ? thumbList.games[here.game] : []
  return group.filter(name => name !== at).map(name => {
    const entry = pool.value.find(candidate => candidate.name === name)
    const offset = [entry.x - here.x, entry.y - here.y, entry.z - here.z]
    const length = Math.hypot(...offset)
    return { name, dir: offset.map(value => value / length), distance: Math.hypot(offset[0], offset[1]), thumb: names.indexOf(name) }
  })
}

async function showThumbs(which) {
  if (thumbsWanted === which) {
    return
  }
  thumbsWanted = which
  try {
    thumbList ??= await fetch("/photospheres/thumbs/thumbs.json", { cache: "no-store" }).then(response => response.ok ? response.json() : Promise.reject(new Error(`thumbs.json: ${response.status}`)))
    const bitmap = await sphere.value.decode(`/photospheres/thumbs/${which}.avif?v=${thumbList.games[which].length}-${thumbList.cell[0]}`)
    if (thumbsWanted !== which) {
      bitmap.close()
      return
    }
    sphere.value.setThumbs(bitmap, { cell: thumbList.cell, columns: thumbList.columns })
    thumbsReady = which
    showNearby()
  } catch (error) {
    thumbsWanted = null
    console.warn(error)
  }
}

function showNearby() {
  const index = spotRound()
  const round = index === null ? null : game.rounds[index]
  const here = round ? null : atlasSpot()
  const group = round ? spotGroup(game, round) : here ? [here.name].concat(pickSpots(here, devMode.value ? pool.value : foundRounds.value, ATLAS_CHOICES).map(entry => entry.name)) : []
  nearby.value = round ? nearbySpots(spot.value || round.name, group) : here ? nearbySpots(here.name, group) : []
  const wanted = new Set(nearby.value.map(entry => entry.name))
  Array.from(spotFiles.keys()).filter(name => !wanted.has(name)).forEach(name => spotFiles.delete(name))
  nearby.value.forEach(entry => spotFile(entry.name))
  showDetails(group)
}

function showDetails(names) {
  sphere.value.keepDetails(names)
  Array.from(spotDetails).filter(name => !names.includes(name)).forEach(name => spotDetails.delete(name))
  names.filter(name => !spotDetails.has(name)).forEach(name => {
    spotDetails.add(name)
    fetch(`/photospheres/mid/${name}.avif`).then(response => response.ok ? response.blob() : Promise.reject(new Error(`mid/${name}.avif: ${response.status}`))).then(blob => {
      if (spotDetails.has(name)) {
        return sphere.value.setDetail(name, blob)
      }
    }).catch(error => {
      spotDetails.delete(name)
      console.warn(error)
    })
  })
}

function spotFile(name) {
  if (!spotFiles.has(name)) {
    const file = fetch(`/photospheres/${name}.avif`, { priority: "low" }).then(response => response.ok ? response.blob() : Promise.reject(new Error(`${name}.avif: ${response.status}`)))
    file.catch(() => spotFiles.delete(name))
    spotFiles.set(name, file)
  }
  return spotFiles.get(name)
}

async function showSpot(name, valid, warped = false, index = game?.index) {
  const current = game
  const step = current?.index
  const file = name || current?.rounds[index].name
  if (!current || file === spotLoading.value || !spotLoading.value && name === shownSpot) {
    if (warped) {
      sphere.value.cancelWarp()
    }
    return false
  }
  const token = ++spotToken
  spotLoading.value = file
  try {
    const texture = await sphere.value.load(`/photospheres/${file}.avif`, warped ? await spotFile(file) : null)
    if (token !== spotToken || game !== current || current.index !== step || !valid()) {
      sphere.value.discard(texture)
      if (warped && token === spotToken) {
        sphere.value.cancelWarp()
      }
      return false
    }
    if (warped) {
      if (!await sphere.value.finishWarp(texture)) {
        return false
      }
    } else {
      sphere.value.swap(texture)
    }
    shownSpot = name
    presentedRound = name ? -1 : index
    presentedAtlas = null
    return true
  } catch (error) {
    console.warn(error)
    if (warped) {
      sphere.value.cancelWarp()
    }
    return false
  } finally {
    if (token === spotToken) {
      spotLoading.value = null
    }
  }
}

async function moveAtlas(name) {
  const round = pool.value.find(entry => entry.name === name)
  if (!round || spotLoading.value) {
    return false
  }
  const token = viewToken
  const warped = sphere.value.beginWarp(name)
  spotLoading.value = name
  try {
    const texture = await sphere.value.load(`/photospheres/${name}.avif`, warped ? await spotFile(name) : null)
    if (token !== viewToken || !atlasSpot()) {
      sphere.value.discard(texture)
      if (warped) {
        sphere.value.cancelWarp()
      }
      return false
    }
    if (warped) {
      if (!await sphere.value.finishWarp(texture)) {
        return false
      }
    } else {
      sphere.value.swap(texture)
    }
    presentedAtlas = name
    pickAtlas(round, true)
    viewing.value = Object.assign(atlasInfo(round), { loading: false })
    const url = new URL(location.href)
    url.searchParams.set("view", name)
    history.replaceState(Object.assign({}, history.state, { view: { atlas: name } }), "", url)
    showThumbs(round.game)
    showNearby()
    return true
  } catch (error) {
    console.warn(error)
    if (warped) {
      sphere.value.cancelWarp()
    }
    return false
  } finally {
    spotLoading.value = null
  }
}

function toggleAtlasBubbles() {
  atlasBubbles.value = !atlasBubbles.value
  writeStore(ATLAS_BUBBLES, String(atlasBubbles.value))
  sphere.value.setSpare(atlasBubbles.value)
  const here = pool.value.find(entry => entry.name === presentedAtlas)
  if (atlasBubbles.value && here) {
    showThumbs(here.game)
  }
  showNearby()
}

async function moveTo(name, centred = false) {
  if (atlasSpot()) {
    return moveAtlas(name)
  }
  const current = game
  const index = spotRound()
  if (index === null || spotLoading.value) {
    return false
  }
  const target = name === current.rounds[index].name ? null : name
  const token = viewToken
  const valid = current.state === "round" ? () => current.state === "round" && !partyLocked.value && !watching.value : () => viewToken === token && viewedRound.value === index
  const moved = await showSpot(target, valid, sphere.value.beginWarp(name, centred), index)
  if (moved && game === current && spotRound() === index) {
    spot.value = target
    showNearby()
  }
  return moved
}

function backToStart() {
  return moveTo(game.rounds[spotRound()].name, true)
}

function resetSpot() {
  spotToken++
  spotLoading.value = null
  spot.value = null
  shownSpot = null
  nearby.value = []
}

function clearMarkers() {
  stopReveal()
  guessMarker?.remove()
  guessMarker = null
  resultMarkers.forEach(marker => marker.remove())
  resultMarkers = []
  bigmap.value?.setLines([])
  bigmap.value?.setWedge(null)
  bigmap.value?.setHeat(null)
}

async function loadPool() {
  try {
    const [response, worldData, views, tribes] = await Promise.all([
      fetch("/photospheres/photospheres.json", { cache: "no-store" }),
      world ?? fetch("/map/world.json").then(response => response.json()),
      fetch("/photospheres/views.json", { cache: "no-store" }).then(response => response.json()),
      tribeMaps ?? loadTribes().catch(error => {
        console.warn(error)
        return {}
      })
    ])
    if (response.ok) {
      world ??= worldData
      viewRanges = views
      tribeMaps ??= tribes
      tribeAreas.value = Object.fromEntries(Object.entries(tribeMaps).map(([key, map]) => [key, map.info.areas || {}]))
      tribeFrames.value = Object.fromEntries(Object.entries(tribeMaps).map(([key, map]) => [key, map.info.frame]))
      const entries = Object.entries(await response.json()).flatMap(([game, spheres]) => Object.entries(spheres).map(([name, text]) => ({ name, game, text })))
      pool.value = await Promise.all(entries.map(async ({ name, game, text }) => {
        const [x, y, z] = await decodePosition(name, text)
        return { name, game, x, y, z, location: pointLocation(world, game, x, y), tribe: tribeAt(tribeMaps, world, game, x, y) }
      }))
    }
  } catch (error) {
    console.warn(error)
  }
}

function preload(index, decode = true) {
  const round = game?.rounds[index]
  if (!round) {
    return
  }
  const url = `/photospheres/${round.name}.avif`
  if (!round.blob) {
    round.progress = 0
    round.blob = fetchImage(url, progress => round.progress = progress)
    round.blob.catch(error => console.warn(error))
  }
  if (decode && !round.image) {
    const image = round.blob.then(blob => sphere.value.load(url, blob))
    round.image = image
    image.then(texture => {
      if (round.image === image) {
        round.texture = texture
      } else {
        sphere.value.discard(texture)
      }
    }, error => console.warn(error))
  }
}

function prepare(round, current) {
  if (round.prepared || !round.texture) {
    return
  }
  round.prepared = { texture: round.texture, view: codeView(round.view) }
  round.texture = null
}

function drop(round) {
  if (round.texture) {
    sphere.value.discard(round.texture)
    round.texture = null
  }
  round.image = null
  if (round.prepared) {
    sphere.value.discard(round.prepared.texture)
    round.prepared = null
  }
}

async function countDown(current, round) {
  let skipped = false
  const skip = current.party ? new Promise(() => {}) : new Promise(resolve => skipCountdown = () => {
    skipped = true
    resolve()
  })
  for (let n = COUNTDOWN; n > 0 && !skipped; n--) {
    if (game !== current) {
      skipCountdown = null
      return
    }
    const tick = performance.now()
    status.countdown = n
    await Promise.race([wait(QUIET_MS), skip])
    if (game !== current) {
      skipCountdown = null
      return
    }
    prepare(round, current)
    if (!skipped) {
      await Promise.race([wait(Math.max(1000 - (performance.now() - tick), 0)), skip])
    }
  }
  skipCountdown = null
  if (game === current) {
    status.countdown = 0
  }
}

function roundLoaded() {
  const round = game?.rounds[game.index]
  return Boolean(round && (round.prepared || round.texture))
}

function skipAnimations() {
  let skipped = false
  if (game?.state === "result" && scoreReveal) {
    finishReveal(true)
    skipped = true
  }
  if (phase.value === "summary" && summary.value && !summary.value.settled && finalResults.value?.skip()) {
    skipped = true
  }
  if (skipCountdown && roundLoaded()) {
    skipCountdown()
    skipped = true
  }
  return skipped
}

function skipPress(event) {
  swallowClick = skipAnimations() && event.button === 0
}

function skipClick(event) {
  if (swallowClick) {
    swallowClick = false
    event.preventDefault()
    event.stopPropagation()
  }
}

function showLocations(current) {
  const shown = LOCATIONS.filter(location => current.rules[location.id]).map(location => location.id)
  minimap.value.setLocations(shown)
  bigmap.value.setLocations(shown)
}

function whenMounted(...refs) {
  if (refs.every(item => item.value)) {
    return Promise.resolve()
  }
  return new Promise(resolve => {
    const stop = watch(refs, values => {
      if (values.every(Boolean)) {
        stop()
        resolve()
      }
    })
  })
}

function loadMaps() {
  mapsLoading ??= (async () => {
    await whenMounted(minimap, bigmap)
    const order = atlas.value ? [bigmap.value, minimap.value] : [minimap.value, bigmap.value]
    await order[0].load()
    await order[1].load()
    minimap.value.setBottomInset(swapView.value ? 0 : MINIMAP_TUCK)
    applyMapTab()
    mapsReady.value = true
  })()
  return mapsLoading
}

function startHeld() {
  beginRound?.()
}

async function startRound(countdown = true, resumed = false) {
  startHeld()
  const current = game
  const round = current.rounds[current.index]
  swapped.value = false
  swapFading.value = false
  prepare(round, current)
  clearMarkers()
  resetSpot()
  if (current.rules.moving) {
    showThumbs(round.game)
  }
  sphere.value.setSpare(current.rules.moving)
  current.guess = null
  current.loaded = false
  hasGuess.value = false
  if (!resumed) {
    current.started = null
  }
  timeLeft.value = current.time ? Math.max(Math.ceil(current.time - (current.started ? Date.now() - current.started : 0) / 1000), 0) : null
  status.index = current.index + 1
  loadCard(cauldronFor(status.index)).catch(error => console.warn(error))
  status.count = current.duel ? null : current.rounds.length
  status.total = current.total
  status.progress = 0
  status.label = "Loading photosphere"
  status.countdown = COUNTDOWN
  status.waiting = false
  const tips = TIPS.concat(current.rules.compass ? [COMPASS_TIP] : [], current.rules.pan ? [PAN_TIP] : [LOCKED_TIP], current.rules.zoom ? [ZOOM_TIP] : [])
  status.tip = current.duel ? duelNote(current.index + 1) : tips[Math.floor(Math.random() * tips.length)]
  phase.value = "round"
  intro.value = countdown
  introRunning = countdown
  resuming.value = !countdown
  loadMaps().then(() => {
    minimap.value.setFeatures({ modes: current.rules.map3d, readouts: current.rules.readouts, compass: current.rules.compass, icons: current.rules.icons })
    showLocations(current)
    minimap.value.setMode(false, true)
    bigmap.value.setMode(false, true)
    minimap.value.fit(null, { snap: true, game: current.games === "both" ? null : current.games, side: MINIMAP_PAD, margin: MINIMAP_MARGIN })
  })
  backdrop.value.cycle(false)
  backdrop.value.next(true).then(() => backdrop.value.prepare())
  preload(current.index)
  const ticker = setInterval(() => {
    status.progress = round.progress || 0
    status.label = status.progress < 1 ? `Loading photosphere ${Math.round(status.progress * 100)}%` : "Ready"
  }, 60)
  if (countdown) {
    await countDown(current, round)
  }
  if (!mapsReady.value && game === current) {
    status.waiting = true
    await loadMaps()
  }
  if (!round.prepared && !round.texture && game === current) {
    status.waiting = true
    try {
      await round.image
    } catch (error) {
      clearInterval(ticker)
      status.label = `Could not load ${round.name}: ${error.message}`
      resuming.value = false
      intro.value = true
      return
    }
  }
  clearInterval(ticker)
  if (countdown && game === current && current.state === "round" && !document.hasFocus() && (!current.party || isPartyHost.value)) {
    status.held = true
    await new Promise(resolve => beginRound = resolve)
    beginRound = null
    status.held = false
  }
  if (current.party && !current.started && game === current) {
    status.waiting = true
    status.label = "Waiting for the other players"
    current.loaded = true
    sendParty({ type: "loaded", round: current.index })
    const startedAt = await partyStart(current)
    current.started = Number.isFinite(startedAt) ? localTime(startedAt) : Date.now()
  }
  if (game !== current || current.state !== "round") {
    if (game === current) {
      intro.value = false
      introRunning = false
    }
    resuming.value = false
    drop(round)
    return
  }
  prepare(round, current)
  status.progress = 1
  status.label = "Ready"
  const revealed = sphere.value.present(round.prepared.texture, round.prepared.view.yaw, round.prepared.view.pitch)
  presentedRound = current.index
  presentedAtlas = null
  resetSpot()
  showNearby()
  sphere.value.setControls({ pan: current.rules.pan, zoom: current.rules.zoom })
  sphere.value.setOutline(false)
  sphere.value.setBars(bars.value)
  round.prepared = null
  round.image = null
  round.blob = null
  introRunning = false
  intro.value = false
  resuming.value = false
  startClock()
  const next = current.index + 1
  await revealed
  if (game === current) {
    preload(next, false)
  }
}

function removeGuess() {
  if (!game || game.state !== "round" || game.pending) {
    return
  }
  guessMarker?.remove()
  guessMarker = null
  game.guess = null
  hasGuess.value = false
  saveGame()
}

function gameSnapshot() {
  return {
    id: game.id,
    seed: game.seed,
    rules: game.rules,
    games: game.games,
    index: game.index,
    total: game.total,
    state: game.state,
    results: game.results,
    guess: game.guess && { x: game.guess.x, y: game.guess.y },
    time: game.time,
    started: game.started,
    seconds: game.seconds,
    daily: game.daily,
    dailyScored: game.dailyScored,
    shared: game.shared,
    party: game.party || null,
    partyYou: game.partyYou || null,
    partyRounds: game.partyRounds || [],
    partyPlayers: game.partyPlayers || [],
    duel: Boolean(game.duel),
    duelState: game.duelState || null,
    pending: game.pending || null,
    rounds: game.rounds.map(({ name, game: which, x, y, z, view }) => ({ name, game: which, x, y, z, view }))
  }
}

function saveGame() {
  const snapshot = gameSnapshot()
  try {
    sessionStorage.setItem(SAVED_GAME, JSON.stringify(snapshot))
  } catch {}
  if (history.state?.screen === "game" && sameGame(snapshot, gameParams())) {
    history.replaceState(Object.assign({}, history.state, { saved: snapshot }), "")
  }
  if (game.daily && (game.dailyScored || dailyGames.value[game.daily]?.id === game.id)) {
    dailyGames.value = Object.fromEntries(Object.entries(Object.assign({}, dailyGames.value, { [game.daily]: snapshot })).sort(([a], [b]) => b.localeCompare(a)).slice(0, DAILY_KEEP))
    writeStore(DAILY_GAMES, JSON.stringify(dailyGames.value))
  }
}

function gameParams() {
  const params = new URLSearchParams(location.search)
  return { seed: params.get("seed"), id: params.get("id"), daily: dailyOfParams(params) }
}

function sameGame(entry, { seed, id, daily: day }) {
  return day ? entry.daily === day : !entry.daily && entry.seed === seed && entry.id === id
}

function savedGame(params) {
  if (history.state?.saved && sameGame(history.state.saved, params)) {
    return history.state.saved
  }
  if (dailyGames.value[params.daily]) {
    return dailyGames.value[params.daily]
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(SAVED_GAME))
    return saved && sameGame(saved, params) ? saved : null
  } catch {
    return null
  }
}

async function restoreGame(saved, { smooth = false, instant = false } = {}) {
  if (saved.rounds.some(round => !Number.isInteger(round.view))) {
    await loadPool()
    saved = Object.assign({}, saved, { rounds: saved.rounds.map(round => Number.isInteger(round.view) ? round : Object.assign({}, round, { view: viewCode(pickView(viewRanges[round.name], seededRandom(round.code))) })) })
  }
  restoring.value = !smooth
  paused = null
  challenge.value = null
  setup.value = false
  choosing.value = false
  dailyPage.value = false
  scoresPage.value = false
  privacyPage.value = false
  partyPage.value = false
  modesPage.value = false
  focusedRound.value = null
  resultsCollapsed.value = false
  game = { rounds: saved.rounds, index: saved.index, total: saved.total, results: saved.results, state: saved.state, guess: null, rules: fullRules(Object.assign({ moving: false }, saved.rules)), games: saved.games, seed: saved.seed, id: saved.id, time: saved.time || 0, started: saved.started ?? (saved.spent ? Date.now() - saved.spent : null), seconds: saved.seconds ?? null, daily: saved.daily || null, dailyScored: Boolean(saved.dailyScored), shared: Boolean(saved.shared), party: saved.party || null, partyYou: saved.partyYou || null, partyRounds: saved.partyRounds || [], partyPlayers: saved.partyPlayers || [], duel: Boolean(saved.duel), duelState: saved.duelState || null, pending: null }
  duelGame.value = game.duel
  duelView.value = game.duelState
  gameRules.value = game.rules
  gameTime.value = game.time
  partyGame.value = game.party
  partySeed.value = game.party ? game.seed : null
  status.index = game.index + 1
  status.count = game.duel ? null : game.rounds.length
  status.total = game.total
  if (game.state === "round") {
    const current = game
    preload(current.index)
    startRound(Boolean(current.time) && !current.started, true)
    restoring.value = false
    if (saved.guess) {
      await loadMaps()
      if (game === current && game.state === "round") {
        placeGuess({ x: saved.guess.x, y: saved.guess.y })
        if (!matchMedia("(hover: hover)").matches) {
          minimap.value.pinReadout(saved.guess.x, saved.guess.y)
        }
      }
    }
    if (game === current && saved.pending) {
      game.pending = saved.pending
      partyLocked.value = true
    }
    reconnectParty()
    return
  }
  backdrop.value.cycle(false)
  summary.value = null
  if (smooth) {
    phase.value = game.state
  }
  mapWaiting.value = !smooth
  await loadMaps()
  showLocations(game)
  restoring.value = false
  const entries = game.state === "result" ? [game.results[game.index]] : game.results
  phase.value = game.state
  bigmap.value.fit(entries.flatMap(entry => [entry.guess, entry.answer]).filter(Boolean), { snap: !smooth })
  if (!smooth) {
    await Promise.race([bigmap.value.whenReady(), wait(MAP_READY_TIMEOUT_MS)])
  }
  mapWaiting.value = false
  reconnectParty()
  if (game.state === "result") {
    await showResult(game.results[game.index], !instant)
  } else {
    await showSummary(false, !instant)
  }
}

function reconnectParty() {
  if (game?.party && savedSeat(game.party)) {
    joinParty(game.party)
  } else if (game?.party) {
    dropParty()
  }
}

function placeGuess(place) {
  if (!game || game.state !== "round" || game.pending) {
    return
  }
  game.guess = place
  if (guessMarker) {
    guessMarker.move(place.x, place.y)
  } else {
    const element = pin()
    element.classList.add("removable")
    element.title = "Click to remove"
    let pressed = false
    element.addEventListener("pointerdown", () => pressed = true)
    element.addEventListener("click", () => {
      if (pressed) {
        removeGuess()
      }
      pressed = false
    })
    guessMarker = minimap.value.addMarker(element, place.x, place.y)
    guessMarker.element = element
  }
  hasGuess.value = true
  saveGame()
}

function saveOnLeave() {
  if (game) {
    saveGame()
  }
}

function clockSpent() {
  return game?.started ? Date.now() - game.started : 0
}

function roundSeconds() {
  return Math.round(clockSpent() / 100) / 10
}

function startClock() {
  stopClock()
  if (game?.state === "round" && !game.started) {
    game.started = Date.now()
    saveGame()
  }
  if (!game?.time || game.state !== "round") {
    timeLeft.value = null
    return
  }
  clock = { timer: 0 }
  tickClock()
}

function stopClock() {
  if (!clock) {
    return
  }
  clearTimeout(clock.timer)
  clock = null
}

function tickClock() {
  const cutoff = game.duel && party.state?.game?.index === game.index ? party.state.game.cutoff : null
  const left = Math.min(game.time * 1000 - clockSpent(), cutoff ? localTime(cutoff) - Date.now() : Infinity)
  timeLeft.value = Math.max(Math.ceil(left / 1000), 0)
  if (left <= 0) {
    stopClock()
    timeUp()
    return
  }
  clock.timer = setTimeout(tickClock, Math.min(left % 1000 || 1000, 250))
}

function timeUp() {
  if (!game || game.state !== "round" || game.pending) {
    return
  }
  if (game.party && !game.guess) {
    lockPartyGuess(scoreGuess(game.rounds[game.index], null, game.rules).entry)
    return
  }
  if (game.guess) {
    submitGuess()
    return
  }
  const round = game.rounds[game.index]
  const answer = bigmap.value.place(round.game, round.x, round.y)
  finishRound(round, { guess: null, answer: { x: answer.x, y: answer.y }, metres: null, miss: "Out of time", score: 0 })
}

async function finishRound(round, entry) {
  stopClock()
  entry.seconds ??= roundSeconds()
  game.total += entry.score
  game.results.push(entry)
  addFound(round.name)
  const previous = bestGuesses.value[round.name]
  if (previous === undefined || (entry.metres !== null && !(previous <= entry.metres))) {
    bestGuesses.value = { ...bestGuesses.value, [round.name]: entry.metres ?? entry.miss }
    writeStore(BEST_GUESSES, JSON.stringify(bestGuesses.value))
  }
  game.state = "result"
  sphere.value.setSpare(false)
  saveGame()
  await showResult(entry, true)
}

async function submitGuess() {
  if (!game || game.state !== "round" || !game.guess || game.pending) {
    return
  }
  const round = game.rounds[game.index]
  const { entry, spot } = scoreGuess(round, { x: game.guess.x, y: game.guess.y }, game.rules)
  if (!found.value.has(round.name)) {
    recordGuess(round.name, { score: entry.score, game: spot.layer.game, x: Math.round(spot.worldX * 10) / 10, y: Math.round(spot.worldY * 10) / 10, mode: modeOf(game.rules) === "hard" ? "hard" : null, seconds: roundSeconds(), limit: game.time })
  }
  if (game.party) {
    lockPartyGuess(entry)
    return
  }
  await finishRound(round, entry)
}

function lockPartyGuess(entry) {
  entry.seconds = roundSeconds()
  game.pending = entry
  partyLocked.value = true
  sendParty({ type: "guess", round: game.index, entry })
  saveGame()
}

function scoreGuess(round, guess, rules) {
  const answer = bigmap.value.place(round.game, round.x, round.y)
  if (!guess) {
    return { entry: { guess: null, answer: { x: answer.x, y: answer.y }, metres: null, miss: "Out of time", score: 0 }, spot: null }
  }
  const spot = bigmap.value.locate(guess.x, guess.y)
  const miss = spot.layer.game !== round.game ? "Wrong game" : spot.layer.id !== answer.layer.id && (spot.layer.id === SEPARATE_PIECE || answer.layer.id === SEPARATE_PIECE) ? "Too far away" : null
  const metres = miss ? null : Math.hypot(spot.worldX - round.x, spot.worldY - round.y)
  return { entry: { guess, answer: { x: answer.x, y: answer.y }, metres, miss, score: miss ? 0 : points(metres, round.game, falloffScale(rules, round.game, answer.layer.id === SEPARATE_PIECE)) }, spot }
}

let chosenLand = null

function falloffScale(rules, which, separate) {
  if (!tribeMaps?.[which]) {
    return 1
  }
  chosenLand ??= landBoxes(tribeMaps, world)
  function reach(test) {
    const boxes = chosenLand[which].filter(test).map(entry => entry.box)
    return boxes.length ? Math.hypot(Math.max(...boxes.map(box => box[2])) - Math.min(...boxes.map(box => box[0])), Math.max(...boxes.map(box => box[3])) - Math.min(...boxes.map(box => box[1]))) : 0
  }
  function chosen(entry) {
    return rules[entry.location] && (rules.tribeNone || tribeOn(rules, entry.tribe))
  }
  const full = reach(entry => entry.piece !== SEPARATE_PIECE)
  const main = reach(entry => entry.piece !== SEPARATE_PIECE && chosen(entry))
  const covered = separate ? Math.max(main, reach(entry => entry.piece === SEPARATE_PIECE && chosen(entry))) : main
  return full && covered ? Math.min(covered / full, 1) : 1
}

function totalSeconds(finished) {
  return finished.results.every(entry => typeof entry.seconds === "number") ? finished.results.reduce((sum, entry) => sum + entry.seconds, 0) : finished.seconds ?? null
}

function partySeconds(finished, player) {
  const entries = finished.partyRounds.map(round => round?.[player.id])
  return entries.every(entry => typeof entry?.seconds === "number") ? entries.reduce((sum, entry) => sum + entry.seconds, 0) : player.seconds ?? null
}

function sharedPlayers(finished) {
  const players = finished.partyYou ? (finished.partyPlayers || []).filter(player => !finished.duelState || finished.duelState.players.includes(player.id)) : []
  const you = players.find(player => player.id === finished.partyYou)
  const own = { name: you?.name, colour: you?.colour ?? 0, seconds: totalSeconds(finished), guesses: finished.results.map(entry => entry.guess) }
  const others = players.filter(player => player.id !== finished.partyYou).map(player => ({ name: player.name, colour: player.colour, seconds: partySeconds(finished, player), guesses: finished.results.map((_, n) => finished.partyRounds[n]?.[player.id]?.guess || null) }))
  return [own].concat(you ? others : [])
}

function roundAnswers(rounds) {
  return rounds.map(round => {
    const { x, y } = bigmap.value.place(round.game, round.x, round.y)
    return { x, y }
  })
}

function resultsUrl(finished) {
  const duel = finished.duel ? { rounds: finished.results.length, forfeit: finished.duelState?.forfeit ? sharedOrder(finished).indexOf(finished.duelState.forfeit) : null } : null
  return import.meta.env.BASE_URL + resultsPath({ daily: finished.daily, seed: finished.seed, results: encodeResults(sharedPlayers(finished), roundAnswers(finished.rounds.slice(0, finished.results.length))), total: finished.total, duel })
}

function sharedOrder(finished) {
  return [finished.partyYou].concat(finished.duelState.players.filter(id => id !== finished.partyYou))
}

function replayDuel(players, rounds) {
  const duel = { players: players.map(player => player.id), names: Object.fromEntries(players.map(player => [player.id, player.name])), colours: Object.fromEntries(players.map(player => [player.id, player.colour])), health: Object.fromEntries(players.map(player => [player.id, DUEL_HEALTH])), rounds: [], winner: null, forfeit: null }
  rounds.forEach((round, n) => {
    const outcome = duelStep(duel.players, duel.health, Object.fromEntries(duel.players.map(id => [id, round[id]?.score || 0])), n + 1)
    duel.health = outcome.health
    duel.rounds.push(outcome)
    duel.winner = duelWinner(duel.players, outcome.health)
  })
  return duel
}

let resultsToken = 0

async function resultsSnapshot() {
  const params = new URLSearchParams(location.search)
  const day = params.has("daily") ? dailyOfParams(params) : null
  let code = params.get("seed")
  if (params.has("daily")) {
    if (!day) {
      return null
    }
    const info = await fetchDaily(day)
    if (info.day !== day) {
      return null
    }
    code = info.seed
  }
  const seed = decodeSeed(code)
  const legacy = seed && !params.has("r") && decodeGuesses(params.get("g"), seed.rounds.length)
  if (!seed || (!params.has("r") && !legacy)) {
    return null
  }
  await loadPool()
  const byName = new Map(pool.value.map(round => [round.name, round]))
  if (seed.rounds.some(round => !byName.has(round.name))) {
    return null
  }
  const duelled = params.has("d") ? Number(params.get("d")) : null
  if (duelled !== null && !(Number.isInteger(duelled) && duelled >= 1 && duelled <= DUEL_ROUNDS)) {
    return null
  }
  const base = seed.rounds.map(round => Object.assign({}, byName.get(round.name), { view: round.view }))
  const rounds = duelled ? cycleRounds(base, duelled, seed.code).slice(0, duelled) : base
  await loadMaps()
  const rules = fullRules(seed.rules)
  const players = legacy ? [{ seconds: decodeSeconds(params.get("t")), guesses: legacy }] : decodeResults(params.get("r"), roundAnswers(rounds))
  if (!players || (duelled && players.length !== 2)) {
    return null
  }
  const results = rounds.map((round, n) => scoreGuess(round, players[0].guesses[n], rules).entry)
  const party = players.length > 1 ? players.map((player, n) => Object.assign({ id: `p${n}`, connected: true }, player)) : []
  const played = Boolean(day && dailyResults.value[day]) || rounds.every(round => found.value.has(round.name))
  const own = day ? dailyResults.value[day]?.g === guessCode(results) : played
  const revealed = readJson(REVEALED_GAMES) || []
  const partyRounds = rounds.map((round, n) => Object.fromEntries(party.map(player => [player.id, scoreGuess(round, player.guesses[n], rules).entry])))
  const duelState = duelled ? replayDuel(party, partyRounds) : null
  const forfeit = duelState && params.has("f") ? party[Number(params.get("f"))] : null
  if (forfeit && !duelState.winner) {
    duelState.forfeit = forfeit.id
    duelState.winner = duelState.players.find(id => id !== forfeit.id)
  }
  return {
    gated: !played && !revealed.includes(revealKey(day, seed.code)),
    id: Math.random().toString(36).slice(2, 8),
    seed: seed.code,
    rules: seed.rules,
    games: gamesOf(fullRules(seed.rules)),
    index: rounds.length - 1,
    total: results.reduce((sum, entry) => sum + entry.score, 0),
    state: "summary",
    results,
    guess: null,
    time: seed.time || 0,
    started: null,
    seconds: players[0].seconds,
    daily: day,
    dailyScored: false,
    shared: !own,
    partyYou: party.length ? party[0].id : null,
    partyPlayers: party.map(({ id, name, colour, connected, seconds }) => ({ id, name, colour, connected, seconds })),
    partyRounds,
    duel: Boolean(duelState),
    duelState,
    rounds: rounds.map(({ name, game: which, x, y, z, view }) => ({ name, game: which, x, y, z, view }))
  }
}

async function openResults({ instant = false } = {}) {
  const token = ++resultsToken
  challenge.value = null
  setup.value = false
  choosing.value = false
  dailyPage.value = false
  scoresPage.value = false
  privacyPage.value = false
  partyPage.value = false
  modesPage.value = false
  atlas.value = false
  restoring.value = true
  let snapshot = null
  try {
    snapshot = await resultsSnapshot()
  } catch (error) {
    console.warn(error)
  }
  if (token !== resultsToken) {
    return
  }
  if (!snapshot) {
    restoring.value = false
    replaceScreen("home")
    show("home")
    return
  }
  if (snapshot.gated) {
    clearMarkers()
    bigmap.value.setLines([])
    bigmap.value.fit(null, { snap: true, game: snapshot.games === "both" ? null : snapshot.games })
    await Promise.race([bigmap.value.whenReady(), wait(MAP_READY_TIMEOUT_MS)])
    if (token !== resultsToken) {
      return
    }
    restoring.value = false
    resultsGate.value = snapshot
    return
  }
  restoreGame(snapshot, { instant })
}

function revealKey(day, seed) {
  return day ? `daily:${day}` : seed
}

function showSharedResults() {
  const snapshot = resultsGate.value
  const revealed = readJson(REVEALED_GAMES) || []
  writeStore(REVEALED_GAMES, JSON.stringify([revealKey(snapshot.daily, snapshot.seed)].concat(revealed.filter(key => key !== revealKey(snapshot.daily, snapshot.seed)))))
  resultsGate.value = null
  restoreGame(snapshot, { smooth: true })
}

function playSharedFirst() {
  const snapshot = resultsGate.value
  resultsGate.value = null
  if (snapshot.daily) {
    startDaily(snapshot.daily, snapshot.seed, keyDay(snapshot.daily) === todayUtc() && !dailyResults.value[snapshot.daily])
  } else {
    playSeed(snapshot.seed)
  }
}

function dailyResultsUrl(day) {
  const result = dailyResults.value[day]
  return import.meta.env.BASE_URL + resultsPath({ daily: day, code: result.g, total: result.score, seconds: result.t })
}

function openDailyResults(day) {
  enter("results", dailyResultsUrl(day))
  show("results")
}

async function showResult(entry, animate = false) {
  stopReveal()
  status.total = game.total
  if (entry.guess) {
    resultMarkers.push(bigmap.value.addMarker(pin(), entry.guess.x, entry.guess.y))
  }
  const others = partyOthers(game.index).filter(other => other.entry?.guess)
  others.forEach(({ player, entry: other }) => resultMarkers.push(bigmap.value.addMarker(partyPin(PARTY_COLOURS[player.colour], player.name), other.guess.x, other.guess.y)))
  const lines = bigmap.value.setLines((entry.guess ? [[entry.guess, entry.answer]] : []).concat(others.map(({ entry: other }) => [other.guess, other.answer])))
  others.forEach(({ player }, n) => lines[n + (entry.guess ? 1 : 0)].style.stroke = PARTY_COLOURS[player.colour])
  const mine = partyColour(game.partyYou)
  if (entry.guess && mine) {
    lines[0].style.stroke = mine
  }
  focusedPlayer.value = null
  result.value = { key: game.index, card: cauldronFor(game.index + 1), score: entry.score, shown: animate ? 0 : entry.score, progress: animate ? 0 : 1, distance: distanceLabel(entry), time: typeof entry.seconds === "number" ? clockLabel(entry.seconds) : null, miss: Boolean(entry.miss), lastRound: game.duel ? Boolean(game.duelState?.winner) : game.index + 1 >= game.rounds.length, docked: !animate, animate }
  phase.value = "result"
  await nextTick()
  const points = [entry.guess, entry.answer].filter(Boolean)
  const room = Object.assign(resultCard.value?.insets() || {}, partyRoom())
  const start = { x: points[0].x, y: points[0].y, zoom: 14 }
  if (!animate) {
    resultMarkers.push(bigmap.value.addMarker(viewableAnswer(game.index), entry.answer.x, entry.answer.y))
    showViewWedge(entry.answer, false)
    bigmap.value.fit(points, Object.assign({ start }, room))
    return
  }
  bigmap.value.setLineProgress(0)
  bigmap.value.fit(points, Object.assign({ start, delay: REVEAL_COUNT_DELAY_MS, duration: REVEAL_COUNT_MS }, room))
  playReveal(entry, points, room)
}

function playReveal(entry, points, room) {
  const begin = performance.now()
  const current = { entry, points, room, frame: 0, answered: false }
  scoreReveal = current
  function tick(now) {
    if (scoreReveal !== current) {
      return
    }
    const t = Math.min(Math.max((now - begin - REVEAL_COUNT_DELAY_MS) / REVEAL_COUNT_MS, 0), 1)
    const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
    result.value.shown = Math.round(entry.score * eased)
    result.value.progress = eased
    bigmap.value.setLineProgress(eased)
    if (t >= 1) {
      revealAnswer(current)
    }
    if (now - begin >= REVEAL_DOCK_MS) {
      finishReveal(false)
      return
    }
    current.frame = requestAnimationFrame(tick)
  }
  current.frame = requestAnimationFrame(tick)
}

function viewableAnswer(index, number) {
  const element = answerMarker(number)
  element.classList.add("viewable")
  element.title = "View photosphere"
  element.querySelector(".dot").addEventListener("click", () => {
    if (summary.value) {
      summary.value.animate = false
      if (focusedRound.value !== index) {
        focusRound(index)
        return
      }
    }
    openView({ round: index })
  })
  return element
}

function revealAnswer(current, drop = true) {
  if (current.answered) {
    return
  }
  current.answered = true
  const answer = viewableAnswer(game.index)
  answer.classList.toggle("drop-in", drop)
  resultMarkers.push(bigmap.value.addMarker(answer, current.entry.answer.x, current.entry.answer.y))
  showViewWedge(current.entry.answer, drop)
}

function showViewWedge(answer, fade) {
  if (game.rules.pan) {
    return
  }
  const view = codeView(game.rounds[game.index].view)
  const half = Math.atan(lockedSpan(innerWidth / innerHeight) / Math.cos(view.pitch))
  bigmap.value.setWedge({ x: answer.x, y: answer.y, yaw: view.yaw, half })?.classList.toggle("fade-in", fade)
}

function finishReveal(skipped) {
  const current = scoreReveal
  if (!current) {
    return
  }
  stopReveal()
  revealAnswer(current, !skipped)
  result.value.shown = current.entry.score
  result.value.progress = 1
  result.value.docked = true
  bigmap.value.setLineProgress(1)
  if (skipped) {
    result.value.snapped = true
    bigmap.value.fit(current.points, Object.assign({ snap: true, now: true }, current.room))
  }
}

let lockedRightPress = false

function lockedPress(event) {
  lockedRightPress = event.button === 2 && phase.value === "summary" && Boolean(summary.value) && !summary.value.settled && !finalResults.value?.$el.contains(event.target)
}

function lockedMenu(event) {
  if (lockedRightPress) {
    event.preventDefault()
    lockedRightPress = false
  }
}

function skipReveal() {
  if (game?.state === "result" && scoreReveal) {
    finishReveal(true)
  }
}

function stopReveal() {
  if (scoreReveal) {
    cancelAnimationFrame(scoreReveal.frame)
    scoreReveal = null
  }
}

function drawSummary(fade = false) {
  clearMarkers()
  const last = game.results.length - 1
  summaryParts = game.results.map((entry, n) => {
    const guess = pin(), answer = viewableAnswer(n, n + 1)
    if (fade && n < last) {
      guess.classList.add("fade-in")
      answer.classList.add("fade-in")
    }
    if (entry.guess) {
      resultMarkers.push(bigmap.value.addMarker(guess, entry.guess.x, entry.guess.y))
    }
    resultMarkers.push(bigmap.value.addMarker(answer, entry.answer.x, entry.answer.y))
    const others = partyOthers(n).filter(other => other.entry?.guess).map(({ player, entry: other }) => {
      const element = partyPin(PARTY_COLOURS[player.colour], player.name)
      element.classList.toggle("fade-in", fade && n < last)
      resultMarkers.push(bigmap.value.addMarker(element, other.guess.x, other.guess.y))
      return element
    })
    return (entry.guess ? [guess, answer] : [answer]).concat(others)
  })
  const mine = partyColour(game.partyYou)
  const lined = game.results.flatMap((entry, n) => (entry.guess ? [{ ends: [entry.guess, entry.answer], n, colour: mine }] : []).concat(partyOthers(n).filter(other => other.entry?.guess).map(({ player, entry: other }) => ({ ends: [other.guess, other.answer], n, colour: PARTY_COLOURS[player.colour] }))))
  const lines = bigmap.value.setLines(lined.map(({ ends }) => ends), lined.map(({ n }) => fade && n < last ? "fade-in" : null))
  lined.forEach(({ n, colour }, line) => {
    if (colour) {
      lines[line].style.stroke = colour
    }
    summaryParts[n].push(lines[line])
  })
  dimSummary()
}

function dimSummary() {
  summaryParts.forEach((elements, n) => elements.forEach(element => element.classList.toggle("dimmed", focusedRound.value !== null && n !== focusedRound.value)))
}

function fitSummary() {
  const room = Object.assign(finalResults.value?.room(resultsCollapsed.value) || {}, partyRoom())
  if (room.peek) {
    focusPeek.value = room.peek
  }
  const rounds = focusedRound.value === null ? game.results.map((entry, n) => n) : [focusedRound.value]
  bigmap.value.fit(rounds.flatMap(focusPoints), room.peek && focusedRound.value !== null ? { inset: room.inset + FOCUS_BAR_HEIGHT } : room)
}

function focusRound(index) {
  if (!game || game.state !== "summary") {
    return
  }
  focusedRound.value = focusedRound.value === index ? null : index
  bigmap.value.setHeat(null)
  if (focusedRound.value !== null) {
    showStats(game.rounds[index].name)
    resultsCollapsed.value = narrow.value
    showRoundHeat(index)
  }
  dimSummary()
  fitSummary()
}

function showRoundHeat(index) {
  const current = game
  loadGuesses(current.rounds[index].name).then(guesses => {
    if (game === current && game.state === "summary" && focusedRound.value === index) {
      bigmap.value.setHeat(guesses.map(([game, x, y]) => bigmap.value.place(game, x, y)), pool.value.map(round => bigmap.value.place(round.game, round.x, round.y)))
    }
  }, error => console.warn(error))
}

function toggleResults() {
  resultsCollapsed.value = !resultsCollapsed.value
  fitSummary()
}

function toggleFocusView() {
  if (viewing.value) {
    leaveView()
  } else {
    openView(atlas.value ? { atlas: atlasPicked.value } : { round: focusedRound.value })
  }
}

async function showSummary(record = true, animate = true) {
  game.state = "summary"
  saveGame()
  focusedRound.value = null
  focusedPlayer.value = null
  resultsCollapsed.value = false
  drawSummary(animate)
  if (record && !game.party && modeOf(game.rules) !== "custom") {
    const key = name => scoreKey(name, modeOf(game.rules), game.games, game.time)
    writeStore(key("lastScore"), game.total)
    writeStore("lastScoreOverall", game.total)
    if (game.total > (storedScore(key("bestScore")) || 0) || !readStore(key("bestGame"))) {
      writeStore(key("bestScore"), game.total)
      writeStore(key("bestGame"), JSON.stringify(gameSnapshot()))
    }
    writeStore(key("gamesPlayed"), (storedScore(key("gamesPlayed")) || 0) + 1)
    writeStore(key("scoreSum"), (storedScore(key("scoreSum")) || 0) + game.total)
    refreshScores()
  }
  summary.value = { seed: game.seed, total: game.total, max: game.rounds.length * MAX_POINTS, results: game.results.map(entry => ({ distance: distanceLabel(entry), metres: entry.metres, score: entry.score })), time: Number.isFinite(totalSeconds(game)) ? clockLabel(totalSeconds(game)) : null, animate, settled: false, daily: null, share: null, shared: Boolean(game.shared), board: game.partyYou && game.partyPlayers.length > 1 ? { you: game.shared ? null : game.partyYou, lead: game.partyYou, host: null, players: game.partyPlayers, game: { results: game.partyRounds } } : null }
  if (!game.duel) {
    replaceScreen("results", resultsUrl(game))
  }
  const perfect = perfectMetres(game.results, game.total, game.rounds.length * MAX_POINTS)
  summary.value.share = game.duel ? { results: location.origin + resultsUrl(game) } : { results: location.origin + resultsUrl(game), challenge: game.daily ? `${location.origin}${import.meta.env.BASE_URL}${dailyPath(game.daily, game.total, perfect)}` : seedLink(game.seed, game.total, perfect) }
  if (game.daily) {
    const result = dailyResults.value[game.daily]
    const state = game.shared ? "shared" : game.dailyScored ? "working" : result?.score === game.total ? "scored" : "replay"
    summary.value.daily = Object.assign({ day: game.daily, title: `${dailyName(game.daily)} · ${dayLabel(game.daily)}`, state, score: game.total, result: result || null }, state === "scored" ? result : {})
    if (game.dailyScored) {
      game.dailyScored = false
      saveGame()
      submitDaily(game.daily, game.total, guessCode(game.results), totalSeconds(game))
    } else if (state === "scored") {
      const shown = summary.value
      refreshDailyResult(game.daily).then(fresh => {
        if (fresh && summary.value === shown) {
          summary.value.daily = Object.assign({}, summary.value.daily, fresh)
        }
      })
    } else if (state === "replay" || state === "shared") {
      const shown = summary.value
      fetchDaily(game.daily, game.total, { unsaved: true }).then(({ day, percentile, players, spread }) => {
        if (summary.value === shown && day === shown.daily.day) {
          summary.value.daily = Object.assign({}, summary.value.daily, { percentile, players, spread })
        }
      }, error => console.warn(error))
    }
  }
  phase.value = "summary"
  await nextTick()
  fitSummary()
}

function next() {
  if (!game || game.state !== "result") {
    return
  }
  if (history.state?.view) {
    history.replaceState({ screen: history.state.screen }, "", location.href)
  }
  closeView()
  if (game.duel ? !game.duelState?.winner : game.index + 1 < game.rounds.length) {
    game.index++
    growRounds()
    game.state = "round"
    game.guess = null
    saveGame()
    startRound()
    return
  }
  showSummary()
}

async function viewRound(index) {
  if (!game) {
    return
  }
  const token = ++viewToken
  const round = game.rounds[index]
  const title = `Round ${index + 1}`
  const outline = !game.rules.pan
  const seconds = game.results[index]?.seconds
  viewedRound.value = index
  showStats(round.name)
  sphere.value.setControls({ pan: true, zoom: true })
  sphere.value.setOutline(outline)
  sphere.value.setSpare(game.rules.moving)
  if (game.rules.moving) {
    showThumbs(round.game)
  }
  if (presentedRound === index) {
    viewing.value = { title, outline, loading: false, seconds }
    showNearby()
    return
  }
  viewing.value = { title, outline, loading: true, seconds }
  try {
    const texture = await sphere.value.load(`/photospheres/${round.name}.avif`)
    if (token !== viewToken) {
      sphere.value.discard(texture)
      return
    }
    const view = codeView(round.view)
    sphere.value.present(texture, view.yaw, view.pitch)
    presentedRound = index
    presentedAtlas = null
    resetSpot()
    showNearby()
    viewing.value = { title, outline, loading: false, seconds }
  } catch (error) {
    console.warn(error)
    if (token === viewToken) {
      viewing.value = null
    }
  }
}

function viewResult() {
  openView({ round: game.index })
}

function closeView() {
  viewToken++
  viewing.value = null
  viewedRound.value = null
  sphere.value?.setSpare(false)
}

function pauseGame() {
  if (!game || phase.value === "menu") {
    return
  }
  paused = { phase: phase.value }
  stopClock()
  saveGame()
  closeView()
  phase.value = "menu"
  intro.value = false
  loadPool()
  backdrop.value.next()
  backdrop.value.cycle(true)
}

function resumeGame() {
  if (!paused) {
    return
  }
  seedError.value = ""
  challenge.value = null
  setup.value = false
  choosing.value = false
  dailyPage.value = false
  scoresPage.value = false
  privacyPage.value = false
  partyPage.value = false
  modesPage.value = false
  phase.value = paused.phase
  if (phase.value === "summary" && summary.value) {
    summary.value.settled = false
  }
  intro.value = introRunning
  paused = null
  backdrop.value.cycle(false)
  if (phase.value === "round" && !introRunning) {
    startClock()
  }
}

function begin(rounds, gameRulesValue, time = 0, { daily: day = null, dailyScored = false, party: code = null, seed = null, index = 0, results = [], duel = false } = {}) {
  seedError.value = ""
  closeView()
  stopClock()
  paused = null
  const finished = game?.state === "summary"
  game = { rounds, index, total: results.reduce((sum, entry) => sum + entry.score, 0), results, state: "round", guess: null, rules: fullRules(gameRulesValue), games: gamesOf(fullRules(gameRulesValue)), time, started: null, daily: day, dailyScored, party: code, partyYou: code ? toRaw(party.state).you : null, partyRounds: code ? toRaw(party.state).game.results.slice() : [], partyPlayers: code ? toRaw(party.state).players.slice() : [], duel, duelState: null, pending: null }
  duelGame.value = duel
  duelView.value = null
  partyLocked.value = false
  partyGame.value = code
  rememberRecent(rounds)
  game.seed = seed || encodeSeed(game)
  partySeed.value = code ? game.seed : null
  game.id = Math.random().toString(36).slice(2, 8)
  const url = gameUrl(game)
  if (history.state?.screen === "game" && !finished) {
    replaceScreen("game", url)
  } else {
    enter("game", url)
  }
  challenge.value = null
  setup.value = false
  choosing.value = false
  dailyPage.value = false
  scoresPage.value = false
  privacyPage.value = false
  partyPage.value = false
  modesPage.value = false
  gameRules.value = game.rules
  gameTime.value = game.time
  saveGame()
  preload(index)
  startRound()
}

async function newGame() {
  await loadPool()
  if (!choices.value.length) {
    return
  }
  writeStore("games", games.value)
  begin(pickRounds(choices.value).map(round => Object.assign({}, round, { view: viewCode(pickView(viewRanges[round.name], Math.random)) })), rules.value, timeLimit.value)
}

async function playSeed(input, dailyOptions = {}) {
  const seed = decodeSeed(input)
  if (!seed) {
    seedError.value = "That seed doesn't look right. Check it was copied in full."
    return
  }
  await loadPool()
  const byName = new Map(pool.value.map(round => [round.name, round]))
  const missing = seed.rounds.filter(round => !byName.has(round.name))
  if (missing.length) {
    seedError.value = missing.length === seed.rounds.length ? "None of this seed's photospheres are available any more." : `${missing.length} of this seed's photospheres ${missing.length === 1 ? "is" : "are"} no longer available.`
    return
  }
  begin(seed.rounds.map(round => Object.assign({}, byName.get(round.name), { view: round.view })), seed.rules, seed.time, dailyOptions)
}

function toggleBars() {
  bars.value = !bars.value
  writeStore("bars", String(bars.value))
  sphere.value.setBars(bars.value)
}

async function toggleSwap() {
  if (swapFading.value) {
    return
  }
  swapFading.value = true
  await wait(SWAP_FADE_MS)
  swapped.value = !swapped.value
  await nextTick()
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  swapFading.value = false
}

function onKey(event) {
  if (viewing.value) {
    if (event.key === "Escape") {
      leaveView()
    }
    return
  }
  if (event.key === "Escape" && phase.value === "summary" && focusedRound.value !== null) {
    focusRound(focusedRound.value)
    return
  }
  if (isMenu.value && !challenge.value && event.key === "Escape" && (setup.value || choosing.value || atlas.value || dailyPage.value || scoresPage.value || privacyPage.value || partyPage.value || modesPage.value)) {
    goBack()
    return
  }
  if (isMenu.value || (event.key !== " " && event.key !== "Enter")) {
    return
  }
  if (skipCountdown && roundLoaded()) {
    event.preventDefault()
    skipCountdown()
  } else if (beginRound) {
    event.preventDefault()
    startHeld()
  } else if (game?.state === "round" && game.guess) {
    event.preventDefault()
    submitGuess()
  } else if (game?.state === "result") {
    event.preventDefault()
    if (scoreReveal) {
      finishReveal(true)
    } else if (!game.party || game.index + 1 >= game.rounds.length) {
      next()
    }
  }
}

onMounted(async () => {
  loadDaily()
  loadDaily(true)
  clockTimer = setInterval(() => {
    clockNow.value = Date.now()
    if (daily.value && clockNow.value >= daily.value.next) {
      loadDaily()
      if (!dailyFocus.value) {
        dailyMode.value = savedDailyMode()
      }
    }
    if (hardDaily.value && clockNow.value >= hardDaily.value.next) {
      loadDaily(true)
    }
  }, CLOCK_TICK_MS)
  window.addEventListener("keydown", onKey)
  window.addEventListener("pointerdown", skipPress, { capture: true })
  window.addEventListener("click", skipClick, { capture: true })
  window.addEventListener("pointerdown", lockedPress, { capture: true })
  window.addEventListener("contextmenu", lockedMenu, { capture: true })
  window.addEventListener("wheel", skipReveal, { capture: true, passive: true })
  window.addEventListener("popstate", onHistory)
  window.addEventListener("pagehide", saveOnLeave)
  let sharedView = null
  for (const [day, saved] of Object.entries(dailyGames.value)) {
    const result = dailyResults.value[day]
    if (saved.state === "summary" && result && !result.g && result.score === saved.total) {
      saveDailyResult(day, Object.assign({}, result, { g: guessCode(saved.results) }))
    }
  }
  const resumable = screenFromPath() === "game" && savedGame(gameParams())
  const resultsLink = screenFromPath() === "results"
  if (resumable) {
    replaceScreen("game", location.href)
    challenge.value = null
    restoring.value = true
  } else if (resultsLink) {
    replaceScreen("results", location.href)
    challenge.value = null
    restoring.value = true
  } else if (dailyOfGameUrl()) {
    replaceScreen("daily", import.meta.env.BASE_URL + dailyPath(dailyOfGameUrl()))
    challenge.value = null
  } else if (challenge.value) {
    replaceScreen("challenge", screenUrl("challenge") + location.search)
  } else {
    const path = screenFromPath()
    sharedView = path === "atlas" ? new URLSearchParams(location.search).get("view") : null
    const devPick = path === "atlas" && devMode.value ? new URLSearchParams(location.search).get("dev") : null
    if (sharedView) {
      mapTab.value = "photospheres"
    } else if (devPick) {
      mapTab.value = "dev"
    }
    replaceScreen(["games", "atlas", "daily", "privacy", "party"].includes(path) ? path : ["setup", "game", "challenge"].includes(path) ? "games" : "home", path === "daily" || path === "party" ? location.href :["games", "atlas"].includes(path) ? screenUrl(path) + (devPick ? `?dev=${encodeURIComponent(devPick)}` : "") + location.hash : undefined)
  }
  setup.value = history.state.screen === "setup" || history.state.screen === "customise"
  customising.value = history.state.screen === "customise"
  choosing.value = history.state.screen === "games" || history.state.screen === "areas"
  pickingAreas.value = history.state.screen === "areas"
  dailyPage.value = history.state.screen === "daily"
  dailyFocus.value = dailyPage.value ? dailyFromPath() : null
  scoresPage.value = history.state.screen === "scores"
  privacyPage.value = history.state.screen === "privacy"
  partyPage.value = history.state.screen === "party"
  atlas.value = history.state.screen === "atlas"
  if (partyPage.value) {
    showParty()
  }
  booting.value = false
  nextTick(() => firstLoad.value = false)
  poolLoading = loadPool()
  if (sharedView) {
    openView({ atlas: sharedView })
  }
  const firstSlide = !previewGame.value && !resumable && !resultsLink ? backdrop.value.next() : backdrop.value.ready
  if (!previewGame.value && !resumable && !resultsLink) {
    backdrop.value.cycle(true)
  }
  firstSlide.then(() => backdrop.value.preload(3), error => console.warn(error))
  await backdrop.value.ready.catch(error => console.warn(error))
  const instant = performance.getEntriesByType("navigation")[0]?.type === "reload"
  if (resumable) {
    restoreGame(resumable, { instant })
  } else if (resultsLink) {
    openResults({ instant })
  }
  await firstSlide.catch(() => {})
  await wait(MAP_DELAY_MS)
  loadMaps()
})

watch(swapView, swapped => minimap.value?.setBottomInset(swapped ? 0 : MINIMAP_TUCK))
watch(isMenu, menu => {
  if (menu && sphere.value && paused?.phase !== "round") {
    sphere.value.setSpare(false)
    sphere.value.swap(null)
    presentedRound = -1
    presentedAtlas = null
  }
})

const stopParty = onParty(applyParty)
const stopPartyView = onPartyView((id, view) => {
  if (id === watching.value && view.round === game?.index) {
    showWatched(view)
  }
})
const viewTicker = setInterval(shareView, VIEW_SEND_MS)

function fitNarrowResult() {
  if (narrow.value && game?.state === "result" && !scoreReveal) {
    bigmap.value.fit(focusPoints(game.index), Object.assign(resultCard.value?.insets() || {}, partyRoom()))
  }
}

watch(partyBoard, board => board && fitNarrowResult())

watch(() => party.state?.game?.cutoff, cutoff => {
  if (cutoff && clock) {
    clearTimeout(clock.timer)
    tickClock()
  }
})

function watchable() {
  return party.state?.players.find(player => player.id !== party.state.you && !player.left && !player.guessed)?.id || null
}

watch(spectating, on => {
  if (on) {
    watchPlayer(watchable())
  } else if (watching.value) {
    watchPlayer(null)
  }
})

watch(() => party.state?.players.find(player => player.id === watching.value), player => {
  if (watching.value && (!player || player.guessed || player.left)) {
    watchPlayer(spectating.value ? watchable() : null)
  }
})

watch(() => party.code, code => {
  if (code && partyPage.value) {
    replaceScreen("party", partyUrl(code))
  }
})

watch(() => party.error, error => {
  if (error) {
    dropParty()
  }
})

watch([() => party.state?.phase, isPartyHost, rules, partyTime, partyDuel, choices], sendPartySettings)
watch(partyHere, here => setPartyAway(!here), { immediate: true })

const pageTitle = computed(() => {
  if (viewing.value?.title) {
    return `${viewing.value.title} Photosphere`
  }
  if (phase.value === "summary") {
    return "Results"
  }
  if (!isMenu.value) {
    return status.count ? `Round ${status.index} of ${status.count}` : `Round ${status.index}`
  }
  if (atlas.value) {
    return "World Map"
  }
  if (challenge.value) {
    return "Challenge"
  }
  if (setup.value) {
    return customising.value && phone.value ? "Custom Rules" : "Game Setup"
  }
  if (choosing.value) {
    return pickingAreas.value && phone.value ? "Custom Areas" : "New Game"
  }
  if (dailyPage.value) {
    return "Daily Challenge"
  }
  if (scoresPage.value) {
    return "All Scores"
  }
  if (privacyPage.value) {
    return "Privacy Policy"
  }
  if (partyPage.value) {
    return "Party"
  }
  if (modesPage.value) {
    return "New Game"
  }
  return null
})

watchEffect(() => {
  document.title = pageTitle.value ? `${pageTitle.value} · Horizon Wayfinder` : HOME_TITLE
})

window.toggleSecretDevMode = () => {
  devMode.value = !devMode.value
  writeStore("devMode", devMode.value ? "1" : "")
  if (!devMode.value && mapTab.value === "dev") {
    setMapTab("map")
  }
  return devMode.value ? "Dev mode on" : "Dev mode off"
}

watch(() => Boolean(viewing.value?.loading || (atlas.value && !atlasReady.value) || mapWaiting.value), shown => {
  if (shown) {
    loadingKey.value++
  }
})

watch(mapTab, tab => {
  if (tab !== "map") {
    listTab.value = tab
  }
  if (atlas.value) {
    drawAtlas()
  }
})

watch(atlasHovered, name => atlasMarkers.forEach(({ element }) => element.classList.toggle("hovered", element.dataset.name === name)))

watch([atlas, atlasRounds], () => {
  clearTimeout(atlasLeaving)
  if (atlas.value) {
    atlasMap.value = true
    drawAtlas()
  } else {
    atlasFramed = false
    atlasReady.value = false
    atlasLeaving = setTimeout(() => {
      atlasMap.value = false
      clearAtlas()
      applyMapTab()
    }, MAP_FADE_MS)
  }
})

watch(previewGame, (value, old) => {
  if (value) {
    backdrop.value.useMaps((value === "both" ? ["hzd", "hfw"] : [value]).map(game => ({ game, title: GAME_TITLES[game] })), !old)
    if (!old) {
      backdrop.value.cycle(true)
    }
  } else if (old) {
    backdrop.value.useScreenshots()
    if (isMenu.value) {
      backdrop.value.next()
      backdrop.value.cycle(true)
    }
  }
}, { flush: "sync" })

onBeforeUnmount(() => {
  stopParty()
  stopPartyView()
  clearInterval(viewTicker)
  clearInterval(clockTimer)
  window.removeEventListener("keydown", onKey)
  window.removeEventListener("pointerdown", skipPress, { capture: true })
  window.removeEventListener("click", skipClick, { capture: true })
  window.removeEventListener("pointerdown", lockedPress, { capture: true })
  window.removeEventListener("contextmenu", lockedMenu, { capture: true })
  window.removeEventListener("wheel", skipReveal, { capture: true })
  window.removeEventListener("popstate", onHistory)
  window.removeEventListener("pagehide", saveOnLeave)
})
</script>

<template>
  <Teleport to="#sphere-box" defer :disabled="!swapView">
    <PhotoSphere ref="sphere" :active="sphereActive" :boxed="swapView" :faded="swapFading" :bubbles="bubbles" @move="moveTo" @heading="setHeading" @hold="value => holding = value" @frame="value => framed = value" />
  </Teleport>
  <div id="map-full" class="map-full" :class="{ shown: swapView }" :inert="Boolean(watching)"></div>
  <GameHud :time="timeLeft" :round="status.index" :count="status.count" :score="status.total" :duel="duelPlayers" :rush="duelRush" :stake="duelStake" :heading="heading" :hidden="!isRound" :viewing="Boolean(viewing && !viewing.loading)" :clear="clearView" :mode="gameMode" :compass="gameRules.compass" :swapped="swapView" :faded="swapFading" />
  <GuessPanel :hidden="!isRound" :held="clearView" :has-guess="hasGuess" :swapped="swapView" :waiting="partyWaiting" :mirrored="Boolean(watching)" :open="Boolean(watched?.open)" @guess="submitGuess" @swap="toggleSwap" @open="value => panelOpen = value">
    <Teleport to="#map-full" defer :disabled="!swapView">
      <MapView ref="minimap" pickable pois scale modes :faded="swapFading" @pick="placeGuess" />
    </Teleport>
  </GuessPanel>
  <SpectateBar v-if="partyGame && party.state" :players="party.state.players" :you="party.state.you" :watching="watching" :shown="spectating && !clearView" @watch="watchPlayer" />
  <PartyGuessed v-if="partyGame && party.state" :players="party.state.players" :you="party.state.you" :shown="isRound && !intro && party.state.phase === `round` && !clearView" :raised="framed && !swapView" />
  <button class="secondary back-to-start" :class="{ shown: bubbles.length && spot, raised: framed && !swapView, 'out-of-view': clearView }" type="button" :disabled="Boolean(spotLoading)" @click="backToStart">Back to start</button>
  <button class="icon-button bars-toggle" :class="{ shown: isRound && framed && !swapView, 'out-of-view': clearView }" type="button" :title="barsTitle" :aria-label="barsTitle" @click="toggleBars">
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="miter">
      <path v-if="bars" d="M1.5 5.5v-3h3M11.5 2.5h3v3M14.5 10.5v3h-3M4.5 13.5h-3v-3" />
      <path v-else d="M1.5 2.5h13v11h-13zM1.5 5.5h13M1.5 10.5h13" />
    </svg>
  </button>
  <div class="bigmap" :class="{ shown: showsMap, instant: firstLoad, covered: intro, waiting: (atlas && !atlasReady) || mapWaiting, atlas: atlasMap }" :inert="phase === 'summary' && summary && !summary.settled">
    <MapView ref="bigmap" pois scale modes @tap="atlasPicked && unpickAtlas()" />
    <LoadingEmblem :key="loadingKey" class="map-loading" />
  </div>
  <div class="view-loading" :class="{ shown: viewing?.loading || resuming }">
    <LoadingEmblem :key="loadingKey" />
  </div>
  <Transition name="card">
    <ScoreReveal v-if="phase === `result` && result" ref="resultCard" :class="{ held: mapWaiting }" :key="result.key" :card="result.card" :score="result.shown" :distance="result.distance" :time="result.time" :miss="result.miss" :last-round="result.lastRound" :docked="result.docked" :animate="result.animate" :snapped="Boolean(result.snapped)" :viewing="Boolean(viewing)" :party="partyGame ? party.state : null" @next="next" @view="viewResult" @back="leaveView" @ready="on => sendParty({ type: 'ready', on })" @start="sendParty({ type: 'start' })" @cancel="sendParty({ type: 'cancel' })" />
  </Transition>
  <Transition name="card">
    <DuelBoard v-if="duelGame && duelView && partyGame && party.state && phase === `result` && result && !viewing" ref="partyBoard" :key="result.key" class="party-slot result" :class="{ held: mapWaiting }" :state="party.state" :duel="duelView" :round="result.key" :ticks="!partyLastRound && party.state.phase === `result`" :focused="focusedPlayer" :animate="result.animate && !result.docked" :skipped="Boolean(result.snapped)" :progress="result.progress" @focus="focusPlayer" @docked="fitNarrowResult" />
    <PartyBoard v-else-if="!duelGame && boardState && ((phase === `result` && result && partyGame) || (phase === `summary` && summary)) && !viewing" ref="partyBoard" class="party-slot" :class="{ held: mapWaiting, summary: phase === `summary`, result: phase === `result` }" :state="boardState" :round="phase === `result` ? result.key : null" :ticks="phase === `result` && !partyLastRound && boardState.phase === `result`" :focused="focusedPlayer || boardState.lead" :progress="phase === `result` && result ? result.progress : 1" @focus="focusPlayer" />
  </Transition>
  <ResultsGate v-if="resultsGate" @show="showSharedResults" @play="playSharedFirst" />
  <Transition name="card">
    <DuelResults v-if="phase === `summary` && summary && !viewing && duelGame && duelView && duelPlayers" ref="finalResults" :class="{ held: mapWaiting }" :duel="duelView" :players="duelPlayers" :results="summary.board?.game.results" :share="summary.share?.results" :focused="focusedRound" @settled="summary.settled = true" @view="index => { summary.animate = false; focusRound(index) }">
      <button v-if="partyGame" type="button" :disabled="Boolean(party.state) && !isPartyHost && party.state.phase !== 'lobby'" @click="backToParty">{{ party.state && !isPartyHost && party.state.phase !== "lobby" ? "Waiting for the host" : "Back to party" }}</button>
      <template v-else>
        <NavLink class="secondary" :href="screenUrl('home')" @go="goTo('home')">Menu</NavLink>
        <button type="button" @click="newGame">New game</button>
      </template>
    </DuelResults>
    <FinalResults v-else-if="phase === `summary` && summary && !viewing" ref="finalResults" :class="{ held: mapWaiting }" :results="summaryShown.results" :total="summaryShown.total" :time="summaryShown.time" :max="summary.max" :mode="gameMode" :share="summaryShown.share" :shared="summary.shared" :party="Boolean(partyGame)" :daily="summaryShown.daily" :animate="summary.animate" @settled="summary.settled = true" @menu="summary.daily ? goDaily(isHard(summary.daily.day) ? 'hard' : 'normal') : goTo('home')" :next="nextDaily && `Play ${isHard(nextDaily) ? 'hard' : 'normal'} mode`" :menu-href="summary.daily ? screenUrl('daily') : screenUrl('home')" :next-href="nextDaily && dailyUrl(nextDaily)" @again="nextDaily ? playNextDaily(nextDaily) : newGame()" @view="index => { summary.animate = false; focusRound(index) }" :focused="focusedRound" :collapsed="resultsCollapsed" @collapse="toggleResults">
      <button type="button" :disabled="Boolean(party.state) && !isPartyHost && party.state.phase !== 'lobby'" @click="backToParty">{{ party.state && !isPartyHost && party.state.phase !== "lobby" ? "Waiting for the host" : "Back to party" }}</button>
    </FinalResults>
  </Transition>
  <Transition name="card">
    <div v-if="infoBar" class="panel viewing" :class="{ mapped: infoBar.focus && !viewing && !atlas, covered: infoBar.focus && !viewing && !atlas && narrow && !resultsCollapsed, 'out-of-view': clearView && Boolean(viewing) }" :style="{ '--focus-peek': `${focusPeek}px` }">
      <span>{{ infoBar.title }} photosphere</span>
      <span v-if="infoBar.unfound" class="viewing-best">You haven't found this one yet</span>
      <span v-else-if="typeof infoBar.best === `number`" class="viewing-best">Your closest guess <strong>{{ formatDistance(infoBar.best) }}</strong></span>
      <span v-else-if="infoBar.best" class="viewing-best">{{ MISSED[infoBar.best] }}</span>
      <span v-if="viewStats" class="viewing-best" :title="statsLabel(viewStats)">Average difficulty <strong>{{ viewStats.difficulty }}</strong> / 10</span>
      <span v-if="typeof infoBar.seconds === `number`" class="viewing-best">Your time <strong>{{ clockLabel(infoBar.seconds) }}</strong><template v-if="viewStats?.seconds">, average <strong>{{ clockLabel(viewStats.seconds) }}</strong></template></span>
      <span v-else-if="viewStats?.seconds" class="viewing-best">Average time <strong>{{ clockLabel(viewStats.seconds) }}</strong></span>
      <button v-if="viewing?.outline && !viewing.loading" class="secondary" type="button" @click="sphere.refocus()">Refocus view</button>
      <button v-if="atlas && viewing && !viewing.loading" class="secondary" type="button" @click="toggleAtlasBubbles"><SwapText :text="atlasBubbles ? 'Hide bubbles' : 'Show bubbles'" /></button>
      <button v-if="infoBar.focus" class="secondary" type="button" @click="toggleFocusView"><SwapText :text="viewing ? 'View map' : 'View photosphere'" /></button>
      <button v-else class="secondary" type="button" @click="leaveView">{{ atlas ? "Back to the map" : "Back to results" }}</button>
    </div>
  </Transition>
  <MenuMark ref="menuMark" :home="homeShown" :class="{ shown: markShown, instant: firstLoad, stacked: isRound && phone, over: !isMenu || Boolean(viewing), bare: (phase === `result` || phase === `summary`) && !viewing, 'out-of-view': clearView }" :style="{ translate: homeShown && markPush ? `0 ${markPush}px` : null }" @mark="markClick" />
  <SlideBackdrop ref="backdrop" :active="((isMenu && !atlas && !resultsGate) || intro) && !restoring && !booting" :timer="isMenu && !atlas && !resultsGate && !restoring && !booting" :caption="!choosing" :dock="homeShown" />
  <AtlasScreen :visible="isMenu && atlas && !viewing" :ready="atlasReady" :found="foundRounds.length" :total="pool.length" :dev="devMode" :tab="mapTab" :list-tab="listTab" :rows="atlasRows" :picked="atlasPicked" :hovered="atlasHovered" :sort="atlasSort" @tab="setMapTab" @sort="setAtlasSort" @pick="pickAtlasRow" @hover="name => atlasHovered = name" />
  <ChallengeScreen :visible="isMenu && Boolean(challenge) && !booting && !restoring" :ready="canPlay" :rules="challenge?.seed.rules" :games="challenge?.seed.games" :rounds="challenge?.seed.rounds.length || 0" :time="challenge?.seed.time || 0" :score="challenge?.score" :metres="challenge?.metres" :error="seedError" @play="playChallenge" />
  <HomeScreen :visible="homeShown" :count="counts.both" :found="found.size" :ready="canPlay" :best="overall.best" :last="overall.last" :average="overall.average" :daily="dailyCard" :hard-daily="hardDailyCard" :daily-mode="dailyMode" :daily-unplayed="dailyUnplayed" :now="clockNow" @play="goTo('modes')" @daily="goDaily(dailyMode)" @daily-mode="setDailyMode" @play-daily="playDaily(dailyMode === 'hard')" @daily-results="day => openDailyResults(day)" @scores="goTo('scores')" @privacy="goTo('privacy')" @atlas="goAtlas" @fold="bottom => homeFold = bottom" />
  <GamesScreen :visible="isMenu && !challenge && choosing && !(pickingAreas && phone)" back @back="goBack" :phone="phone" @customise="goTo('areas')" :ready="canPlay" :counts="counts" :location-counts="locationCounts" :available="choices.length" :games="games" :preview="previewGame" :lit="litAreas" :lit-tribes="litTribes" :tribe-areas="tribeAreas" :frames="tribeFrames" :tribes="availableTribes" :tribe-filter="tribeFilter" :tribe-counts="tribeCounts" :matched="chosenGames !== 'custom'" :custom-rules="customRules" :seed="seedInput" :seed-error="seedError" :party="partySetup" @games="setGames" @rule="setRule" @tribe-filter="setTribeFilter" @next="goTo('setup')" @seed="openChallenge" />
  <AreasScreen :visible="isMenu && !challenge && choosing && pickingAreas && phone" back @back="goBack" :ready="canPlay" :available="choices.length" :location-counts="locationCounts" :tribes="availableTribes" :tribe-filter="tribeFilter" :tribe-counts="tribeCounts" :matched="chosenGames !== 'custom'" :custom-rules="customRules" @rule="setRule" @tribe-filter="setTribeFilter" @next="goTo('setup')" />
  <ScoresScreen :visible="isMenu && !challenge && scoresPage" back @back="goBack" :groups="breakdown" @best="viewBest" @replay="replay" />
  <PrivacyScreen :visible="isMenu && !challenge && privacyPage" back @back="goBack" />
  <PartyScreen :visible="isMenu && !challenge && partyPage" back @back="goBack" :ready="canPlay" :state="party.state" :code="party.code" :error="party.error" :connecting="party.connecting" :name="playerName" :prefill="partyPrefill" :available="choices.length" :in-game="Boolean(partySeed && partySeed === party.state?.game?.seed)" :duel="partyDuel" @duel="setPartyDuel" @name="namePlayer" @create="startParty" @join="enterParty" @leave="quitParty" @ready="on => sendParty({ type: 'ready', on })" @start="sendParty({ type: 'start' })" @cancel="sendParty({ type: 'cancel' })" @customise="customiseParty" @resume="resumePartyGame" />
  <PlayScreen :visible="isMenu && !challenge && modesPage" back @back="goBack" :ready="canPlay" @normal="goGames" @party="goParty" />
  <DailyScreen :visible="isMenu && !challenge && dailyPage" back @back="goBack" :ready="canPlay" :mode="dailyMode" :unplayed="dailyUnplayed" :today="dailyMode === 'hard' ? hardDaily : daily" :focus="dailyFocus" :results="dailyResults" :progress="dailyProgress" :finished="dailyFinished" :history="dailyHistory[dailyMode]" :now="clockNow" :max="ROUNDS * MAX_POINTS" @mode="setDailyMode" @play="playDaily(dailyMode === 'hard')" @replay="row => startDaily(row.day, row.seed)" @open="openDaily" @today="goTo('daily')" :results-url="dailyResultsUrl" @results="openDailyResults" />
  <SetupScreen :visible="isMenu && !challenge && setup && !(customising && phone)" back @back="goBack" :ready="canPlay" :scored="scored" :available="choices.length" :rounds="roundCount" :games="chosenGames" :mode="mode" :custom-rules="customRules" :best="best" :last="last" :average="average" :phone="phone" :time="partySetup ? partyTime : timeLimit" :default-time="partySetup ? DEFAULT_PARTY_TIME : DEFAULT_TIME" :limits="partySetup ? PARTY_LIMITS : TIME_LIMITS" :party="partySetup" @start="finishSetup" @mode="setMode" @rule="setRule" @reset-rules="resetRules" @time="value => partySetup ? setPartyTime(value) : setTimeLimit(value)" @customise="goTo('customise')" />
  <CustomiseScreen :visible="isMenu && !challenge && setup && customising && phone" back @back="goBack" :ready="canPlay" :available="choices.length" :rounds="roundCount" :custom-rules="customRules" :party="partySetup" @start="finishSetup" @rule="setRule" />
  <RoundIntro :visible="intro" :number="status.index" :count="status.count" :progress="status.progress" :label="status.label" :tip="status.tip" :mode="gameMode" :time="gameTime" :countdown="status.countdown" :steps="COUNTDOWN" :waiting="status.waiting" :held="status.held" :tip-label="duelGame ? 'Duel' : 'Tip'" :stake="duelStake" @begin="startHeld" />
</template>

<style scoped>
.map-full {
  position: fixed;
  inset: 0;
  pointer-events: none;
}

.map-full.shown {
  pointer-events: auto;
}

.map-full :deep(.map-mode) {
  top: 16px;
  right: 16px;
  bottom: auto;
  left: auto;
}

.map-full.shown :deep(.map-scale) {
  left: 10px;
}

@media (hover: none), (max-width: 640px) {
  .map-full :deep(.map-mode) {
    top: calc(var(--header-top) + 40px);
  }

  .map-full.shown :deep(.map-scale), .map-full.shown :deep(.map-elevation) {
    /* clears the .guess --edge and --actions in GuessPanel.vue */
    bottom: 86px;
  }
}

.bigmap {
  position: fixed;
  inset: 0;
  z-index: 5;
  background: #000;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.45s ease, visibility 0s linear 0.45s;
}

.bigmap.shown {
  opacity: 1;
  visibility: visible;
  transition: opacity 0.45s ease;
}

/* the .backdrop fade in SlideBackdrop.vue */
.bigmap.covered:not(.shown) {
  transition: opacity 0s linear 0.6s, visibility 0s linear 0.6s;
}

.bigmap.atlas :deep(.marker:not(.atlas)), .bigmap.atlas :deep(.map-line) {
  display: none;
}

.bigmap.atlas :deep(.map-mode) {
  right: 10px;
  left: auto;
}

.bigmap.atlas :deep(.map-mode ~ .map-scale) {
  left: 10px;
}

@media (hover: none), (max-width: 640px) {
  .bigmap :deep(.map-mode) {
    top: var(--header-top);
    right: 16px;
    bottom: auto;
    left: auto;
  }

  .bigmap :deep(.map-mode ~ .map-scale) {
    left: 10px;
  }
}

.bigmap.atlas :deep(.map-mode:not([hidden]) ~ .map-elevation) {
  right: 52px;
}

.bigmap :deep(.marker.guess:not(.atlas) img) {
  left: -22.5px;
  top: -22.5px;
  width: 45px;
}

.bigmap :deep(.marker.answer:not(.atlas) .dot) {
  left: -27px;
  top: -33px;
  width: 48px;
  transform-origin: 27px 33px;
}

.bigmap :deep(.map-view) {
  transition: opacity 0.45s ease;
}

.bigmap.waiting :deep(.map-view) {
  opacity: 0;
}

.map-loading {
  position: absolute;
  left: 50%;
  top: 50%;
  translate: -50% -50%;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease;
}

.bars-toggle {
  position: fixed;
  left: 16px;
  bottom: 16px;
  color: var(--text);
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.3s ease, visibility 0s linear 0.3s;
}

.bars-toggle.shown {
  opacity: 1;
  visibility: visible;
  transition: opacity 0.3s ease;
}

.bars-toggle.shown.out-of-view {
  opacity: 0;
  pointer-events: none;
}

.bars-toggle:hover {
  color: var(--accent);
}

@media (hover: none), (max-width: 640px) {
  .bars-toggle {
    bottom: 76px;
  }
}

.back-to-start {
  position: fixed;
  left: 16px;
  bottom: 16px;
  padding: 8px 14px;
  font-size: 13px;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.3s ease, visibility 0s linear 0.3s;
}

.back-to-start.raised {
  bottom: 58px;
}

.back-to-start.shown {
  opacity: 1;
  visibility: visible;
  transition: opacity 0.3s ease;
}

.back-to-start.shown.out-of-view {
  opacity: 0;
  pointer-events: none;
}

@media (hover: none), (max-width: 640px) {
  .back-to-start {
    bottom: 76px;
  }

  .back-to-start.raised {
    bottom: 118px;
  }
}

.view-loading {
  position: fixed;
  inset: 0;
  z-index: 5;
  display: grid;
  place-items: center;
  background: #000;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.3s ease, visibility 0s linear 0.3s;
}

.view-loading.shown {
  opacity: 1;
  visibility: visible;
  transition: none;
}

.bigmap.waiting .map-loading {
  opacity: 1;
}

.bigmap.instant, .bigmap.instant .map-loading {
  transition: none;
}

.reveal {
  transition: opacity 0.45s ease;
}

.held {
  opacity: 0;
  visibility: hidden;
}

.party-slot {
  position: fixed;
  top: 50%;
  left: 20px;
  z-index: 7;
  translate: 0 -50%;
}

.party-slot.summary {
  left: auto;
  right: 20px;
}

@media (max-width: 899px) {
  .party-slot, .party-slot.summary {
    top: auto;
    left: 50%;
    right: auto;
    bottom: 84px;
    translate: -50% 0;
  }

  .party-slot.result {
    width: min(560px, 92vw);
  }
}

.bigmap :deep(.map-canvas) {
  cursor: grab;
}

.viewing {
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 8px 8px 18px;
  transform: translateX(-50%);
  transition: opacity 0.3s ease;
}

.viewing span {
  font-size: 14px;
  white-space: nowrap;
}

.viewing .viewing-best {
  padding-left: 16px;
  border-left: 1px solid var(--border);
  color: var(--muted);
}

.viewing-best strong {
  color: var(--text);
  font-weight: 600;
}

.viewing button {
  padding: 8px 14px;
  font-size: 13px;
  white-space: nowrap;
}

.viewing button span {
  font-size: inherit;
}

.viewing.covered, .viewing.out-of-view {
  opacity: 0;
  pointer-events: none;
}

@media (max-width: 899px) {
  .viewing {
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    width: max-content;
    min-width: min(300px, calc(100vw - 24px));
    max-width: calc(100vw - 24px);
    padding: 12px;
    text-align: center;
    transition: bottom 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease;
  }

  .viewing.mapped {
    bottom: calc(var(--focus-peek) + 10px);
  }

  .viewing span {
    white-space: normal;
  }

  .viewing > span:first-child {
    margin-bottom: 2px;
    font-weight: 600;
  }

  .viewing .viewing-best {
    padding-left: 0;
    border-left: none;
    font-size: 13px;
  }

  .viewing button {
    margin-top: 8px;
  }
}
</style>

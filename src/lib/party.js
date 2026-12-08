import { computed, onBeforeUnmount, reactive, ref, watch } from "vue"
import { cleanName, randomCode } from "./partyRules.js"
import { readStore, writeStore } from "./game.js"

const SEAT = "partySeat"
const SEATS = "partySeats"
const TAB = "partyTab"
const KEEP_SEATS = 10
const NAME = "partyName"
const SERVER = import.meta.env.DEV ? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/party` : "wss://mp.horizonwayfind.ing/party"
const RETRY_MS = [500, 1000, 2000, 4000]

export const PARTY_COLOURS = ["#f2a541", "#4ea8f2", "#ef5b5b", "#62d26f"]
export const party = reactive({ code: null, state: null, error: null, connecting: false, offset: 0, away: false })

let socket = null
let seat = null
let retries = 0
let retryTimer = 0
let creating = false
const listeners = new Set()
const viewListeners = new Set()
const views = new Map()

function readJson(read) {
  try {
    return JSON.parse(read())
  } catch {
    return null
  }
}

function seats() {
  return readJson(() => readStore(SEATS)) || {}
}

function tabId() {
  let tab = sessionStorage.getItem(TAB)
  if (!tab) {
    tab = crypto.randomUUID()
    sessionStorage.setItem(TAB, tab)
  }
  return tab
}

export function savedSeat(code) {
  const tabSeat = readJson(() => sessionStorage.getItem(SEAT))
  if (tabSeat?.code === code) {
    return tabSeat
  }
  const stored = seats()[code]
  return stored ? { code, id: stored.id, key: stored.key } : null
}

function keepSeat() {
  sessionStorage.setItem(SEAT, JSON.stringify(seat))
  const kept = Object.entries(seats()).filter(([code]) => code !== seat.code).slice(1 - KEEP_SEATS)
  writeStore(SEATS, JSON.stringify(Object.fromEntries(kept.concat([[seat.code, { id: seat.id, key: seat.key }]]))))
}

function forgetSeat(code) {
  sessionStorage.removeItem(SEAT)
  const kept = seats()
  delete kept[code]
  writeStore(SEATS, JSON.stringify(kept))
}

export function partyName() {
  return cleanName(readStore(NAME))
}

export function setPartyName(name) {
  const clean = cleanName(name)
  writeStore(NAME, clean)
  sendParty({ type: "name", name: clean })
  return clean
}

function connect(create) {
  const params = new URLSearchParams({ id: seat.id, key: seat.key, tab: tabId(), name: partyName() || "Player" })
  if (create) {
    params.set("create", "1")
  }
  if (party.away) {
    params.set("away", "1")
  }
  const current = new WebSocket(`${SERVER}/${seat.code}?${params}`)
  socket = current
  party.connecting = true
  let synced = false
  current.addEventListener("message", event => {
    if (socket !== current) {
      return
    }
    const message = JSON.parse(event.data)
    if (message.type === "view") {
      views.set(message.id, message.view)
      viewListeners.forEach(listener => listener(message.id, message.view))
      return
    }
    if (message.type === "error") {
      if (message.reason === "taken" && creating) {
        startSeat(randomCode())
        connect(true)
        return
      }
      if (message.reason === "busy") {
        startSeat(seat.code)
        connect(false)
        return
      }
      forgetSeat(seat.code)
      creating = false
      party.error = message.reason
      drop()
      return
    }
    creating = false
    retries = 0
    party.connecting = false
    party.error = null
    party.offset = synced ? Math.max(party.offset, message.now - Date.now()) : message.now - Date.now()
    synced = true
    if (message.phase === "intro") {
      views.clear()
    }
    party.state = message
    listeners.forEach(listener => listener(message))
  })
  current.addEventListener("close", () => {
    if (socket !== current) {
      return
    }
    socket = null
    if (!seat) {
      return
    }
    party.connecting = true
    retryTimer = setTimeout(() => seat && connect(false), RETRY_MS[Math.min(retries++, RETRY_MS.length - 1)])
  })
}

function startSeat(code) {
  seat = { code, id: crypto.randomUUID(), key: crypto.randomUUID() }
  keepSeat()
  party.code = code
}

function drop() {
  clearTimeout(retryTimer)
  const old = socket
  socket = null
  seat = null
  old?.close()
  party.code = null
  party.state = null
  party.connecting = false
}

export function createParty() {
  drop()
  party.error = null
  party.away = false
  creating = true
  startSeat(randomCode())
  connect(true)
}

export function joinParty(code) {
  const saved = savedSeat(code)
  if (seat?.code === code && socket) {
    return
  }
  drop()
  party.error = null
  party.away = false
  if (saved) {
    seat = saved
    keepSeat()
    party.code = code
  } else {
    startSeat(code)
  }
  connect(false)
}

export function leaveParty() {
  sendParty({ type: "leave" })
  if (seat) {
    forgetSeat(seat.code)
  }
  drop()
}

export function setPartyAway(on) {
  if (party.away !== on) {
    party.away = on
    sendParty({ type: "away", on })
  }
}

export function sendParty(message) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message))
  }
}

export function onParty(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function onPartyView(listener) {
  viewListeners.add(listener)
  return () => viewListeners.delete(listener)
}

export function partyView(id) {
  return views.get(id) || null
}

export function serverNow() {
  return Date.now() + party.offset
}

export function localTime(serverTime) {
  return serverTime - party.offset
}

export function usePartyCountdown(state) {
  const now = ref(Date.now())
  let ticker = 0
  watch(() => Boolean(state()?.countdown), running => {
    clearInterval(ticker)
    if (running) {
      now.value = Date.now()
      ticker = setInterval(() => now.value = Date.now(), 250)
    }
  }, { immediate: true })
  onBeforeUnmount(() => clearInterval(ticker))
  return computed(() => {
    const countdown = state()?.countdown
    return countdown ? Math.min(Math.max(Math.ceil((countdown.endsAt - now.value - party.offset) / 1000), 0), countdown.ms / 1000) : null
  })
}

export function notReady(players) {
  return players.length === 1 ? `${players[0].name} is not ready yet` : `${players.length} not ready yet`
}

export function usePartyStatus(state, active) {
  const countdown = usePartyCountdown(state)
  return computed(() => {
    const current = state()
    if (!current || !active()) {
      return ""
    }
    if (countdown.value !== null) {
      return `Next round in ${countdown.value}`
    }
    const waitingOn = current.players.filter(player => player.id !== current.host && !player.left && !player.ready)
    return current.host === current.you ? (waitingOn.length ? notReady(waitingOn) : "Everyone is ready") : "Waiting for the host"
  })
}

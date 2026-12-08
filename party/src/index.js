import { DurableObject } from "cloudflare:workers"
import { DUEL_CUTOFF_MS, DUEL_HEALTH, DUEL_PERFECT_HEAL, DUEL_ROUNDS, LONG_COUNTDOWN_MS, MAX_PLAYERS, MIN_PLAYERS, SHORT_COUNTDOWN_MS, cleanCode, cleanName, duelRound, perfectScore } from "../../src/lib/partyRules.js"

const MAX_POINTS = 5000
const INTRO_WAIT_MS = 30000
const ROUND_GRACE_MS = 2000
const RECONNECT_GRACE_MS = 15000
const EMPTY_CLEANUP_MS = 10 * 60 * 1000
const MAX_ROUNDS = 20
const OPEN = 1
const SITE = "https://horizonwayfind.ing"

function finite(value) {
  return typeof value === "number" && Number.isFinite(value)
}

function point(value) {
  return value && finite(value.x) && finite(value.y) ? { x: value.x, y: value.y } : null
}

function cleanEntry(entry) {
  if (!entry || !Number.isInteger(entry.score) || entry.score < 0 || entry.score > MAX_POINTS || !point(entry.answer)) {
    return null
  }
  return { guess: point(entry.guess), answer: point(entry.answer), metres: finite(entry.metres) ? entry.metres : null, miss: typeof entry.miss === "string" ? entry.miss.slice(0, 40) : null, score: entry.score, seconds: finite(entry.seconds) ? entry.seconds : null }
}

function cleanMapView(map) {
  if (!map || ![map.x, map.y, map.distance, map.tilt, map.heading].every(finite)) {
    return null
  }
  return { x: map.x, y: map.y, z: finite(map.z) ? map.z : null, distance: map.distance, tilt: map.tilt, heading: map.heading, threeD: Boolean(map.threeD) }
}

function cleanSettings(settings) {
  if (!settings || typeof settings.seed !== "string" || !/^[0-9a-z]{10,400}$/.test(settings.seed) || !Number.isInteger(settings.time) || settings.time <= 0 || !Number.isInteger(settings.count) || settings.count < 1 || settings.count > (settings.duel ? DUEL_ROUNDS : MAX_ROUNDS)) {
    return null
  }
  return { seed: settings.seed, time: settings.time, count: settings.count, duel: Boolean(settings.duel), mode: String(settings.mode || "").slice(0, 20), games: String(settings.games || "").slice(0, 20), label: String(settings.label || "").slice(0, 80) }
}

export class Party extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.room = null
    ctx.blockConcurrencyWhile(async () => {
      this.room = await ctx.storage.get("room") || null
    })
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 })
    }
    const url = new URL(request.url)
    const code = cleanCode(url.pathname.split("/").pop())
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    const refusal = this.join(server, code, url.searchParams)
    if (refusal) {
      server.send(JSON.stringify({ type: "error", reason: refusal }))
      server.close(4000, refusal)
    } else {
      await this.save()
    }
    return new Response(null, { status: 101, webSocket: client })
  }

  join(socket, code, params) {
    const id = String(params.get("id") || "").slice(0, 40)
    const key = String(params.get("key") || "").slice(0, 80)
    const name = cleanName(params.get("name")) || "Player"
    const tab = String(params.get("tab") || "").slice(0, 40)
    const away = params.get("away") === "1"
    if (!code || !id || !key) {
      return "bad"
    }
    if (params.get("create") === "1") {
      if (this.room && this.room.players.length) {
        return "taken"
      }
      this.room = { code, host: id, phase: "lobby", players: [], settings: null, countdown: null, game: null, emptySince: null }
    }
    if (!this.room) {
      return "missing"
    }
    let player = this.room.players.find(entry => entry.id === id)
    if (player && player.key !== key) {
      return "bad"
    }
    const others = this.ctx.getWebSockets().filter(other => other !== socket && other.deserializeAttachment()?.id === id)
    if (player && others.some(other => other.readyState === OPEN && other.deserializeAttachment().tab !== tab)) {
      return "busy"
    }
    if (!player) {
      const now = Date.now()
      if (this.room.game?.duel) {
        return "duel"
      }
      if (this.room.players.length >= MAX_PLAYERS) {
        const gone = this.room.players.filter(entry => this.isLeft(entry, now)).sort((a, b) => (a.leftAt ?? 0) - (b.leftAt ?? 0))[0]
        if (!gone) {
          return "full"
        }
        this.remove(gone, "replaced")
      }
      const used = this.room.players.map(entry => entry.colour)
      player = { id, key, name, colour: [0, 1, 2, 3].find(colour => !used.includes(colour)), ready: false, loaded: false, away, droppedAt: null, leftAt: null }
      this.room.players.push(player)
      const game = this.room.game
      if (game) {
        const done = this.room.phase === "result" ? game.index + 1 : game.index
        for (let n = 0; n < done; n++) {
          game.results[n][id] = null
        }
      }
    }
    others.forEach(other => other.close(4001, "replaced"))
    socket.serializeAttachment({ id, tab })
    player.away = away
    player.droppedAt = null
    this.room.emptySince = null
    this.update()
    return null
  }

  connected(id) {
    return this.ctx.getWebSockets().some(socket => socket.readyState === OPEN && socket.deserializeAttachment()?.id === id)
  }

  isLeft(player, now) {
    return Boolean(player.away || (player.droppedAt && now - player.droppedAt >= RECONNECT_GRACE_MS))
  }

  active() {
    const now = Date.now()
    return this.room.players.filter(player => !this.isLeft(player, now))
  }

  playing() {
    const duel = this.room.game?.duel
    return duel ? this.active().filter(player => duel.players.includes(player.id)) : this.active()
  }

  hasNext() {
    const game = this.room.game
    return Boolean(game) && (game.duel ? !game.duel.winner : game.index + 1 < game.count)
  }

  async webSocketMessage(socket, text) {
    if (!this.room) {
      return
    }
    let message
    try {
      message = JSON.parse(text)
    } catch {
      return
    }
    const id = socket.deserializeAttachment()?.id
    const player = this.room.players.find(entry => entry.id === id)
    if (!player) {
      return
    }
    if (message.type === "view") {
      this.relayView(socket, player, message)
      return
    }
    this.handle(player, message)
    this.update()
    await this.save()
    if (message.type === "guess") {
      this.sendViews(player)
    }
  }

  relayView(socket, player, message) {
    const game = this.room.game
    const view = message.view
    if (!game || (this.room.phase !== "intro" && this.room.phase !== "round") || message.round !== game.index || !view || ![view.yaw, view.pitch, view.fov].every(finite)) {
      return
    }
    const clean = { round: game.index, yaw: view.yaw, pitch: view.pitch, fov: view.fov, map: cleanMapView(view.map), open: Boolean(view.open), swap: Boolean(view.swap), guess: point(view.guess) }
    socket.serializeAttachment(Object.assign(socket.deserializeAttachment(), { view: clean }))
    const results = game.results[game.index]
    if (player.id in results) {
      return
    }
    const text = JSON.stringify({ type: "view", id: player.id, view: clean })
    for (const other of this.ctx.getWebSockets()) {
      const id = other.deserializeAttachment()?.id
      if (other.readyState === OPEN && id !== player.id && id in results) {
        other.send(text)
      }
    }
  }

  sendViews(player) {
    const game = this.room.game
    if (!game || !(player.id in game.results[game.index])) {
      return
    }
    const sockets = this.ctx.getWebSockets()
    const mine = sockets.filter(socket => socket.readyState === OPEN && socket.deserializeAttachment()?.id === player.id)
    for (const socket of sockets) {
      const { id, view } = socket.deserializeAttachment() || {}
      if (id !== player.id && view?.round === game.index) {
        mine.forEach(own => own.send(JSON.stringify({ type: "view", id, view })))
      }
    }
  }

  handle(player, message) {
    const room = this.room
    const host = room.host === player.id
    const waiting = room.phase === "lobby" || (room.phase === "result" && this.hasNext())
    if (message.type === "name") {
      player.name = cleanName(message.name) || player.name
    } else if (message.type === "settings" && host && room.phase === "lobby" && !room.countdown) {
      room.settings = cleanSettings(message.settings)
    } else if (message.type === "away") {
      player.away = Boolean(message.on)
    } else if (message.type === "ready" && waiting && !host && !player.away) {
      if (message.on || !room.countdown) {
        player.ready = Boolean(message.on)
      }
    } else if (message.type === "start" && host && waiting && !room.countdown && (room.phase !== "lobby" || (room.settings && this.active().length >= MIN_PLAYERS))) {
      player.ready = true
      room.countdown = { endsAt: Date.now() + LONG_COUNTDOWN_MS, ms: LONG_COUNTDOWN_MS }
    } else if (message.type === "cancel" && host && room.countdown) {
      room.countdown = null
      player.ready = false
    } else if (message.type === "loaded" && room.phase === "intro" && message.round === room.game.index) {
      player.loaded = true
    } else if (message.type === "guess" && room.phase === "round" && message.round === room.game.index) {
      const results = room.game.results[room.game.index]
      if (!(player.id in results)) {
        results[player.id] = cleanEntry(message.entry)
        if (room.game.duel && room.game.duel.players.includes(player.id)) {
          room.game.cutoff ??= Date.now() + DUEL_CUTOFF_MS
        }
      }
    } else if (message.type === "lobby" && host && room.game && room.phase === "result" && !this.hasNext()) {
      this.toLobby()
    } else if (message.type === "leave") {
      this.remove(player)
    }
  }

  remove(player, reason = "left") {
    const room = this.room
    const now = Date.now()
    room.players = room.players.filter(entry => entry !== player)
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.deserializeAttachment()?.id === player.id) {
        if (reason === "replaced" && socket.readyState === OPEN) {
          socket.send(JSON.stringify({ type: "error", reason }))
        }
        socket.close(4002, reason)
      }
    }
    if (room.host === player.id) {
      const next = room.players.find(entry => !this.isLeft(entry, now)) || room.players[0]
      if (next) {
        this.setHost(next)
      } else {
        room.host = null
      }
    }
  }

  setHost(next) {
    const room = this.room
    const holder = room.players.find(player => player.colour === 0)
    if (holder && holder !== next) {
      holder.colour = next.colour
    }
    next.colour = 0
    room.host = next.id
    room.countdown = null
    room.players.forEach(player => player.ready = false)
  }

  toLobby() {
    const room = this.room
    room.phase = "lobby"
    room.game = null
    room.countdown = null
    room.players.forEach(player => {
      player.ready = false
      player.loaded = false
    })
  }

  update() {
    const room = this.room
    if (!room) {
      return
    }
    const now = Date.now()
    for (const player of room.players) {
      if (!this.connected(player.id)) {
        player.droppedAt ??= now
      } else {
        player.droppedAt = null
      }
    }
    for (const player of room.players) {
      if (this.isLeft(player, now)) {
        player.leftAt ??= now
        player.ready = false
      } else {
        player.leftAt = null
      }
    }
    const hostPlayer = room.players.find(player => player.id === room.host)
    if (!hostPlayer || this.isLeft(hostPlayer, now)) {
      const next = room.players.find(player => !this.isLeft(player, now))
      if (next && next.id !== room.host) {
        this.setHost(next)
      }
    }
    if (room.players.some(player => !player.droppedAt)) {
      room.emptySince = null
    } else {
      room.emptySince ??= now
    }
    const active = this.active()
    if (!active.length) {
      return
    }
    this.checkForfeit(now)
    const playing = this.playing()
    if (room.countdown) {
      if (playing.every(player => player.ready)) {
        if (room.phase === "result") {
          room.countdown.endsAt = now
        } else if (room.countdown.endsAt - now > SHORT_COUNTDOWN_MS) {
          room.countdown = { endsAt: now + SHORT_COUNTDOWN_MS, ms: SHORT_COUNTDOWN_MS }
        }
      }
      if (now >= room.countdown.endsAt) {
        room.countdown = null
        this.advance(now)
      }
    }
    if (room.phase === "intro") {
      const hostActive = active.find(player => player.id === room.host)
      const loaded = playing.every(player => player.loaded) || (now - room.game.introAt >= INTRO_WAIT_MS && (!hostActive || hostActive.loaded))
      if (loaded) {
        room.phase = "round"
        room.game.startedAt = now
      }
    }
    if (room.phase === "round") {
      const results = room.game.results[room.game.index]
      if (playing.every(player => player.id in results) || now >= this.roundEnd()) {
        this.endRound()
      }
    }
  }

  endRound() {
    const room = this.room
    const results = room.game.results[room.game.index]
    room.players.forEach(player => {
      if (!(player.id in results)) {
        results[player.id] = null
      }
      player.ready = false
    })
    room.phase = "result"
    if (room.game.duel) {
      this.scoreDuel()
    }
  }

  scoreDuel() {
    const game = this.room.game
    const duel = game.duel
    const results = game.results[game.index]
    const [first, second] = duel.players
    const scores = { [first]: results[first]?.score || 0, [second]: results[second]?.score || 0 }
    const { heal, multiplier } = duelRound(game.index + 1)
    const leader = scores[first] > scores[second] ? first : scores[second] > scores[first] ? second : null
    const gap = Math.abs(scores[first] - scores[second])
    const health = Object.assign({}, duel.health)
    const changes = { [first]: 0, [second]: 0 }
    let target = null
    let change = 0
    if (leader && heal) {
      target = leader
      change = Math.min(gap, DUEL_HEALTH - health[leader])
      health[leader] += change
    } else if (leader) {
      target = leader === first ? second : first
      change = -gap * multiplier
      health[target] = Math.max(health[target] + change, 0)
    }
    if (target) {
      changes[target] = change
    }
    duel.players.filter(id => perfectScore(scores[id]) && health[id]).forEach(id => {
      const bonus = Math.min(DUEL_PERFECT_HEAL, DUEL_HEALTH - health[id])
      health[id] += bonus
      changes[id] += bonus
    })
    duel.health = health
    duel.rounds[game.index] = { scores, heal, multiplier, target, change, changes, health }
    if (!health[first] || !health[second]) {
      duel.winner = health[first] ? first : second
    }
  }

  checkForfeit(now) {
    const room = this.room
    const duel = room.game?.duel
    if (!duel || duel.winner || room.phase === "lobby") {
      return
    }
    const gone = duel.players.find(id => {
      const player = room.players.find(entry => entry.id === id)
      return !player || (player.droppedAt && now - player.droppedAt >= RECONNECT_GRACE_MS)
    })
    if (!gone) {
      return
    }
    duel.winner = duel.players.find(id => id !== gone)
    duel.forfeit = gone
    if (room.phase !== "result") {
      const results = room.game.results[room.game.index]
      room.players.forEach(player => {
        if (!(player.id in results)) {
          results[player.id] = null
        }
        player.ready = false
      })
      room.phase = "result"
    }
    room.countdown = null
  }

  advance(now) {
    const room = this.room
    if (room.phase === "lobby") {
      const { seed, time, count, duel } = room.settings
      const active = this.active()
      if (active.length < MIN_PLAYERS || (duel && active.length !== 2)) {
        return
      }
      room.game = { seed, time, count, index: 0, results: [{}], introAt: now, startedAt: null, cutoff: null, duel: duel ? { players: active.map(player => player.id), names: Object.fromEntries(active.map(player => [player.id, player.name])), colours: Object.fromEntries(active.map(player => [player.id, player.colour])), health: Object.fromEntries(active.map(player => [player.id, DUEL_HEALTH])), rounds: [], winner: null, forfeit: null } : null }
    } else if (room.phase === "result" && this.hasNext()) {
      room.game.index++
      room.game.results.push({})
      room.game.introAt = now
      room.game.startedAt = null
      room.game.cutoff = null
    } else {
      return
    }
    room.phase = "intro"
    room.players.forEach(player => {
      player.ready = false
      player.loaded = false
    })
  }

  roundEnd() {
    const game = this.room.game
    return Math.min(game.startedAt + game.time * 1000, game.cutoff ?? Infinity) + ROUND_GRACE_MS
  }

  nextWake() {
    const room = this.room
    const now = Date.now()
    const times = []
    if (room.countdown) {
      times.push(room.countdown.endsAt)
    }
    if (room.phase === "intro") {
      times.push(room.game.introAt + INTRO_WAIT_MS)
    }
    if (room.phase === "round") {
      times.push(this.roundEnd())
    }
    for (const player of room.players) {
      if (player.droppedAt) {
        times.push(player.droppedAt + RECONNECT_GRACE_MS)
      }
    }
    if (room.emptySince) {
      times.push(room.emptySince + EMPTY_CLEANUP_MS)
    }
    const next = times.filter(time => time > now)
    return next.length ? Math.min(...next) : null
  }

  publicState(id) {
    const room = this.room
    const game = room.game
    const shown = game ? game.results.slice(0, room.phase === "result" ? game.index + 1 : game.index) : []
    const current = game?.results[game.index] || {}
    const now = Date.now()
    return {
      type: "state",
      now,
      code: room.code,
      you: id,
      host: room.host,
      phase: room.phase,
      players: room.players.map(player => ({ id: player.id, name: player.name, colour: player.colour, ready: player.ready, connected: !player.droppedAt, away: player.away, left: this.isLeft(player, now), loaded: room.phase === "intro" && player.loaded, guessed: room.phase === "round" && player.id in current })),
      settings: room.settings,
      countdown: room.countdown,
      game: game && { seed: game.seed, time: game.time, count: game.count, index: game.index, startedAt: game.startedAt, cutoff: game.cutoff ?? null, results: shown, duel: game.duel ? Object.assign({}, game.duel, { rounds: game.duel.rounds.slice(0, shown.length) }) : null }
    }
  }

  async save() {
    if (!this.room) {
      return
    }
    for (const socket of this.ctx.getWebSockets()) {
      const id = socket.deserializeAttachment()?.id
      if (socket.readyState === OPEN && this.room.players.some(player => player.id === id)) {
        socket.send(JSON.stringify(this.publicState(id)))
      }
    }
    await this.ctx.storage.put("room", this.room)
    const wake = this.nextWake()
    if (wake) {
      await this.ctx.storage.setAlarm(wake)
    } else {
      await this.ctx.storage.deleteAlarm()
    }
  }

  async alarm() {
    if (!this.room) {
      return
    }
    this.update()
    if (this.room.emptySince && Date.now() - this.room.emptySince >= EMPTY_CLEANUP_MS) {
      this.room = null
      await this.ctx.storage.deleteAll()
      return
    }
    await this.save()
  }

  async webSocketClose(socket) {
    if (!this.room) {
      return
    }
    try {
      socket.close()
    } catch {}
    this.update()
    await this.save()
  }

  async webSocketError(socket) {
    await this.webSocketClose(socket)
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin")
    if (origin && origin !== SITE && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return new Response("Forbidden", { status: 403 })
    }
    const code = cleanCode(new URL(request.url).pathname.match(/^\/party\/([^/]+)$/)?.[1])
    if (!code) {
      return new Response("Not found", { status: 404 })
    }
    return env.PARTY.get(env.PARTY.idFromName(code)).fetch(request)
  }
}

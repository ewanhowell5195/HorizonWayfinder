<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue"
import { distanceLabel } from "../lib/game.js"
import { PARTY_COLOURS, party } from "../lib/party.js"

const props = defineProps({ state: Object, round: Number, controls: String })
const emit = defineEmits(["ready", "start", "cancel", "lobby"])

const now = ref(Date.now())
let ticker = 0

const results = computed(() => props.state?.game?.results || [])
const isHost = computed(() => props.state?.host === props.state?.you)
const you = computed(() => props.state?.players.find(player => player.id === props.state.you) || null)
const rows = computed(() => (props.state?.players || []).map(player => {
  const entry = Number.isInteger(props.round) ? results.value[props.round]?.[player.id] : null
  const total = results.value.reduce((sum, round) => sum + (round[player.id]?.score || 0), 0)
  return { player, entry, total, detail: entry ? distanceLabel(entry) : Number.isInteger(props.round) ? "No guess" : "" }
}).sort((a, b) => b.total - a.total))
const countdown = computed(() => props.state?.countdown ? Math.min(Math.max(Math.ceil((props.state.countdown.endsAt - now.value - party.offset) / 1000), 0), props.state.countdown.ms / 1000) : null)
const waitingOn = computed(() => (props.state?.players || []).filter(player => player.id !== props.state.host && !player.left && !player.ready).length)

watch(() => Boolean(props.state?.countdown), running => {
  clearInterval(ticker)
  if (running) {
    now.value = Date.now()
    ticker = setInterval(() => now.value = Date.now(), 250)
  }
}, { immediate: true })

onBeforeUnmount(() => clearInterval(ticker))
</script>

<template>
  <div class="party-board panel">
    <ol class="standings">
      <li v-for="(row, n) in rows" :key="row.player.id" :class="{ you: row.player.id === state.you, away: !row.player.connected || row.player.left }" :style="{ '--party': PARTY_COLOURS[row.player.colour] }">
        <span class="place">{{ n + 1 }}</span>
        <i class="swatch"></i>
        <span class="who"><strong>{{ row.player.name }}</strong><small v-if="row.detail">{{ row.detail }}</small></span>
        <span v-if="row.entry" class="round">+{{ row.entry.score.toLocaleString() }}</span>
        <strong class="total">{{ row.total.toLocaleString() }}</strong>
        <span v-if="controls === 'ready' && row.player.ready" class="tick" title="Ready">&#10003;</span>
      </li>
    </ol>
    <div v-if="controls === 'ready'" class="controls">
      <template v-if="isHost">
        <button v-if="!state.countdown" type="button" @click="emit('start')">Next round</button>
        <button v-else class="secondary" type="button" @click="emit('cancel')">Cancel</button>
      </template>
      <button v-else type="button" :class="{ secondary: you?.ready }" :disabled="Boolean(state.countdown && you?.ready)" @click="emit('ready', !you?.ready)"><template v-if="you?.ready">Ready<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5" /></svg></template><template v-else>I'm ready</template></button>
      <span class="meta">{{ countdown !== null ? `Next round in ${countdown}` : isHost ? (waitingOn ? `${waitingOn} not ready yet` : "Everyone is ready") : "Waiting for the host" }}</span>
    </div>
    <div v-else-if="controls === 'lobby'" class="controls">
      <button type="button" :disabled="!isHost && state.phase !== 'lobby'" @click="emit('lobby')">Back to party</button>
      <span class="meta">{{ state.phase === "lobby" ? (countdown !== null ? `Next game in ${countdown}` : "The party is in the lobby") : isHost ? "" : "Waiting for the host" }}</span>
    </div>
  </div>
</template>

<style scoped>
.party-board {
  display: grid;
  gap: 12px;
  width: min(320px, calc(100vw - 24px));
  padding: 12px;
  pointer-events: auto;
}

.standings {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.standings li {
  display: grid;
  grid-template-columns: 14px 10px minmax(0, 1fr) auto auto auto;
  align-items: center;
  column-gap: 8px;
  padding: 6px 8px;
  border: 1px solid transparent;
}

.standings li.you {
  border-color: var(--party);
}

.standings li.away {
  opacity: 0.55;
}

.place {
  font-size: 12px;
  color: var(--muted);
}

.swatch {
  width: 10px;
  height: 10px;
  background: var(--party);
  border-radius: 50%;
}

.who {
  display: grid;
  min-width: 0;
}

.who strong {
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.who small {
  font-size: 11px;
  color: var(--muted);
}

.round {
  font-size: 12px;
  color: var(--accent);
}

.total {
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}

.tick {
  font-size: 13px;
  color: var(--accent);
}

.controls {
  display: flex;
  align-items: center;
  gap: 12px;
}

.controls button {
  padding: 8px 14px;
  font-size: 13px;
  white-space: nowrap;
}

.meta {
  font-size: 12px;
  color: var(--muted);
}

.tick {
  width: 14px;
  height: 14px;
  margin: 0 0 -2px 8px;
  fill: none;
  stroke: var(--accent);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>

<script setup>
  import { computed } from "vue"
  import { distanceLabel } from "../lib/game.js"
  import { PARTY_COLOURS, usePartyStatus } from "../lib/party.js"

  const props = defineProps({ state: Object, round: Number, ticks: Boolean, focused: String })
  const emit = defineEmits(["focus"])

  const results = computed(() => props.state?.game?.results || [])
  const rows = computed(() => (props.state?.players || []).map(player => {
    const entry = Number.isInteger(props.round) ? results.value[props.round]?.[player.id] : null
    const total = results.value.reduce((sum, round) => sum + (round[player.id]?.score || 0), 0)
    const guessed = Number.isInteger(props.round) ? Boolean(entry?.guess) : results.value.some(round => round[player.id]?.guess)
    return { player, entry, total, detail: entry ? distanceLabel(entry) : Number.isInteger(props.round) ? "No guess" : "", focusable: guessed || player.id === props.state.you }
  }).sort((a, b) => b.total - a.total))
  const focusedId = computed(() => props.focused || props.state?.you)
  const status = usePartyStatus(() => props.state, () => props.ticks)
</script>

<template>
  <div class="party-board panel">
    <p v-if="status" class="status">{{ status }}</p>
    <ol class="standings">
      <li v-for="(row, n) in rows" :key="row.player.id" :class="{ focused: row.player.id === focusedId, away: !row.player.connected || row.player.left, focusable: row.focusable }" :style="{ '--party': PARTY_COLOURS[row.player.colour] }" :title="row.focusable ? `Show ${row.player.id === state.you ? 'your' : `${row.player.name}'s`} guesses on the map` : null" @click="row.focusable && emit('focus', row.player.id)">
        <span class="place">{{ n + 1 }}</span>
        <i class="swatch"></i>
        <span class="who"><strong>{{ row.player.name }}<span v-if="row.player.id === state.you" class="me"> (you)</span></strong><small v-if="row.detail">{{ row.detail }}</small></span>
        <span v-if="row.entry" class="round">+{{ row.entry.score.toLocaleString() }}</span>
        <strong class="total">{{ row.total.toLocaleString() }}</strong>
        <svg v-if="ticks && row.player.ready" class="tick" viewBox="0 0 24 24" aria-label="Ready"><path d="m4 12.5 5 5L20 6.5" /></svg>
      </li>
    </ol>
  </div>
</template>

<style scoped>
  .party-board {
    position: relative;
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
    user-select: none;
    transition: background 0.2s ease;
  }

  .standings li.focusable {
    cursor: pointer;
  }

  .standings li.focusable:not(.focused):hover {
    background: rgba(255, 255, 255, 0.06);
  }

  .standings li.focused {
    border-color: var(--party);
    background: color-mix(in srgb, var(--party) 14%, transparent);
  }

  .me {
    font-weight: 400;
    color: var(--muted);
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

  .status {
    display: none;
    position: absolute;
    left: 0;
    right: 0;
    bottom: calc(100% + 12px);
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.2em;
    text-align: center;
    text-transform: uppercase;
    color: rgba(232, 234, 237, 0.85);
    text-shadow: 0 1px 8px rgba(0, 0, 0, 0.8);
  }

  @media (max-width: 899px) {
    .status {
      display: block;
    }
  }

  .tick {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>

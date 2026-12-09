<script setup>
  import { computed } from "vue"
  import { MAX_POINTS, distanceLabel } from "../lib/game.js"
  import { PARTY_COLOURS, usePartyStatus } from "../lib/party.js"

  const props = defineProps({ state: Object, round: Number, ticks: Boolean, focused: String, progress: { type: Number, default: 1 } })
  const emit = defineEmits(["focus"])

  const entering = props.progress < 1
  const results = computed(() => props.state?.game?.results || [])
  const inRound = computed(() => Number.isInteger(props.round))
  const settled = computed(() => props.progress >= 1)
  const rows = computed(() => (props.state?.players || []).map(player => {
    const entry = inRound.value ? results.value[props.round]?.[player.id] : null
    const total = results.value.reduce((sum, round) => sum + (round[player.id]?.score || 0), 0)
    const score = entry?.score || 0
    const gained = Math.round(score * props.progress)
    const guessed = inRound.value ? Boolean(entry?.guess) : results.value.some(round => round[player.id]?.guess)
    return { player, entry, score, gained, before: total - score, total, shown: total - score + gained, detail: entry ? distanceLabel(entry) : inRound.value ? "No guess" : "", perfect: score >= MAX_POINTS, focusable: guessed || player.id === props.state.you }
  }))
  const earlier = computed(() => rows.value.slice().sort((a, b) => b.before - a.before).map(row => row.player.id))
  const ordered = computed(() => rows.value.slice().sort((a, b) => settled.value ? b.total - a.total : b.before - a.before).map((row, n) => Object.assign({ place: n + 1, moved: inRound.value && props.round > 0 && settled.value ? earlier.value.indexOf(row.player.id) - n : 0 }, row)))
  const heading = computed(() => inRound.value ? `Round ${props.round + 1}${props.state?.game?.count ? ` of ${props.state.game.count}` : ""}` : "Final standings")
  const focusedId = computed(() => props.focused || props.state?.you)
  const status = usePartyStatus(() => props.state, () => props.ticks)

  function bar(row) {
    return `${row.gained / MAX_POINTS * 100}%`
  }
</script>

<template>
  <div class="party-board panel" :class="{ entering, round: inRound }">
    <p v-if="status" class="status">{{ status }}</p>
    <header>
      <span class="caps">{{ heading }}</span>
      <span v-if="inRound" class="caps label">Standings</span>
    </header>
    <TransitionGroup tag="ol" name="rank" class="standings">
      <li v-for="(row, n) in ordered" :key="row.player.id" :class="{ focused: row.player.id === focusedId, away: !row.player.connected || row.player.left, focusable: row.focusable, leader: row.place === 1 && row.shown > 0, perfect: row.perfect && settled }" :style="{ '--party': PARTY_COLOURS[row.player.colour], '--n': n }" :title="row.focusable ? `Show ${row.player.id === state.you ? 'your' : `${row.player.name}'s`} guesses on the map` : null" @click="row.focusable && emit('focus', row.player.id)">
        <span class="place">{{ row.place }}</span>
        <span class="who">
          <strong><i class="swatch"></i>{{ row.player.name }}<span v-if="row.player.id === state.you" class="me"> (you)</span></strong>
          <small v-if="row.detail">{{ row.detail }}</small>
        </span>
        <span class="totals">
          <strong class="total">{{ row.shown.toLocaleString() }}</strong>
          <span v-if="row.moved" class="moved" :class="row.moved > 0 ? 'up' : 'down'" :aria-label="row.moved > 0 ? `Up ${row.moved}` : `Down ${-row.moved}`"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>{{ Math.abs(row.moved) }}</span>
          <svg v-if="ticks && row.player.ready" class="tick" viewBox="0 0 24 24" aria-label="Ready"><path d="m4 12.5 5 5L20 6.5" /></svg>
        </span>
        <span v-if="inRound" class="gain">
          <span class="bar"><i :style="{ width: bar(row) }"></i></span>
          <span class="plus">+{{ row.gained.toLocaleString() }}</span>
        </span>
      </li>
    </TransitionGroup>
  </div>
</template>

<style scoped>
  .party-board {
    position: relative;
    display: grid;
    gap: 10px;
    width: min(320px, calc(100vw - 24px));
    padding: 12px;
    pointer-events: auto;
  }

  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 0 4px;
    font-size: 15px;
  }

  header .label {
    font-size: 13px;
    color: var(--muted);
  }

  .standings {
    position: relative;
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .standings li {
    position: relative;
    display: grid;
    grid-template-columns: 26px minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 10px;
    row-gap: 6px;
    padding: 8px 10px 8px 8px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid transparent;
    user-select: none;
    transition: background 0.2s ease, border-color 0.2s ease;
  }

  .standings li::before {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 3px;
    background: var(--party);
  }

  .entering .standings li {
    animation: row-in 0.45s cubic-bezier(0.2, 0.7, 0.2, 1) calc(0.25s + var(--n) * 0.08s) backwards;
  }

  @keyframes row-in {
    from {
      opacity: 0;
      translate: -16px 0;
    }
  }

  .rank-move {
    transition: transform 0.6s cubic-bezier(0.65, 0, 0.35, 1);
  }

  .standings li.focusable {
    cursor: pointer;
  }

  .standings li.focusable:not(.focused):hover {
    background: rgba(255, 255, 255, 0.08);
  }

  .standings li.focused {
    border-color: var(--party);
    background: color-mix(in srgb, var(--party) 14%, transparent);
  }

  .standings li.away {
    opacity: 0.55;
  }

  .place {
    grid-row: span 2;
    align-self: start;
    font-family: var(--font-display);
    font-size: 26px;
    line-height: 1;
    text-align: center;
    color: var(--muted);
    transition: color 0.3s ease;
  }

  .party-board:not(.round) .place {
    grid-row: auto;
    align-self: center;
  }

  .standings li.leader .place {
    color: var(--accent);
  }

  .who {
    display: grid;
    min-width: 0;
  }

  .who strong {
    display: flex;
    align-items: center;
    gap: 7px;
    overflow: hidden;
    font-size: 14px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .swatch {
    flex: none;
    width: 8px;
    height: 8px;
    background: var(--party);
    border-radius: 50%;
  }

  .me {
    font-weight: 400;
    color: var(--muted);
  }

  .who small {
    padding-left: 15px;
    font-size: 11px;
    color: var(--muted);
  }

  .totals {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .total {
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 400;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }

  .moved {
    display: flex;
    align-items: center;
    font-size: 11px;
    font-weight: 600;
    animation: arrive 0.4s ease 0.3s backwards;
  }

  .moved svg {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .moved.up {
    color: #62d26f;
  }

  .moved.down {
    color: #ef5b5b;
  }

  .moved.down svg {
    rotate: 180deg;
  }

  @keyframes arrive {
    from {
      opacity: 0;
      translate: 0 4px;
    }
  }

  .gain {
    grid-column: 2 / -1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 10px;
  }

  .bar {
    position: relative;
    height: 6px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.08);
  }

  .bar i {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    background: var(--party);
  }

  .plus {
    min-width: 50px;
    font-size: 13px;
    font-weight: 600;
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: var(--accent);
  }

  .standings li.perfect .plus {
    text-shadow: 0 0 10px rgba(242, 165, 65, 0.8);
  }

  .standings li.perfect .bar {
    box-shadow: 0 0 8px rgba(242, 165, 65, 0.6);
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

    .standings li {
      grid-template-columns: 22px minmax(0, 1fr) auto auto;
      padding: 7px 10px 9px 8px;
    }

    .place {
      grid-row: 1;
      align-self: center;
      font-size: 22px;
    }

    .gain {
      display: contents;
    }

    .bar {
      position: absolute;
      left: 3px;
      right: 0;
      bottom: 0;
      height: 3px;
    }

    .plus {
      grid-row: 1;
      grid-column: 3;
      min-width: 0;
    }

    .totals {
      grid-row: 1;
      grid-column: 4;
    }

    .total {
      font-size: 20px;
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

<script setup>
  import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
  import { distanceLabel } from "../lib/game.js"
  import { PARTY_COLOURS, usePartyStatus } from "../lib/party.js"
  import { DUEL_HEALTH, duelRound } from "../lib/partyRules.js"

  // REVEAL_COUNT_DELAY_MS plus REVEAL_COUNT_MS in App.vue
  const DRAIN_DELAY_MS = 2600
  const DOCK_DELAY_MS = 4100
  const DOCK_MS = 700

  const props = defineProps({ state: Object, duel: Object, round: Number, ticks: Boolean, focused: String, animate: Boolean, skipped: Boolean })
  const emit = defineEmits(["focus", "docked"])

  const root = ref(null)
  const drained = ref(!props.animate)
  const centred = ref(props.animate)
  const moved = ref(false)
  let timers = []

  const outcome = computed(() => props.duel?.rounds[props.round] || null)
  const before = computed(() => {
    for (let n = props.round - 1; n >= 0; n--) {
      if (props.duel.rounds[n]) {
        return props.duel.rounds[n].health
      }
    }
    return Object.fromEntries(props.duel.players.map(id => [id, DUEL_HEALTH]))
  })
  const rows = computed(() => props.duel.players.map(id => {
    const player = props.state.players.find(entry => entry.id === id)
    const entry = props.state.game?.results[props.round]?.[id] || null
    const after = outcome.value?.health[id] ?? props.duel.health[id]
    const change = outcome.value?.changes ? outcome.value.changes[id] : outcome.value?.target === id ? outcome.value.change : 0
    return { id, player, you: id === props.state.you, entry, score: outcome.value?.scores[id] ?? entry?.score ?? 0, detail: entry ? distanceLabel(entry) : "No guess", before: before.value[id], after, change, focusable: Boolean(entry?.guess) || id === props.state.you }
  }).sort((a, b) => b.you - a.you))
  const kind = computed(() => duelRound(props.round + 1))
  const winner = computed(() => rows.value.find(row => row.id === props.duel.winner) || null)
  const nextRound = computed(() => duelRound(props.round + 2))
  const focusedId = computed(() => props.focused || props.state.you)
  const status = usePartyStatus(() => props.state, () => props.ticks)

  function width(health) {
    return `${Math.max(health, 0) / DUEL_HEALTH * 100}%`
  }

  async function dock() {
    const items = Array.from(root.value.querySelectorAll(".fighters li"))
    const before = items.map(item => item.getBoundingClientRect())
    centred.value = false
    moved.value = true
    await nextTick()
    items.forEach((item, n) => {
      const after = item.getBoundingClientRect()
      item.animate([{ translate: `${before[n].left - after.left}px ${before[n].top - after.top}px` }, { translate: "0 0" }], { duration: DOCK_MS, easing: "cubic-bezier(0.65, 0, 0.35, 1)" })
    })
    emit("docked")
  }

  function snap() {
    timers.forEach(clearTimeout)
    timers = []
    drained.value = true
    if (centred.value) {
      centred.value = false
      nextTick(() => emit("docked"))
    }
  }

  watch(() => props.skipped, skipped => skipped && snap())

  onMounted(() => {
    if (props.skipped) {
      snap()
    } else if (props.animate) {
      timers = [setTimeout(() => drained.value = true, DRAIN_DELAY_MS), setTimeout(dock, DOCK_DELAY_MS)]
    }
  })

  onBeforeUnmount(() => timers.forEach(clearTimeout))
</script>

<template>
  <div ref="root" class="duel-board panel" :class="{ drained, centred, moved }">
    <p v-if="status" class="status">{{ status }}</p>
    <header>
      <strong class="caps">Round {{ round + 1 }}</strong>
      <span class="kind" :class="{ heal: kind.heal }">{{ kind.heal ? "Healing round" : `×${kind.multiplier} damage` }}</span>
    </header>
    <ol class="fighters">
      <li v-for="row in rows" :key="row.id" :class="{ focused: row.id === focusedId, focusable: row.focusable, hit: row.change < 0, healed: row.change > 0, out: drained && !row.after }" :style="{ '--party': PARTY_COLOURS[row.player?.colour ?? 0] }" :title="row.focusable ? `Show ${row.you ? 'your' : `${row.player?.name}'s`} guess on the map` : null" @click="row.focusable && emit('focus', row.id)">
        <div class="who">
          <i class="swatch"></i>
          <strong>{{ row.player?.name || "Player" }}<span v-if="row.you" class="me"> (you)</span></strong>
          <span class="score">{{ row.score.toLocaleString() }}</span>
          <svg v-if="ticks && row.player?.ready" class="tick" viewBox="0 0 24 24" aria-label="Ready"><path d="m4 12.5 5 5L20 6.5" /></svg>
        </div>
        <small class="detail">{{ row.detail }}</small>
        <div class="health">
          <div class="bar">
            <i class="ghost" :style="{ width: width(Math.max(row.before, row.after)) }"></i>
            <i class="fill" :style="{ width: width(drained ? row.after : row.before) }"></i>
          </div>
          <span class="value">{{ (drained ? row.after : row.before).toLocaleString() }}</span>
          <span v-if="row.change" class="change">{{ row.change > 0 ? "+" : "" }}{{ row.change.toLocaleString() }}</span>
        </div>
      </li>
    </ol>
    <p class="next">
      <template v-if="winner">{{ winner.you ? "You win the duel" : `${winner.player?.name || "Your opponent"} wins the duel` }}</template>
      <template v-else-if="nextRound.heal">Next round heals the better guess</template>
      <template v-else>Next round: ×{{ nextRound.multiplier }} damage</template>
    </p>
  </div>
</template>

<style scoped>
  .duel-board {
    --fighter: 296px;
    position: relative;
    display: grid;
    gap: 12px;
    width: min(320px, calc(100vw - 24px));
    padding: 12px;
    pointer-events: auto;
  }

  /* CARD_TOP, CARD_WIDTH and VISIBLE_BOTTOM in ScoreReveal.vue */
  .duel-board.panel.centred {
    position: fixed;
    top: max(50%, calc(20px + min(770px, 92vw) * 297 / 770 + 24px));
    bottom: auto;
    left: 50%;
    width: auto;
    padding: 0;
    translate: -50% 0;
    background: none;
    border-color: transparent;
    backdrop-filter: none;
  }

  .centred header, .centred .next, .centred .status {
    display: none;
  }

  .centred .fighters {
    grid-template-columns: repeat(2, var(--fighter));
    gap: 16px;
  }

  .centred .fighters li {
    background: var(--panel);
    border-color: var(--border);
    backdrop-filter: blur(8px);
  }

  .duel-board.moved {
    animation: backing 0.5s ease 0.2s both;
  }

  .moved header, .moved .next, .moved .status {
    animation: arrive 0.4s ease 0.45s both;
  }

  .moved .fighters li {
    animation: landing 0.7s ease-in both;
  }

  @keyframes landing {
    from, 60% {
      background-color: var(--panel);
      border-color: var(--border);
    }
  }

  @keyframes backing {
    from {
      background-color: transparent;
      border-color: transparent;
      backdrop-filter: blur(0);
    }
  }

  @keyframes arrive {
    from {
      opacity: 0;
      translate: 0 6px;
    }
  }

  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 0 4px;
  }

  header strong {
    font-size: 15px;
  }

  .kind {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--accent);
  }

  .kind.heal {
    color: #62d26f;
  }

  .fighters {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .fighters li {
    display: grid;
    gap: 4px;
    padding: 8px;
    border: 1px solid transparent;
    user-select: none;
    transition: background 0.2s ease, opacity 0.4s ease;
  }

  .fighters li.focusable {
    cursor: pointer;
  }

  .fighters li.focusable:not(.focused):hover {
    background: rgba(255, 255, 255, 0.06);
  }

  .duel-board:not(.centred) .fighters li.focused {
    border-color: var(--party);
    background: color-mix(in srgb, var(--party) 14%, transparent);
  }

  .fighters li.out {
    opacity: 0.6;
  }

  .drained.centred .fighters li.hit {
    animation: shake 0.5s ease-out;
  }

  .drained.centred .fighters li.healed {
    animation: mend 0.9s ease-out;
  }

  @keyframes shake {
    15% {
      transform: translateX(-7px);
    }

    30% {
      transform: translateX(6px);
    }

    45% {
      transform: translateX(-4px);
    }

    60% {
      transform: translateX(3px);
    }

    75% {
      transform: translateX(-1px);
    }
  }

  @keyframes mend {
    30% {
      box-shadow: 0 0 0 1px #62d26f, 0 0 18px rgba(98, 210, 111, 0.45);
    }
  }

  .who {
    display: grid;
    grid-template-columns: 10px minmax(0, 1fr) auto auto;
    align-items: center;
    column-gap: 8px;
  }

  .swatch {
    width: 10px;
    height: 10px;
    background: var(--party);
    border-radius: 50%;
  }

  .who strong {
    overflow: hidden;
    font-size: 14px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .me {
    font-weight: 400;
    color: var(--muted);
  }

  .score {
    font-size: 15px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .detail {
    padding-left: 18px;
    font-size: 11px;
    color: var(--muted);
  }

  .health {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    column-gap: 8px;
  }

  .bar {
    position: relative;
    height: 8px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.08);
  }

  .bar i {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
  }

  .ghost {
    background: rgba(255, 255, 255, 0.35);
  }

  .fill {
    background: var(--party);
    transition: width 0.9s cubic-bezier(0.65, 0, 0.35, 1);
  }

  .value {
    min-width: 42px;
    font-size: 13px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .change {
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    opacity: 0;
    transition: opacity 0.3s ease;
  }

  .drained .change {
    opacity: 1;
  }

  li.hit .change {
    color: #ef5b5b;
  }

  li.healed .change {
    color: #62d26f;
  }

  .next {
    margin: 0;
    padding: 0 4px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--muted);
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

    .duel-board {
      --fighter: calc((92vw - 16px) / 2);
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

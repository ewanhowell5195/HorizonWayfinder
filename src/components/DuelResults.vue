<script setup>
  import { computed, onMounted, ref } from "vue"
  import { distanceLabel } from "../lib/game.js"
  import { DUEL_HEAL_ROUND, DUEL_HEALTH } from "../lib/partyRules.js"

  const GRAPH_WIDTH = 320
  const GRAPH_HEIGHT = 120
  const GRAPH_PAD = 6

  const props = defineProps({ duel: Object, players: Array, results: Array, share: String, focused: Number })
  const emit = defineEmits(["view", "settled"])

  const root = ref(null)
  const copied = ref(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(props.share)
      copied.value = true
      setTimeout(() => copied.value = false, 1600)
    } catch (error) {
      console.warn(error)
    }
  }

  const fighters = computed(() => props.duel.players.map(id => props.players.find(player => player.id === id)).filter(Boolean).sort((a, b) => b.you - a.you))
  const winner = computed(() => fighters.value.find(player => player.id === props.duel.winner) || null)
  const quitter = computed(() => props.duel.forfeit ? fighters.value.find(player => player.id === props.duel.forfeit) : null)
  const played = computed(() => props.duel.rounds.length)
  const title = computed(() => winner.value ? winner.value.you ? "You win" : `${winner.value.name} wins` : "Duel over")
  const subtitle = computed(() => {
    const rounds = `${played.value} ${played.value === 1 ? "round" : "rounds"}`
    return quitter.value ? `${quitter.value.you ? "You" : quitter.value.name} left after ${rounds}` : `Won in ${rounds}`
  })

  function healthAt(id, n) {
    for (let k = n - 1; k >= 0; k--) {
      if (props.duel.rounds[k]) {
        return props.duel.rounds[k].health[id]
      }
    }
    return DUEL_HEALTH
  }

  function x(n) {
    return GRAPH_PAD + n / Math.max(played.value, 1) * (GRAPH_WIDTH - GRAPH_PAD * 2)
  }

  function y(health) {
    return GRAPH_PAD + (1 - health / DUEL_HEALTH) * (GRAPH_HEIGHT - GRAPH_PAD * 2)
  }

  function rowDetail(n, id) {
    const entry = props.results?.[n]?.[id]
    return entry ? distanceLabel(entry) : "No guess"
  }

  const lines = computed(() => fighters.value.map(player => ({ player, points: Array.from({ length: played.value + 1 }, (_, n) => `${x(n).toFixed(1)},${y(healthAt(player.id, n)).toFixed(1)}`).join(" ") })))
  const rows = computed(() => props.duel.rounds.map((outcome, n) => {
    const changes = fighters.value.map(player => ({ player, change: outcome?.changes ? outcome.changes[player.id] : outcome?.target === player.id ? outcome.change : 0 })).filter(item => item.change)
    return { n, outcome, scores: fighters.value.map(player => ({ player, score: outcome?.scores[player.id] ?? 0, detail: rowDetail(n, player.id) })), changes }
  }))

  function room() {
    const box = root.value.getBoundingClientRect()
    return innerWidth >= 900 ? { left: box.right + 24 } : { inset: innerHeight - box.top + 24 }
  }

  onMounted(() => emit("settled"))

  defineExpose({ room })
</script>

<template>
  <div ref="root" class="duel-results panel">
    <p class="eyebrow">Duel</p>
    <h2 :style="{ color: winner?.colour }">{{ title }}</h2>
    <p class="sub">{{ subtitle }}</p>
    <svg class="graph" :viewBox="`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`" role="img" aria-label="Health over the duel">
      <line class="axis" :x1="GRAPH_PAD" :x2="GRAPH_WIDTH - GRAPH_PAD" :y1="y(0)" :y2="y(0)" />
      <line v-if="played >= DUEL_HEAL_ROUND" class="heal" :x1="x(DUEL_HEAL_ROUND)" :x2="x(DUEL_HEAL_ROUND)" :y1="GRAPH_PAD" :y2="y(0)" />
      <polyline v-for="line in lines" :key="line.player.id" :points="line.points" :stroke="line.player.colour" />
    </svg>
    <div class="legend">
      <span v-for="player in fighters" :key="player.id" :style="{ '--party': player.colour }"><i class="swatch"></i>{{ player.you ? "You" : player.name }}<strong>{{ (duel.health[player.id] ?? 0).toLocaleString() }}</strong></span>
    </div>
    <ol class="rounds">
      <li v-for="row in rows" :key="row.n" :class="{ active: row.n === focused }">
        <button type="button" :title="`Show round ${row.n + 1} on the map`" @click="emit('view', row.n)">
          <span class="number">{{ row.n + 1 }}</span>
          <span class="scores"><span v-for="score in row.scores" :key="score.player.id" class="score"><strong :style="{ color: score.player.colour }">{{ score.score.toLocaleString() }}</strong><small>{{ score.detail }}</small></span></span>
          <span v-if="row.changes.length" class="changes"><span v-for="item in row.changes" :key="item.player.id" class="change" :class="{ healed: item.change > 0 }" :style="{ '--party': item.player.colour }"><i class="swatch"></i>{{ item.change > 0 ? "+" : "" }}{{ item.change.toLocaleString() }}</span></span>
          <span v-else class="change none">No damage</span>
        </button>
      </li>
    </ol>
    <button v-if="share" class="share secondary" :class="{ copied }" type="button" :title="share" @click="copy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>{{ copied ? "Copied" : "Share results" }}</button>
    <div class="actions button-row bright">
      <slot />
    </div>
  </div>
</template>

<style scoped>
  .duel-results {
    position: fixed;
    z-index: 6;
    left: max(24px, 4vw);
    top: 50%;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: min(360px, calc(100vw - 32px));
    max-height: calc(100vh - 140px);
    padding: 18px;
    translate: 0 -50%;
  }

  .duel-results > * {
    flex: none;
  }

  .eyebrow {
    margin: 0;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 44px;
    font-weight: 400;
    line-height: 1;
    text-transform: uppercase;
  }

  .sub {
    margin: 0;
    font-size: 13px;
    color: var(--muted);
  }

  .graph {
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .graph polyline {
    fill: none;
    stroke-width: 2.5;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .axis {
    stroke: rgba(255, 255, 255, 0.15);
  }

  .graph .heal {
    stroke: #62d26f;
    stroke-dasharray: 3 4;
    opacity: 0.6;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
    font-size: 13px;
  }

  .legend span {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .legend strong {
    font-variant-numeric: tabular-nums;
  }

  .swatch {
    width: 9px;
    height: 9px;
    background: var(--party);
    border-radius: 50%;
  }

  .duel-results > .rounds {
    flex: 0 1 auto;
    min-height: 96px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .rounds {
    display: grid;
    align-content: start;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .share {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 8px 10px;
    font-size: 12px;
    color: var(--text);
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.18);
    user-select: none;
    transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
  }

  .share svg {
    flex: none;
    width: 15px;
    height: 15px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .share:hover, .share.copied {
    color: var(--accent);
    background: rgba(242, 165, 65, 0.12);
    border-color: rgba(242, 165, 65, 0.6);
    filter: none;
  }

  .rounds button {
    display: grid;
    grid-template-columns: 22px minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 6px 10px;
    font-size: 13px;
    text-align: left;
    text-transform: none;
    letter-spacing: normal;
    color: var(--text);
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid transparent;
    user-select: none;
  }

  .rounds button:hover {
    background: rgba(255, 255, 255, 0.1);
    filter: none;
  }

  .rounds li.active button {
    border-color: var(--accent);
  }

  .number {
    color: var(--muted);
  }

  .scores {
    display: flex;
    gap: 16px;
    font-variant-numeric: tabular-nums;
  }

  .score {
    display: grid;
    gap: 1px;
  }

  .score strong {
    font-weight: 400;
  }

  .score small {
    font-size: 11px;
    color: var(--muted);
  }

  .changes {
    display: grid;
    justify-items: end;
    gap: 2px;
  }

  .change {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: #ef5b5b;
  }

  .change.healed {
    color: #62d26f;
  }

  .change.none {
    font-weight: 400;
    color: var(--muted);
  }

  .actions {
    margin-top: 2px;
  }

  @media (max-width: 899px) {
    .duel-results {
      left: 50%;
      top: auto;
      bottom: 16px;
      max-height: 55vh;
      translate: -50% 0;
    }

    h2 {
      font-size: 34px;
    }
  }
</style>

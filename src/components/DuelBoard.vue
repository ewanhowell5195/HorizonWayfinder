<script setup>
  import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue"
  import { distanceLabel } from "../lib/game.js"
  import { PARTY_COLOURS, usePartyStatus } from "../lib/party.js"
  import { DUEL_HEALTH, duelRound } from "../lib/partyRules.js"

  // REVEAL_COUNT_DELAY_MS plus REVEAL_COUNT_MS in App.vue
  const DRAIN_DELAY_MS = 2600
  // the .fill width transition
  const DRAIN_MS = 900
  const DOCK_DELAY_MS = 4600
  const DOCK_MS = 700
  const SEGMENT = 1000

  const props = defineProps({ state: Object, duel: Object, round: Number, ticks: Boolean, focused: String, animate: Boolean, skipped: Boolean, progress: { type: Number, default: 1 } })
  const emit = defineEmits(["focus", "docked"])

  const root = ref(null)
  const drained = ref(!props.animate)
  const centred = ref(props.animate)
  const moved = ref(false)
  const counted = reactive({})
  let timers = []
  let frame = 0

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
  const settled = computed(() => props.progress >= 1)
  const leader = computed(() => {
    const [first, second] = rows.value
    return !second || first.score === second.score ? null : first.score > second.score ? first.id : second.id
  })
  const kind = computed(() => duelRound(props.round + 1))
  const winner = computed(() => rows.value.find(row => row.id === props.duel.winner) || null)
  const nextRound = computed(() => duelRound(props.round + 2))
  const focusedId = computed(() => props.focused || props.state.you)
  const status = usePartyStatus(() => props.state, () => props.ticks)

  function width(health) {
    return `${Math.max(health, 0) / DUEL_HEALTH * 100}%`
  }

  function health(row) {
    return counted[row.id] ?? (drained.value ? row.after : row.before)
  }

  function countHealth() {
    const start = performance.now()
    function tick(now) {
      const t = Math.min((now - start) / DRAIN_MS, 1)
      const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
      rows.value.forEach(row => counted[row.id] = Math.round(row.before + (row.after - row.before) * eased))
      if (t < 1) {
        frame = requestAnimationFrame(tick)
      }
    }
    frame = requestAnimationFrame(tick)
  }

  function drain() {
    drained.value = true
    countHealth()
  }

  async function dock() {
    const items = Array.from(root.value.querySelectorAll(".fighters li"))
    const start = items.map(item => item.getBoundingClientRect())
    centred.value = false
    moved.value = true
    await nextTick()
    items.forEach((item, n) => {
      const end = item.getBoundingClientRect()
      item.animate([{ translate: `${start[n].left - end.left}px ${start[n].top - end.top}px` }, { translate: "0 0" }], { duration: DOCK_MS, easing: "cubic-bezier(0.65, 0, 0.35, 1)" })
    })
    emit("docked")
  }

  function snap() {
    timers.forEach(clearTimeout)
    timers = []
    cancelAnimationFrame(frame)
    Object.keys(counted).forEach(id => delete counted[id])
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
      timers = [setTimeout(drain, DRAIN_DELAY_MS), setTimeout(dock, DOCK_DELAY_MS)]
    }
  })

  onBeforeUnmount(() => {
    timers.forEach(clearTimeout)
    cancelAnimationFrame(frame)
  })
</script>

<template>
  <div ref="root" class="duel-board panel" :class="{ drained, centred, moved, animate }">
    <p v-if="status" class="status">{{ status }}</p>
    <header>
      <strong class="caps round-name">Round {{ round + 1 }}</strong>
      <span class="kind" :class="{ heal: kind.heal }">{{ kind.heal ? "Healing round" : `×${kind.multiplier} damage` }}</span>
    </header>
    <div class="arena">
      <ol class="fighters">
        <li v-for="(row, n) in rows" :key="row.id" :class="{ right: n === 1, focused: row.id === focusedId, focusable: row.focusable, lead: settled && row.id === leader, trail: settled && leader && row.id !== leader, hit: row.change < 0, healed: row.change > 0, out: drained && !row.after }" :style="{ '--party': PARTY_COLOURS[row.player?.colour ?? 0], '--n': n }" :title="row.focusable ? `Show ${row.you ? 'your' : `${row.player?.name}'s`} guess on the map` : null" @click="row.focusable && emit('focus', row.id)">
          <div class="who">
            <i class="swatch"></i>
            <strong>{{ row.player?.name || "Player" }}<span v-if="row.you" class="me"> (you)</span></strong>
            <span v-if="settled && leader === row.id" class="verdict won">Won round</span>
            <span v-else-if="settled && !leader" class="verdict">Draw</span>
          </div>
          <div class="guess">
            <span class="score">{{ Math.round(row.score * progress).toLocaleString() }}</span>
            <small class="detail">{{ row.detail }}</small>
            <span v-if="row.change" class="change">{{ row.change > 0 ? "+" : "" }}{{ row.change.toLocaleString() }}</span>
          </div>
          <div class="health">
            <div class="bar" :style="{ '--segments': DUEL_HEALTH / SEGMENT }">
              <i class="ghost" :style="{ width: width(drained ? row.after : Math.max(row.before, row.after)) }"></i>
              <i class="fill" :style="{ width: width(drained ? row.after : row.before) }"></i>
            </div>
            <span class="value">{{ health(row).toLocaleString() }}</span>
          </div>
          <span v-if="drained && !row.after" class="ko">Defeated</span>
        </li>
      </ol>
      <span class="versus" aria-hidden="true">VS</span>
    </div>
    <p class="next">
      <template v-if="winner">{{ winner.you ? "You win the duel" : `${winner.player?.name || "Your opponent"} wins the duel` }}</template>
      <template v-else-if="nextRound.heal">Next round heals the better guess</template>
      <template v-else>Next round: ×{{ nextRound.multiplier }} damage</template>
    </p>
  </div>
</template>

<style scoped>
  .duel-board {
    --fighter: 300px;
    position: relative;
    display: grid;
    gap: 12px;
    width: min(320px, calc(100vw - 24px));
    padding: 12px;
    pointer-events: auto;
  }

  /* CARD_TOP, CARD_WIDTH and VISIBLE_BOTTOM in ScoreReveal.vue */
  .duel-board.panel.centred {
    --clear: calc(20px + min(770px, 92vw) * 297 / 770 + 24px);
    position: fixed;
    top: var(--clear);
    bottom: var(--clear);
    left: 50%;
    width: auto;
    height: fit-content;
    margin: auto 0;
    padding: 0;
    translate: -50% 0;
    background: none;
    border-color: transparent;
    backdrop-filter: none;
  }

  .duel-board.panel.centred {
    gap: 0;
  }

  .centred .next, .centred .status {
    display: none;
  }

  .centred header {
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 9px 14px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-bottom-color: rgba(255, 255, 255, 0.06);
    backdrop-filter: blur(8px);
  }

  .centred .kind::before {
    content: "";
    display: inline-block;
    width: 4px;
    height: 4px;
    margin: 0 10px 2px 0;
    vertical-align: middle;
    background: var(--muted);
    border-radius: 50%;
  }

  .animate.centred header {
    animation: arrive 0.4s ease 0.2s backwards;
  }

  .centred .fighters {
    grid-template-columns: repeat(2, var(--fighter));
    gap: 0;
  }

  .centred .fighters li {
    grid-template-rows: auto 1fr auto;
    padding: 14px 16px;
    background: linear-gradient(160deg, color-mix(in srgb, var(--party) 12%, transparent), transparent 55%), var(--panel);
    border-color: var(--border);
    border-top-width: 0;
    backdrop-filter: blur(8px);
  }

  .centred .fighters li:not(.right) {
    border-right-width: 0;
  }

  .centred .fighters li.right {
    border-left-color: rgba(255, 255, 255, 0.08);
  }

  .centred .fighters li::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: var(--party);
    opacity: 0;
    transition: opacity 0.3s ease;
  }

  .centred .fighters li.lead {
    background: linear-gradient(160deg, color-mix(in srgb, var(--party) 26%, transparent), transparent 65%), var(--panel);
  }

  .centred .fighters li.lead::before {
    opacity: 1;
  }

  .animate.centred .fighters li {
    animation: arrive 0.45s ease 0.3s backwards;
  }

  .centred li.right {
    text-align: right;
  }

  .centred li.right .who {
    flex-direction: row-reverse;
  }

  .centred li.right .verdict {
    margin: 0 auto 0 0;
  }

  .centred li.right .guess {
    justify-items: end;
  }

  .centred li.right .health {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .centred li.right .bar {
    order: 2;
  }

  .centred li.right .bar i {
    left: auto;
    right: 0;
  }

  .centred .score {
    font-family: var(--font-display);
    font-size: 40px;
    font-weight: 400;
    line-height: 1;
  }

  .centred .bar {
    height: 14px;
  }

  .centred .value {
    font-size: 15px;
    font-weight: 600;
  }

  .arena {
    position: relative;
  }

  .versus {
    display: none;
  }

  .centred .versus {
    position: absolute;
    left: 50%;
    top: 50%;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    padding-top: 2px;
    font-family: var(--font-display);
    font-size: 13px;
    color: var(--muted);
    background: #121418;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 50%;
    translate: -50% -50%;
  }

  .animate.centred .versus {
    animation: badge 0.35s cubic-bezier(0.3, 1.5, 0.6, 1) 0.5s backwards;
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

  @keyframes badge {
    from {
      opacity: 0;
      scale: 0.4;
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
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    padding: 8px;
    border: 1px solid transparent;
    user-select: none;
    transition: background 0.2s ease, border-color 0.3s ease, box-shadow 0.3s ease, opacity 0.4s ease;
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

  .centred .fighters li.out {
    opacity: 1;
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
    display: flex;
    align-items: center;
    gap: 8px;
    height: 18px;
  }

  .swatch {
    flex: none;
    width: 10px;
    height: 10px;
    background: var(--party);
    border-radius: 50%;
  }

  .who strong {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    font-size: 14px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .me {
    font-weight: 400;
    color: var(--muted);
  }

  .guess {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  .centred .guess {
    position: relative;
    display: grid;
    align-content: start;
    gap: 4px;
  }

  .verdict {
    flex: none;
    margin-left: auto;
    padding: 2px 7px;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--muted);
    border: 1px solid var(--border);
    animation: arrive 0.3s ease;
  }

  .verdict.won {
    color: #111;
    background: var(--party);
    border-color: var(--party);
  }

  .fighters li.lead .score {
    color: var(--party);
  }

  .fighters li.trail .score {
    color: var(--muted);
  }

  .score {
    font-size: 15px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    transition: color 0.3s ease;
  }

  .detail {
    font-size: 11px;
    color: var(--muted);
  }

  .health {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 8px;
  }

  .bar {
    position: relative;
    height: 8px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.08);
  }

  .bar::after {
    content: "";
    position: absolute;
    inset: 0;
    background: repeating-linear-gradient(90deg, transparent 0 calc(100% / var(--segments) - 2px), rgba(0, 0, 0, 0.55) calc(100% / var(--segments) - 2px) calc(100% / var(--segments)));
  }

  .bar i {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
  }

  .ghost {
    background: rgba(255, 255, 255, 0.55);
    transition: width 0.5s ease 1.1s;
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
    margin-left: auto;
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    opacity: 0;
    transition: opacity 0.3s ease;
  }

  .drained .change {
    opacity: 1;
  }

  .centred .change {
    position: absolute;
    right: 0;
    bottom: -3px;
    font-size: 16px;
  }

  .centred li.right .change {
    right: auto;
    left: 0;
  }

  .drained.centred .change {
    animation: pop 0.6s cubic-bezier(0.3, 1.6, 0.5, 1);
  }

  @keyframes pop {
    from {
      opacity: 0;
      scale: 2;
      translate: 0 -10px;
    }
  }

  li.hit .change {
    color: #ef5b5b;
  }

  li.healed .change {
    color: #62d26f;
  }

  .ko {
    display: none;
  }

  .centred .ko {
    position: absolute;
    top: 50%;
    left: 50%;
    display: block;
    padding: 4px 12px;
    font-family: var(--font-display);
    font-size: 26px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #ef5b5b;
    border: 3px solid #ef5b5b;
    background: rgba(10, 12, 16, 0.85);
    translate: -50% -50%;
    rotate: -8deg;
    animation: stamp 0.4s cubic-bezier(0.3, 1.6, 0.5, 1) 0.7s backwards;
  }

  @keyframes stamp {
    from {
      opacity: 0;
      scale: 2.2;
    }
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
      --fighter: 46vw;
    }

    .centred .fighters li {
      padding: 12px;
    }

    .centred .score {
      font-size: 30px;
    }

    .centred .versus {
      width: 26px;
      height: 26px;
      font-size: 11px;
    }

    .centred .ko {
      font-size: 18px;
    }

    .centred .who {
      gap: 6px;
    }

    .centred .verdict {
      padding: 2px 5px;
      font-size: 9px;
      letter-spacing: 0.06em;
    }
  }
</style>

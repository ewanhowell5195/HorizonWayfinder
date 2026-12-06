<script setup>
  import { vTooltip } from "easy-tooltips-vue"
  import { computed, ref, watch } from "vue"
  import { dayLabel, untilLabel } from "../lib/daily.js"
  import { timeLabel } from "../lib/rules.js"
  import { decodeSeed } from "../lib/seed.js"
  import ArrowIcon from "./ArrowIcon.vue"
  import DailyGraph from "./DailyGraph.vue"
  import MenuScreen from "./MenuScreen.vue"

  const props = defineProps({ visible: Boolean, ready: Boolean, mode: String, unplayed: { type: Array, default: () => [] }, today: Object, focus: Object, results: Object, progress: Array, finished: Array, history: Array, otherHistory: Array, now: Number, max: Number })
  const emit = defineEmits(["mode", "play", "replay", "open", "today", "results"])
  const MODES = [["normal", "Normal"], ["hard", "Hard"]]
  const MODE_INFO = {
    normal: "You can look around and zoom in. The map has no icons and no 3D view.",
    hard: "The view is fixed, so there is no looking around or zooming, only the compass. The map has no icons, 3D view, scale or elevation."
  }
  const picked = ref(null)
  const shown = computed(() => props.focus && props.focus.day !== props.today?.day ? props.focus : null)
  const day = computed(() => shown.value?.day ?? props.today?.day ?? null)
  const result = computed(() => day.value ? props.results[day.value] : null)
  const target = computed(() => props.focus?.day === day.value ? props.focus.score : null)
  const limit = computed(() => {
    const seed = (shown.value ?? props.today)?.seed
    return seed ? decodeSeed(seed)?.time ?? null : null
  })
  const roundsLabel = computed(() => limit.value === null ? "5 rounds" : limit.value ? `5 rounds, ${timeLabel(limit.value)} each` : "5 rounds, no time limit")
  const until = computed(() => props.today ? untilLabel(props.today.next - props.now) : "")
  const past = computed(() => (props.history || []).map(row => Object.assign({ result: props.results[row.day] || null }, row)))
  const yours = computed(() => past.value.filter(row => row.result))
  const filter = computed(() => yours.value.length ? picked.value ?? "yours" : "all")
  const rows = computed(() => filter.value === "yours" ? yours.value : past.value)
  const otherRows = computed(() => {
    const all = props.otherHistory || []
    const played = all.filter(row => props.results[row.day])
    return played.length && (picked.value ?? "yours") === "yours" ? played.length : all.length
  })
  const filler = computed(() => Math.max(otherRows.value - rows.value.length, 0))
  const progressShown = ref(props.progress)
  const hard = computed(() => props.mode === "hard")

  watch(() => [props.visible, props.progress], () => {
    if (props.visible) {
      progressShown.value = props.progress
    }
  })

  function score(value) {
    return Number.isInteger(value) ? value.toLocaleString() : "-"
  }

  function playLabel(day, result) {
    return progressShown.value.includes(day) ? "Continue" : result ? "Replay" : "Play"
  }

  function isToday(row) {
    return row.day === props.today?.day
  }

  function playRow(row) {
    if (isToday(row)) {
      emit("play")
    } else {
      emit("replay", row)
    }
  }

  function percent(value) {
    return Number.isFinite(value) ? `${value}%` : "-"
  }
</script>

<template>
  <MenuScreen :visible="visible" :width="760">
    <p class="eyebrow rise" style="--i: 1">{{ day ? dayLabel(day) : "Same five for everyone" }}</p>
    <h1 class="screen-title rise" style="--i: 2"><span>Daily</span><span class="outline">Challenge</span></h1>
    <div class="modes rise" style="--i: 3" role="radiogroup" aria-label="Which daily">
      <button v-for="[id, name] in MODES" :key="id" type="button" role="radio" :class="{ selected: mode === id }" :aria-checked="mode === id" @click="emit('mode', id)">{{ name }}<span v-if="unplayed.includes(id)" class="unplayed" role="img" title="Not played yet" aria-label="Not played yet"></span></button>
    </div>
    <section class="today rise" style="--i: 4">
      <p v-if="!result" class="lede">{{ shown ? `The daily from ${dayLabel(shown.day)}. Same five photospheres as everyone who played it that day.` : "Five photospheres, the same for everyone today. Your first try is scored and ranked against everyone else who plays it." }}</p>
      <div class="summary">
        <div v-if="result" class="item">
          <small class="label">Your score</small>
          <strong class="caps">{{ score(result.score) }}</strong>
          <span>Out of {{ max.toLocaleString() }}</span>
        </div>
        <div v-else v-tooltip="{ text: MODE_INFO[hard ? 'hard' : 'normal'], prefer: 'right' }" class="item mode" tabindex="0" :aria-description="MODE_INFO[hard ? 'hard' : 'normal']">
          <small class="label">Mode<span class="info" aria-hidden="true">ⓘ</span></small>
          <strong class="caps">{{ hard ? "Hard" : "Normal" }}</strong>
          <span>{{ roundsLabel }}</span>
        </div>
        <div v-if="Number.isInteger(target)" class="item target">
          <small class="label">Score to beat</small>
          <strong class="caps">{{ score(target) }}</strong>
          <span>Out of {{ max.toLocaleString() }}</span>
        </div>
        <div v-if="!shown" class="item">
          <small class="label">Next daily</small>
          <strong class="caps">{{ until || "-" }}</strong>
          <span>Midnight UTC</span>
        </div>
      </div>
      <DailyGraph v-if="result" class="graph" :spread="result.spread" :score="result.score" :max="max" :percentile="result.percentile" ready />
      <div class="button-row">
        <button v-if="finished.includes(day)" class="action" type="button" :disabled="!ready" @click="emit('results', day)">View results<ArrowIcon /></button>
        <button v-if="shown" class="action" :class="{ secondary: result }" type="button" :disabled="!ready || !shown.seed" @click="emit('replay', shown)">{{ playLabel(day, result) }}<ArrowIcon /></button>
        <button v-else class="action" :class="{ secondary: result }" type="button" :disabled="!ready || !today" @click="emit('play')">{{ playLabel(day, result) }}<ArrowIcon /></button>
        <button v-if="shown" class="secondary action" type="button" @click="emit('today')">Today's daily</button>
      </div>
      <p v-if="shown" class="unscored">Past dailies are not saved.</p>
      <p v-else-if="result" class="unscored">Replays are not saved.</p>
    </section>
    <section class="past rise" style="--i: 5">
      <div class="past-head">
        <h2 class="caps">Daily history</h2>
        <div v-if="yours.length" class="toggle" role="radiogroup" aria-label="Which dailies">
          <button v-for="option in ['yours', 'all']" :key="option" type="button" role="radio" :class="{ selected: filter === option }" :aria-checked="filter === option" @click="picked = option">{{ option === "all" ? "All" : "Yours" }}</button>
        </div>
      </div>
      <p v-if="!history" class="unscored">Loading dailies</p>
      <p v-else-if="!rows.length" class="unscored">No dailies yet.</p>
      <div v-else class="table" role="table" aria-label="Dailies">
        <div class="row head" role="row">
          <span role="columnheader">Date</span>
          <span role="columnheader">Your score</span>
          <span role="columnheader">Better than</span>
          <span role="columnheader">Average</span>
          <span role="columnheader"><span class="hidden">Play</span></span>
        </div>
        <div v-for="row in rows" :key="row.day" class="row" role="row">
          <span role="cell" class="date"><button class="text-button" type="button" :title="isToday(row) ? `Open today's daily` : `Open the ${dayLabel(row.day)} daily`" @click="isToday(row) ? emit('today') : emit('open', row.day)">{{ isToday(row) ? "Today" : dayLabel(row.day) }}</button></span>
          <span role="cell" class="mine">{{ score(row.result?.score) }}</span>
          <span role="cell">{{ percent(row.result?.percentile) }}</span>
          <span role="cell">{{ score((isToday(row) ? today.average : row.average) ?? row.result?.average) }}</span>
          <span role="cell" class="play"><button v-if="finished.includes(row.day)" class="text-button" type="button" :disabled="!ready" :title="`See your results for the ${dayLabel(row.day)} daily`" @click="emit('results', row.day)">Results<ArrowIcon /></button><button class="text-button" type="button" :disabled="!ready" :title="isToday(row) && !row.result ? `Play today's daily` : `Play the ${dayLabel(row.day)} daily, not saved`" @click="playRow(row)">{{ playLabel(row.day, row.result) }}<ArrowIcon /></button></span>
        </div>
        <div v-for="n in filler" :key="`filler-${n}`" class="row filler" aria-hidden="true">
          <span v-for="cell in 5" :key="cell">&nbsp;</span>
        </div>
      </div>
    </section>
  </MenuScreen>
</template>

<style scoped>
  .modes {
    display: flex;
    gap: 4px;
    margin: 0 0 clamp(18px, 3vh, 28px);
  }

  .modes button {
    padding: 8px 18px;
    font-size: 13px;
    letter-spacing: 0.14em;
    color: var(--muted);
    background: rgba(255, 255, 255, 0.04);
    user-select: none;
    transition: color 0.2s ease, background 0.2s ease;
  }

  .modes button:hover {
    color: var(--text);
    filter: none;
  }

  .modes button.selected {
    color: var(--text);
    background: rgba(255, 255, 255, 0.14);
  }

  .today {
    display: grid;
    justify-items: start;
    margin: 0 0 clamp(28px, 5vh, 48px);
  }

  .today .lede {
    margin-top: 0;
  }

  .summary {
    display: grid;
    grid-template-columns: repeat(3, max-content);
    gap: 12px 56px;
  }

  .item {
    display: grid;
    gap: 4px;
  }

  .item strong {
    font-size: 24px;
  }

  .item span {
    font-size: 13px;
    color: var(--muted);
  }

  .item .info {
    margin-left: 6px;
    font-size: 12px;
    letter-spacing: 0;
    line-height: 1;
    transition: color 0.2s ease;
  }

  .mode {
    cursor: help;
    user-select: none;
    outline: none;
  }

  .mode:hover .info, .mode:focus-visible .info {
    color: var(--text);
  }

  .target strong {
    color: var(--accent);
  }

  .graph {
    width: min(100%, 460px);
    margin-top: 18px;
  }

  .button-row {
    width: fit-content;
    margin-top: clamp(20px, 3.4vh, 32px);
  }

  .today .unscored {
    margin-top: 10px;
  }

  .past-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin: 0 0 8px;
  }

  h2 {
    margin: 0;
    font-size: 22px;
    color: var(--accent);
  }

  .toggle {
    display: flex;
    gap: 4px;
  }

  .toggle button {
    padding: 6px 12px;
    font-size: 11px;
    letter-spacing: 0.14em;
    color: var(--muted);
    background: none;
    user-select: none;
    transition: color 0.2s ease, background 0.2s ease;
  }

  .toggle button:hover {
    color: var(--text);
    filter: none;
  }

  .toggle button.selected {
    color: var(--text);
    background: rgba(255, 255, 255, 0.12);
  }

  .past .unscored {
    margin-top: 12px;
  }

  .table {
    display: grid;
    grid-template-columns: minmax(0, 1fr) repeat(4, max-content);
    --column-gap: 28px;
  }

  .row {
    display: contents;
  }

  .row > * {
    padding: 8px 0;
    border-bottom: 1px solid var(--border);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  .row > * + * {
    padding-left: var(--column-gap);
  }

  .filler > * {
    visibility: hidden;
    border-bottom-color: transparent;
  }

  .row > .date {
    white-space: nowrap;
    text-align: left;
  }

  .date button {
    font-size: inherit;
    font-weight: 400;
    letter-spacing: normal;
    text-transform: none;
    color: var(--text);
  }

  .date button:hover:not(:disabled) {
    color: var(--accent);
  }

  .mine {
    font-weight: 600;
    color: var(--accent);
  }

  .head > * {
    padding-top: 0;
    font-size: 11px;
    font-weight: 400;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .head > :first-child {
    text-align: left;
  }

  .hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .row > .play {
    display: flex;
    justify-content: flex-end;
    gap: 18px;
  }

  .play button {
    display: inline-flex;
    gap: 6px;
  }

  .play svg {
    width: 12px;
    height: 12px;
    transition: translate 0.25s ease;
  }

  .play button:hover:not(:disabled) {
    color: var(--accent);
  }

  .play button:hover:not(:disabled) svg {
    translate: 3px 0;
  }

  @media (max-width: 760px) {
    .summary {
      grid-template-columns: repeat(2, max-content);
      gap: 16px 32px;
    }

    .item strong {
      font-size: 20px;
    }

    .table {
      grid-template-columns: max-content minmax(0, 1fr) repeat(2, max-content);
      --column-gap: 14px;
      font-size: 13px;
    }

    .row > :nth-child(4) {
      display: none;
    }
  }

  @media (max-width: 420px) {
    .button-row {
      width: auto;
    }
  }
</style>

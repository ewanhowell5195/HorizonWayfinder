<script setup>
  import { vTooltip } from "easy-tooltips-vue"
  import { computed, ref, watch } from "vue"
  import { DAILY_TIME, dailyKey, dailyPath, dayLabel, firstDay, keyDay, todayUtc, untilLabel } from "../lib/daily.js"
  import { ROUNDS, formatDistance } from "../lib/game.js"
  import { timeLabel } from "../lib/rules.js"
  import ArrowIcon from "./ArrowIcon.vue"
  import DailyGraph from "./DailyGraph.vue"
  import MenuScreen from "./MenuScreen.vue"
  import NavLink from "./NavLink.vue"

  const props = defineProps({ visible: Boolean, ready: Boolean, mode: String, unplayed: { type: Array, default: () => [] }, today: Object, focus: Object, results: Object, progress: Array, finished: Array, history: Array, now: Number, max: Number, resultsUrl: Function })
  const emit = defineEmits(["mode", "play", "replay", "open", "today", "results"])
  const MODES = [["normal", "Normal"], ["hard", "Hard"]]
  const MODE_INFO = {
    normal: "You can look around and zoom in. The map has no icons and no 3D view.",
    hard: "The view is fixed, so there is no looking around or zooming, only the compass. The map has no icons, 3D view, scale or elevation."
  }
  const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
  const CELLS = 42
  const ROUNDS_LABEL = `${ROUNDS} rounds, ${timeLabel(DAILY_TIME)} each`
  const shown = computed(() => props.focus && props.focus.day !== props.today?.day ? props.focus : null)
  const day = computed(() => shown.value?.day ?? props.today?.day ?? null)
  const result = computed(() => day.value ? props.results[day.value] : null)
  const target = computed(() => props.focus?.day === day.value ? props.focus.score : null)
  const targetMetres = computed(() => props.focus?.day === day.value ? props.focus.metres ?? null : null)
  const until = computed(() => props.today ? untilLabel(props.today.next - props.now) : "")
  const progressShown = ref(props.progress)
  const hard = computed(() => props.mode === "hard")
  const todayDay = computed(() => props.today ? keyDay(props.today.day) : todayUtc())
  const average = computed(() => {
    if (!day.value) {
      return null
    }
    if (day.value === props.today?.day) {
      return props.today.average ?? null
    }
    return props.history?.find(row => row.day === day.value)?.average ?? result.value?.average ?? null
  })
  const month = ref((day.value ? keyDay(day.value) : todayUtc()).slice(0, 7))
  const first = computed(() => firstDay(hard.value))
  const canBack = computed(() => month.value > first.value.slice(0, 7))
  const canForward = computed(() => month.value < todayDay.value.slice(0, 7))
  const monthLabel = computed(() => new Date(`${month.value}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }))
  const cells = computed(() => {
    const start = new Date(`${month.value}-01T00:00:00Z`)
    const lead = (start.getUTCDay() + 6) % 7
    const length = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate()
    const averages = Object.fromEntries((props.history || []).map(row => [row.day, row.average]))
    return Array.from({ length: CELLS }, (_, n) => {
      const date = n - lead + 1
      if (date < 1 || date > length) {
        return { id: `blank-${n}`, blank: true }
      }
      const iso = `${month.value}-${String(date).padStart(2, "0")}`
      const key = dailyKey(iso, hard.value)
      const played = props.results[key] || null
      return { id: key, key, date, open: iso >= first.value && iso <= todayDay.value, today: iso === todayDay.value, selected: key === day.value, playing: progressShown.value.includes(key), result: played, average: key === props.today?.day ? props.today.average : averages[key] ?? played?.average ?? null }
    })
  })

  watch(day, value => {
    if (value) {
      month.value = keyDay(value).slice(0, 7)
    }
  })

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

  function compact(value) {
    return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value)
  }

  function shiftMonth(step) {
    const [year, number] = month.value.split("-").map(Number)
    month.value = new Date(Date.UTC(year, number - 1 + step, 1)).toISOString().slice(0, 7)
  }

  function cellLabel(cell) {
    const name = cell.today ? "Today" : dayLabel(cell.key)
    const parts = [cell.result ? `your score ${score(cell.result.score)}` : cell.playing ? "in progress" : null, Number.isFinite(cell.average) ? `average ${score(cell.average)}` : null].filter(Boolean)
    return parts.length ? `${name}: ${parts.join(", ")}` : name
  }

  function openCell(cell) {
    if (cell.today) {
      emit("today")
    } else {
      emit("open", cell.key)
    }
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
          <span>{{ ROUNDS_LABEL }}</span>
        </div>
        <div v-if="Number.isInteger(target)" class="item target">
          <small class="label">Score to beat</small>
          <strong class="caps">{{ score(target) }}</strong>
          <span>Out of {{ max.toLocaleString() }}<template v-if="targetMetres !== null"> &middot; {{ formatDistance(targetMetres) }} off</template></span>
        </div>
        <div v-if="Number.isFinite(average)" class="item">
          <small class="label">Average</small>
          <strong class="caps">{{ score(average) }}</strong>
          <span>Everyone who played</span>
        </div>
        <div v-if="!shown" class="item">
          <small class="label">Next daily</small>
          <strong class="caps">{{ until || "-" }}</strong>
          <span>Midnight UTC</span>
        </div>
      </div>
      <DailyGraph v-if="result" class="graph" :spread="result.spread" :score="result.score" :max="max" :percentile="result.percentile" ready />
      <div class="button-row">
        <NavLink v-if="finished.includes(day)" class="action" :href="resultsUrl(day)" :disabled="!ready" @go="emit('results', day)">View results<ArrowIcon /></NavLink>
        <button v-if="shown" class="action" :class="{ secondary: result }" type="button" :disabled="!ready || !shown.seed" @click="emit('replay', shown)">{{ playLabel(day, result) }}<ArrowIcon /></button>
        <button v-else class="action" :class="{ secondary: result }" type="button" :disabled="!ready || !today" @click="emit('play')">{{ playLabel(day, result) }}<ArrowIcon /></button>
        <NavLink v-if="shown" class="secondary action" href="/daily" @go="emit('today')">Today's daily</NavLink>
      </div>
      <p v-if="shown" class="unscored">Past dailies are not saved.</p>
      <p v-else-if="result" class="unscored">Replays are not saved.</p>
    </section>
    <section class="past rise" style="--i: 5">
      <div class="past-head">
        <h2 class="caps">Daily history</h2>
        <div class="months">
          <button class="month-step back" type="button" :disabled="!canBack" aria-label="Previous month" @click="shiftMonth(-1)"><ArrowIcon /></button>
          <span class="month caps" aria-live="polite">{{ monthLabel }}</span>
          <button class="month-step" type="button" :disabled="!canForward" aria-label="Next month" @click="shiftMonth(1)"><ArrowIcon /></button>
        </div>
      </div>
      <div class="calendar" role="group" :aria-label="`${monthLabel} dailies`">
        <span v-for="name in WEEKDAYS" :key="name" class="weekday" aria-hidden="true">{{ name }}</span>
        <template v-for="cell in cells" :key="cell.id">
          <span v-if="cell.blank" class="cell blank" aria-hidden="true"></span>
          <span v-else-if="!cell.open" class="cell closed" aria-hidden="true"><span class="date">{{ cell.date }}</span></span>
          <NavLink v-else v-tooltip="{ text: cellLabel(cell) }" class="cell" :class="{ played: cell.result, perfect: cell.result?.score >= max, current: cell.today, selected: cell.selected, playing: cell.playing }" :style="cell.result ? { '--share': cell.result.score / max } : null" :href="cell.today ? '/daily' : `/${dailyPath(cell.key)}`" :aria-label="cellLabel(cell)" :aria-current="cell.selected ? 'date' : null" @go="openCell(cell)">
            <span class="date">{{ cell.date }}</span>
            <span v-if="cell.result" class="mine">{{ compact(cell.result.score) }}</span>
            <span v-else-if="cell.today" class="tag">Today</span>
          </NavLink>
        </template>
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
    display: flex;
    flex-wrap: wrap;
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

  .months {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .month {
    min-width: 150px;
    font-size: 13px;
    letter-spacing: 0.14em;
    text-align: center;
  }

  .month-step {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    color: var(--muted);
    background: none;
    user-select: none;
    transition: color 0.2s ease;
  }

  .month-step:hover:not(:disabled) {
    color: var(--text);
    filter: none;
  }

  .month-step:disabled {
    opacity: 0.3;
  }

  .month-step.back svg {
    scale: -1 1;
  }

  .calendar {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 3px;
  }

  .weekday {
    padding: 4px 0;
    font-size: 10px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .cell {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: flex-start;
    height: 44px;
    padding: 5px 6px;
    font: inherit;
    font-variant-numeric: tabular-nums;
    letter-spacing: normal;
    text-transform: none;
    color: var(--text);
    text-align: left;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid transparent;
    user-select: none;
    transition: background 0.2s ease, border-color 0.2s ease;
  }

  .cell.blank {
    background: none;
  }

  .cell.closed {
    color: var(--muted);
    background: rgba(255, 255, 255, 0.015);
    opacity: 0.5;
  }

  a.cell:hover {
    background: rgba(255, 255, 255, 0.1);
    filter: none;
  }

  .cell.played {
    background: color-mix(in srgb, var(--accent) calc(6% + var(--share) * var(--share) * 70%), transparent);
  }

  .cell.played:hover {
    background: color-mix(in srgb, var(--accent) calc(14% + var(--share) * var(--share) * 70%), transparent);
  }

  .cell.perfect {
    color: #b06f12;
    background: #fff;
  }

  .cell.perfect:hover {
    background: #e8e8e8;
  }

  .cell.current {
    border-color: rgba(255, 255, 255, 0.35);
  }

  .cell.selected {
    border-color: var(--accent);
  }

  .cell.playing::after {
    content: "";
    position: absolute;
    top: 6px;
    right: 6px;
    width: 6px;
    height: 6px;
    background: var(--accent);
    border-radius: 50%;
  }

  .cell .date {
    font-size: 12px;
    line-height: 1;
  }

  .cell .mine {
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
  }

  .cell .tag {
    font-size: 8px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
    line-height: 1;
  }

  @media (max-width: 760px) {
    .summary {
      gap: 16px 32px;
    }

    .item strong {
      font-size: 20px;
    }

    .cell .mine {
      font-size: 12px;
    }

    .month {
      min-width: 120px;
    }
  }

  @media (max-width: 420px) {
    .button-row {
      width: auto;
    }
  }
</style>

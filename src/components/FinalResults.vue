<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { formatDistance, perfectMetres } from "../lib/game.js"
import { MODE_NAMES } from "../lib/rules.js"
import DailyGraph from "./DailyGraph.vue"
import NavLink from "./NavLink.vue"
import OnceImage from "./OnceImage.vue"

// frame counts and timing printed by tools/game/build_summary_art.py
const CREST_MS = 4500
const POINT_MS = 4500
const ROWS_START_MS = 1300
const ROW_GAP_MS = 700
const ROW_COUNT_MS = 550
const CAPS_PAUSE_MS = 300
const POINT_LAG_MS = 100
const CAPS_BUILD_MS = 2400
const SLAM_MS = 1250
const DOCK_MS = 900
const GROW_SCALE = 1.2
const DOCK_SCALE = 0.92
const EXTRAS_HEIGHT = 110
const MAX_GLOW = 0.5
const RAY_LAYERS = [{ spin: 70, reverse: false, flicker: 3.7 }, { spin: 110, reverse: true, flicker: 5.3 }, { spin: 50, reverse: false, flicker: 2.9 }]

function rayGradient() {
  const stops = []
  let angle = Math.random() * 20
  while (angle < 340) {
    const width = 3 + Math.random() * 9
    const alpha = (0.25 + Math.random() * 0.45).toFixed(2)
    stops.push(`transparent ${angle.toFixed(1)}deg`, `rgb(255 214 130 / ${alpha}) ${(angle + width / 2).toFixed(1)}deg`, `transparent ${(angle + width).toFixed(1)}deg`)
    angle += width + 8 + Math.random() * 26
  }
  return `conic-gradient(${stops.join(", ")})`
}

const props = defineProps({ results: Array, total: Number, time: String, max: Number, mode: String, share: Object, shared: Boolean, party: Boolean, daily: Object, next: String, menuHref: String, nextHref: String, animate: Boolean, focused: Number, collapsed: Boolean })
const emit = defineEmits(["menu", "again", "view", "settled", "collapse"])
const playing = props.animate
const shown = ref(playing ? 0 : props.total)
const rowScores = ref(props.results.map(result => playing ? 0 : result.score))
const visible = ref(playing ? 0 : props.results.length)
const counted = ROWS_START_MS + (props.results.length - 1) * ROW_GAP_MS + ROW_COUNT_MS
const capsAt = playing ? counted + CAPS_PAUSE_MS : 0
const grown = ref(false)
const docked = ref(!playing)
const revealed = ref(!playing)
const skipped = ref(false)
const crest = ref(null)
const point = ref(null)
const pulse = ref(0)
const bump = ref("pulse")
const glow = computed(() => props.max ? shown.value / props.max * MAX_GLOW : 0)
const rayLayers = RAY_LAYERS.map(({ spin, reverse, flicker }) => ({ background: rayGradient(), "--spin": `${spin}s`, "--direction": reverse ? "reverse" : "normal", "--flicker": `${flicker}s`, "--offset": `${-Math.random() * flicker}s` }))
const copied = ref(null)
const root = ref(null)
const rounds = ref(null)
const shift = ref(0)
const modeName = computed(() => props.mode !== "normal" ? MODE_NAMES[props.mode] : "")
const metresOff = computed(() => perfectMetres(props.results, props.total, props.max))
const subtitle = computed(() => [`out of ${props.max.toLocaleString()}`, modeName.value, props.time, metresOff.value === null ? null : `${formatDistance(metresOff.value)} off`].filter(Boolean))
let frame = 0
const timers = []

async function copy(which) {
  try {
    await navigator.clipboard.writeText(props.share[which])
    copied.value = which
    setTimeout(() => copied.value = copied.value === which ? null : copied.value, 1600)
  } catch (error) {
    console.warn(error)
  }
}

function later(callback, ms) {
  timers.push(setTimeout(callback, ms))
}

function settleRows(count) {
  cancelAnimationFrame(frame)
  for (let n = 0; n < count; n++) {
    rowScores.value[n] = props.results[n].score
  }
  shown.value = props.results.slice(0, count).reduce((sum, result) => sum + result.score, 0)
}

function countRow(n) {
  settleRows(n)
  const begin = performance.now()
  const base = shown.value
  const score = props.results[n].score
  bump.value = score > 0 ? "pulse" : "shake"
  pulse.value++
  function tick(now) {
    const t = Math.min((now - begin) / ROW_COUNT_MS, 1)
    rowScores.value[n] = Math.round(score * (1 - (1 - t) ** 3))
    shown.value = base + rowScores.value[n]
    if (t < 1) {
      frame = requestAnimationFrame(tick)
    }
  }
  frame = requestAnimationFrame(tick)
}

function roundsTop() {
  return rounds.value.offsetTop + rounds.value.offsetParent.offsetTop
}

function room(collapsed = false) {
  const width = root.value.offsetWidth
  if (innerWidth >= 900) {
    return { left: Math.max(24, innerWidth * 0.04) + width * DOCK_SCALE + 24 }
  }
  const height = root.value.offsetHeight
  if (collapsed) {
    const peek = roundsTop() * DOCK_SCALE
    return { inset: peek + 24, peek }
  }
  return { inset: Math.min(height + EXTRAS_HEIGHT, innerHeight * 0.55) + 24 }
}

function measure() {
  if (root.value && rounds.value) {
    const height = root.value.offsetHeight
    shift.value = 12 + height * (1 + DOCK_SCALE) / 2 - roundsTop() * DOCK_SCALE
  }
}

watch(() => props.collapsed, collapsed => {
  measure()
  if (collapsed) {
    root.value.scrollTop = 0
  }
})

watch(() => props.results, () => {
  if (docked.value) {
    settleRows(props.results.length)
    pulse.value = 0
  }
})


onMounted(() => {
  measure()
  if (!playing) {
    emit("settled")
    return
  }
  props.results.forEach((_, n) => later(() => {
    visible.value = n + 1
    countRow(n)
  }, ROWS_START_MS + n * ROW_GAP_MS))
  later(() => {
    settleRows(props.results.length)
    shown.value = props.total
    grown.value = true
  }, capsAt)
  later(() => {
    grown.value = false
    docked.value = true
    emit("settled")
  }, capsAt + CAPS_BUILD_MS)
  later(() => revealed.value = true, capsAt + CAPS_BUILD_MS + DOCK_MS * 0.3)
})

onBeforeUnmount(() => {
  timers.forEach(clearTimeout)
  cancelAnimationFrame(frame)
})

function skip() {
  if (docked.value) {
    return false
  }
  timers.forEach(clearTimeout)
  skipped.value = true
  visible.value = props.results.length
  settleRows(props.results.length)
  shown.value = props.total
  pulse.value = 0
  grown.value = false
  docked.value = true
  revealed.value = true
  crest.value?.finish()
  point.value?.finish()
  emit("settled")
  return true
}

defineExpose({ room, skip })
</script>

<template>
  <div ref="root" class="final" :class="{ animate: playing && !skipped, grown, docked, skipped, collapsed }" :style="{ '--grow-scale': GROW_SCALE, '--dock-scale': DOCK_SCALE, '--dock-ms': `${DOCK_MS}ms`, '--slam-ms': `${SLAM_MS}ms`, '--slam-delay': `${POINT_LAG_MS}ms`, '--shift': `${shift}px` }">
    <OnceImage ref="crest" class="crest" src="/summary/crest.avif" still="/summary/crest-end.avif" :ms="CREST_MS" :delay="capsAt" :animate="playing" />
    <div class="body">
      <button class="fold" type="button" :aria-label="collapsed ? 'Show results' : 'Hide results'" :title="collapsed ? 'Show results' : 'Hide results'" @click="emit('collapse')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>
      <div class="total" :class="{ subtitled: grown || docked }" :style="{ '--glow': glow }">
        <div class="rays" aria-hidden="true">
          <i v-for="(layer, n) in rayLayers" :key="n" :style="layer"></i>
        </div>
        <div class="score">
          <strong :key="pulse" :class="pulse ? bump : null">{{ shown.toLocaleString() }}</strong>
        </div>
        <span class="out-of"><template v-for="(part, n) in subtitle" :key="n"><span class="part">{{ part }}<template v-if="n < subtitle.length - 1"> &middot;</template></span><template v-if="n < subtitle.length - 1">{{ " " }}</template></template></span>
      </div>
      <ol ref="rounds" class="rounds">
        <li v-for="(result, n) in results" :key="n" :class="{ shown: n < visible, active: n === focused }">
          <button type="button" :title="`Show round ${n + 1} on the map`" @click="emit('view', n)">
            <img :src="`/rounds/${n % 5 + 1}.webp`" alt="" draggable="false">
            <span class="distance">{{ result.distance }}</span>
            <strong>{{ rowScores[n].toLocaleString() }}</strong>
          </button>
        </li>
      </ol>
      <div class="extras collapse" :class="{ open: revealed }" :inert="!revealed">
        <div class="collapse-inner">
          <div v-if="daily" class="daily">
            <small class="label">{{ daily.title }}<template v-if="Number.isInteger(daily.players)"> &middot; {{ daily.players.toLocaleString() }} {{ daily.players === 1 ? "player" : "players" }}</template></small>
            <p v-if="daily.state === 'shared'" class="daily-note">Shared results</p>
            <p v-else-if="daily.state === 'replay'" class="daily-note">{{ daily.result ? `Replay, not saved · your daily score was ${daily.result.score.toLocaleString()}` : "Not saved" }}</p>
            <DailyGraph :spread="daily.spread" :score="daily.score" :max="max" :percentile="daily.percentile" :animate="playing" :ready="revealed" />
          </div>
          <div v-if="share" class="share">
            <button class="secondary" :class="{ copied: copied === 'results' }" type="button" :title="share.results" @click="copy('results')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>{{ copied === "results" ? "Copied" : "Share results" }}</button>
            <button class="secondary" :class="{ copied: copied === 'challenge' }" type="button" :title="share.challenge" @click="copy('challenge')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" /></svg>{{ copied === "challenge" ? "Copied" : "Challenge a friend" }}</button>
          </div>
          <div v-if="!party" class="actions button-row bright">
            <NavLink class="secondary" :href="menuHref" @go="emit('menu')">Menu</NavLink>
            <NavLink :href="next ? nextHref : null" @go="emit('again')">{{ next || (daily || shared ? "New game" : "Play again") }}</NavLink>
          </div>
          <div v-else class="actions button-row bright">
            <slot />
          </div>
        </div>
      </div>
    </div>
    <OnceImage ref="point" class="point" src="/summary/point.avif" still="/summary/point-end.avif" :ms="POINT_MS" :delay="capsAt + POINT_LAG_MS" :animate="playing" />
  </div>
</template>

<style scoped>
.final {
  --w: min(400px, calc(100vw - 32px), calc((100vh - 48px) * 0.42));
  position: fixed;
  z-index: 6;
  left: 50%;
  top: 50%;
  width: var(--w);
  translate: -50% -50%;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  transition: left var(--dock-ms) cubic-bezier(0.65, 0, 0.35, 1), top var(--dock-ms) cubic-bezier(0.65, 0, 0.35, 1), translate var(--dock-ms) cubic-bezier(0.65, 0, 0.35, 1), scale var(--dock-ms) cubic-bezier(0.65, 0, 0.35, 1), opacity 0.45s ease;
}

.final.grown {
  scale: var(--grow-scale);
}

.final.docked {
  left: calc(max(24px, 4vw) - var(--w) * (1 - var(--dock-scale)) / 2);
  translate: 0 -50%;
  scale: var(--dock-scale);
}

.final.animate {
  animation: fade-in 0.5s ease backwards;
}

.final.animate.grown {
  animation: fade-in 0.5s ease backwards, slam var(--slam-ms) linear var(--slam-delay) backwards;
}

.crest, .point {
  position: relative;
  z-index: 1;
  display: block;
  width: 90%;
  aspect-ratio: 434 / 134;
  pointer-events: none;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.6));
}

.point {
  aspect-ratio: 434 / 148;
}

.body {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: stretch;
  width: 100%;
  --panel-pad: 18px;
  padding: calc(var(--w) * 0.02) var(--panel-pad) 22px;
  background: linear-gradient(rgba(10, 12, 16, 0.94), rgba(6, 8, 11, 0.94));
  box-shadow: 0 0 0 1px rgba(242, 207, 120, 0.14), 0 24px 60px rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(8px);
  overflow: clip;
}

.total {
  position: relative;
  isolation: isolate;
  display: grid;
  justify-items: center;
  gap: 4px;
  margin: calc(var(--w) * 0.05) 0 calc(var(--w) * 0.04);
  text-align: center;
}

.total strong {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: calc(var(--w) * 0.2);
  line-height: 1;
  color: #fff;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.8);
}

.total span {
  font-size: calc(var(--w) * 0.034);
  line-height: 1.3;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: rgba(232, 234, 237, 0.85);
}

.out-of {
  opacity: 0;
  transition: opacity 0.5s ease 0.15s;
}

.score {
  translate: 0 calc((var(--w) * 0.034 * 1.3 + 4px) / 2);
  transition: translate 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.out-of .part {
  white-space: nowrap;
}

.total.subtitled .out-of {
  opacity: 1;
}

.total.subtitled .score {
  translate: none;
}

.score {
  display: grid;
  justify-items: center;
}

.score strong {
  color: color-mix(in srgb, #ffe7b0 calc(var(--glow) * 100%), #fff);
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.8), 0 0 calc(4px + 14px * var(--glow)) rgb(255 214 130 / calc(var(--glow) * 1.3)), 0 0 calc(10px + 50px * var(--glow)) rgb(242 165 65 / calc(var(--glow) * 1.1));
}

.total strong.pulse {
  animation: pulse 0.35s ease-out;
}

.total strong.shake {
  animation: shake 0.4s ease-in-out;
}

.rays {
  position: absolute;
  inset: calc(var(--w) * -0.07) calc(-1 * var(--panel-pad)) calc(var(--w) * -0.04);
  z-index: -1;
  overflow: hidden;
  mask: radial-gradient(ellipse 55% 75% at 50% 48%, #000 35%, rgba(0, 0, 0, 0.738) 47.4%, rgba(0, 0, 0, 0.541) 57.1%, rgba(0, 0, 0, 0.382) 65.5%, rgba(0, 0, 0, 0.278) 71.7%, rgba(0, 0, 0, 0.194) 77.3%, rgba(0, 0, 0, 0.126) 82.4%, rgba(0, 0, 0, 0.075) 87.1%, rgba(0, 0, 0, 0.042) 91%, rgba(0, 0, 0, 0.021) 94.2%, rgba(0, 0, 0, 0.008) 96.9%, rgba(0, 0, 0, 0.002) 98.8%, transparent 100%);
  opacity: calc(var(--glow) * 1.8);
  pointer-events: none;
}

.rays i {
  position: absolute;
  left: 50%;
  top: 50%;
  width: calc(var(--w) * 1.3);
  aspect-ratio: 1;
  translate: -50% -50%;
  filter: blur(5px);
  animation: spin var(--spin) linear infinite var(--direction), flicker var(--flicker) ease-in-out var(--offset) infinite;
}

.final.animate .total {
  animation: fade-in 0.5s ease 0.2s backwards;
}

.rounds {
  display: grid;
  gap: 4px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}

.rounds li {
  transition: opacity 0.4s ease, translate 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.rounds li:not(.shown) {
  opacity: 0;
  translate: -16px 0;
}

.rounds button {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 4px 14px 4px 6px;
  text-align: left;
  text-transform: none;
  letter-spacing: normal;
  color: var(--text);
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid transparent;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.final:not(.docked) .rounds button {
  pointer-events: none;
}

.final.skipped, .final.skipped :is(.total, .score, .out-of, .rounds li, .extras) {
  transition: none;
  animation: none;
}

.rounds button:hover, .rounds .active button {
  background: rgba(242, 165, 65, 0.1);
  border-color: rgba(242, 165, 65, 0.4);
  filter: none;
}

.rounds img {
  height: 34px;
}

.distance {
  font-size: 14px;
  color: var(--muted);
}

.rounds strong {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 22px;
  font-variant-numeric: tabular-nums;
}

.extras {
  transition: grid-template-rows 0.45s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.4s ease;
}

.daily {
  display: grid;
  gap: 8px;
  margin-top: 14px;
  padding: 10px 12px 12px;
  background: rgba(242, 165, 65, 0.1);
  border-left: 2px solid var(--accent);
}

.daily > small {
  letter-spacing: 0.2em;
}

.daily-note {
  margin: 0;
  font-size: 14px;
  color: var(--muted);
}

.share {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin: 14px 0 12px;
}

.collapse-inner > .actions:first-child {
  margin-top: 14px;
}

.share button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 10px;
  font-size: 12px;
  white-space: nowrap;
  color: var(--text);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.18);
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

.share button:hover, .share button.copied {
  color: var(--accent);
  background: rgba(242, 165, 65, 0.12);
  border-color: rgba(242, 165, 65, 0.6);
  filter: none;
}

.actions > * {
  --pad-y: 12px;
  padding-left: 8px;
  padding-right: 8px;
  font-size: 13px;
  letter-spacing: 0.14em;
  white-space: nowrap;
}

@media (max-width: 899px) {
  .final {
    --w: min(400px, calc(100vw - 32px));
    max-height: calc(100vh - 24px);
    overflow-y: auto;
    scrollbar-width: none;
  }

  .final.docked {
    left: 50%;
    top: calc(100% - 12px);
    translate: -50% -100%;
    scale: var(--dock-scale);
  }

  .final.docked.collapsed {
    translate: -50% calc(-100% + var(--shift));
  }

  .final.collapsed {
    overflow: hidden;
  }

  .final.docked .fold {
    display: grid;
  }

  .final.collapsed .fold svg {
    rotate: 180deg;
  }
}

.fold {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  display: none;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  color: var(--text);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.18);
  user-select: none;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.fold:hover {
  color: var(--accent);
  background: rgba(242, 165, 65, 0.12);
  border-color: rgba(242, 165, 65, 0.6);
  filter: none;
}

.fold svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: rotate 0.3s ease;
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
}

@keyframes pulse {
  40% {
    scale: 1.14;
  }
}

@keyframes shake {
  20%, 60% {
    translate: -6px 0;
  }

  40%, 80% {
    translate: 6px 0;
  }
}

@keyframes slam {
  0% {
    scale: 1;
  }

  8% {
    scale: calc(1 + (var(--grow-scale) - 1) * 0.27);
  }

  20% {
    scale: calc(1 + (var(--grow-scale) - 1) * 0.75);
  }

  36% {
    scale: calc(1 + (var(--grow-scale) - 1) * 1.09);
  }

  56%, 72% {
    scale: calc(1 + (var(--grow-scale) - 1) * 1.14);
  }

  88% {
    scale: calc(1 + (var(--grow-scale) - 1) * 1.05);
  }

  100% {
    scale: var(--grow-scale);
  }
}

@keyframes spin {
  to {
    rotate: 360deg;
  }
}

@keyframes flicker {
  0%, 100% {
    opacity: 1;
  }

  13% {
    opacity: 0.55;
  }

  27% {
    opacity: 0.9;
  }

  41% {
    opacity: 0.4;
  }

  58% {
    opacity: 1;
  }

  72% {
    opacity: 0.65;
  }

  86% {
    opacity: 0.85;
  }
}
</style>

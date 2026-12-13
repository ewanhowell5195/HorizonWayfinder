<script setup>
  import { computed, onBeforeUnmount, ref, watch } from "vue"

  const props = defineProps({ spread: Array, score: Number, max: Number, percentile: Number, animate: Boolean, ready: Boolean })
  const WIDTH = 200
  const HEIGHT = 56
  const TOP = 4
  const DRAW_MS = 1200
  const points = computed(() => props.spread ? props.spread.map((value, n) => [(n + 0.5) / props.spread.length * WIDTH, HEIGHT - value * (HEIGHT - TOP)]) : [])
  const line = computed(() => smoothPath(points.value))
  const area = computed(() => points.value.length ? `${line.value} L ${WIDTH} ${HEIGHT} L 0 ${HEIGHT} Z` : "")
  const you = computed(() => props.max ? Math.min(Math.max(props.score / props.max, 0), 1) : 0)
  const drawn = ref(!props.animate)
  const shown = ref(null)
  const percent = computed(() => shown.value ?? props.percentile)
  let frame = 0
  let timer = 0

  function smoothPath(list) {
    if (!list.length) {
      return ""
    }
    const ends = [[0, list[0][1]]].concat(list, [[WIDTH, list[list.length - 1][1]]])
    const slopes = ends.slice(1).map((to, n) => (to[1] - ends[n][1]) / (to[0] - ends[n][0]))
    const tangents = ends.map((point, n) => {
      if (n === 0 || n === ends.length - 1) {
        return slopes[Math.min(n, slopes.length - 1)]
      }
      const before = slopes[n - 1], after = slopes[n]
      if (before * after <= 0) {
        return 0
      }
      const h0 = point[0] - ends[n - 1][0], h1 = ends[n + 1][0] - point[0]
      return Math.sign(before) * Math.min(Math.abs(before), Math.abs(after), Math.abs(before * h1 + after * h0) / (h0 + h1) / 2) * 2
    })
    let path = `M ${ends[0][0]} ${ends[0][1]}`
    for (let n = 0; n < ends.length - 1; n++) {
      const from = ends[n], to = ends[n + 1], third = (to[0] - from[0]) / 3
      const c1 = [from[0] + third, from[1] + tangents[n] * third]
      const c2 = [to[0] - third, to[1] - tangents[n + 1] * third]
      path += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${to[0].toFixed(1)} ${to[1].toFixed(1)}`
    }
    return path
  }

  function draw() {
    if (drawn.value || !props.ready || !props.spread || !Number.isFinite(props.percentile)) {
      return
    }
    drawn.value = true
    const target = props.percentile
    const begin = performance.now()
    shown.value = 0
    function tick(now) {
      const t = Math.min((now - begin) / DRAW_MS, 1)
      shown.value = Math.round(target * (1 - (1 - t) ** 3) * 10) / 10
      if (t < 1) {
        frame = requestAnimationFrame(tick)
      }
    }
    frame = requestAnimationFrame(tick)
    timer = setTimeout(() => {
      cancelAnimationFrame(frame)
      shown.value = target
    }, DRAW_MS)
  }

  watch(() => [props.ready, props.spread, props.percentile], draw, { immediate: true })

  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
  })
</script>

<template>
  <div class="daily-body" :class="{ drawn }" :style="{ '--draw-ms': `${DRAW_MS}ms`, '--you': you }">
    <div class="daily-rank">
      <small>Better than</small>
      <strong>{{ Number.isFinite(percent) ? percent : "-" }}<span>%</span></strong>
      <small>of players</small>
    </div>
    <div v-if="spread" class="daily-graph" aria-hidden="true">
      <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" preserveAspectRatio="none">
        <path class="graph-area" :d="area" />
        <path class="graph-line" :d="line" />
      </svg>
      <i class="graph-you"></i>
    </div>
    <p v-else class="daily-note">Working out your rating</p>
  </div>
</template>

<style scoped>
  .daily-body {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .daily-rank {
    display: grid;
    flex: none;
    justify-items: start;
  }

  .daily-rank small {
    font-size: 11px;
    color: var(--muted);
  }

  .daily-rank strong {
    font-family: var(--font-condensed);
    font-weight: 400;
    font-size: 40px;
    line-height: 1;
    color: var(--accent);
  }

  .daily-rank strong span {
    font-size: 24px;
  }

  .daily-graph {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 56px;
  }

  .daily-graph svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
    clip-path: inset(-2px 100% -2px 0);
    transition: clip-path var(--draw-ms) cubic-bezier(0.33, 1, 0.68, 1);
  }

  .drawn .daily-graph svg {
    clip-path: inset(-2px 0 -2px 0);
  }

  .graph-area {
    fill: rgba(255, 255, 255, 0.08);
  }

  .graph-line {
    fill: none;
    stroke: rgba(255, 255, 255, 0.7);
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
  }

  .graph-you {
    position: absolute;
    top: 0;
    bottom: 0;
    left: calc(var(--you) * 100%);
    width: 3px;
    margin-left: -1.5px;
    background: var(--accent);
    transform: scaleY(0);
    transform-origin: bottom;
    transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) calc(var(--you) * var(--draw-ms) * 0.8);
  }

  .drawn .graph-you {
    transform: scaleY(1);
  }

  .daily-note {
    margin: 0;
    font-size: 14px;
    color: var(--muted);
  }
</style>

<script setup>
  import { computed, nextTick, ref, watch } from "vue"
  import { formatDistance } from "../lib/game.js"
  import { useMedia } from "../lib/media.js"

  const props = defineProps({ visible: Boolean, ready: Boolean, found: Number, total: Number, dev: Boolean, tab: String, listTab: String, rows: Array, picked: String, hovered: String, sort: String, clickMode: String })
  const emit = defineEmits(["tab", "view", "sort", "clickMode", "pick", "hover"])
  const TABS = [{ id: "map", name: "Map" }, { id: "photospheres", name: "Photospheres" }]
  const SORTS = [
    { id: "newest", name: "Newest found" },
    { id: "oldest", name: "Oldest found" },
    { id: "easiest", name: "Easiest" },
    { id: "hardest", name: "Hardest" },
    { id: "guesses", name: "Most played" },
    { id: "best", name: "Your best guess" },
    { id: "worst", name: "Your worst guess" }
  ]
  const OWN_SORTS = ["best", "worst"]
  const CLICK_MODES = [{ id: "open", name: "Open" }, { id: "heatmap", name: "Player guesses" }]
  // the .collapse transition in styles.css
  const COLLAPSE_MS = 350
  const tabs = computed(() => props.dev ? TABS.concat({ id: "dev", name: "Dev" }) : TABS)
  const phone = useMedia("(max-width: 760px)")
  const sheetOpen = ref(true)
  const listed = computed(() => props.tab !== "map")
  const sideOpen = computed(() => listed.value && (sheetOpen.value || !phone.value))
  const coloured = computed(() => props.listTab === "dev" || props.clickMode === "heatmap")
  const own = computed(() => props.listTab !== "dev")
  const sorts = computed(() => own.value ? SORTS : SORTS.filter(option => !OWN_SORTS.includes(option.id)))
  const sortShown = computed(() => sorts.value.some(option => option.id === props.sort) ? props.sort : "guesses")
  const list = ref(null)
  const shown = ref(null)
  const selected = computed(() => props.rows.find(row => row.name === props.picked) || null)
  const pickOpen = ref(false)
  let closing = 0

  function distance(row) {
    if (row.best === null) {
      return null
    }
    return typeof row.best === "number" ? row.best : Infinity
  }

  const SORT_KEYS = {
    newest: row => row.order < 0 ? null : -row.order,
    oldest: row => row.order < 0 ? null : row.order,
    easiest: row => row.stats ? row.stats.difficulty : null,
    hardest: row => row.stats ? -row.stats.difficulty : null,
    guesses: row => -(row.stats?.count ?? 0),
    best: row => distance(row),
    worst: row => distance(row) === null ? null : -distance(row)
  }

  const sorted = computed(() => {
    const key = SORT_KEYS[sortShown.value] || SORT_KEYS.newest
    return props.rows.map(row => ({ row, key: key(row) })).sort((a, b) => (a.key === null) - (b.key === null) || (a.key === b.key ? 0 : a.key - b.key) || a.row.name.localeCompare(b.row.name)).map(entry => entry.row)
  })

  function bestLabel(row) {
    if (row.best === null) {
      return "-"
    }
    return typeof row.best === "number" ? formatDistance(row.best) : row.best
  }

  function meta(row) {
    if (!row.stats) {
      return "Not played yet"
    }
    return `Difficulty ${row.stats.difficulty} / 10 · ${row.stats.count} ${row.stats.count === 1 ? "player" : "players"}`
  }

  watch(selected, row => {
    if (row) {
      shown.value = row
    }
    if (listed.value) {
      pickOpen.value = Boolean(row)
    }
  })

  watch(listed, open => {
    clearTimeout(closing)
    if (open) {
      pickOpen.value = Boolean(selected.value)
    } else {
      closing = setTimeout(() => pickOpen.value = false, COLLAPSE_MS)
    }
  })

  watch(() => props.picked, async name => {
    if (!name) {
      return
    }
    sheetOpen.value = true
    await nextTick()
    list.value?.querySelector(`[data-name="${name}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  })
</script>

<template>
  <section class="atlas" :class="{ visible, ready }">
    <header class="screen-top">
      <span class="mark mark-slot" aria-hidden="true"><i class="mark-emblem"></i>Horizon Wayfinder</span>
    </header>
    <div class="panel atlas-card" :class="{ listed }">
      <nav class="atlas-tabs" role="tablist">
        <button v-for="option in tabs" :key="option.id" type="button" role="tab" :class="{ selected: tab === option.id }" :aria-selected="tab === option.id" @click="emit('tab', option.id)">{{ option.name }}</button>
      </nav>
      <div class="atlas-side collapse" :class="{ open: sideOpen }">
        <div class="collapse-inner side-inner">
          <strong v-if="listTab === 'photospheres'" class="found-count"><i class="key" aria-hidden="true"></i>{{ found }} / {{ total }} found</strong>
          <div class="side-controls">
            <label class="side-sort">
              <span class="label">Sort</span>
              <select :value="sortShown" @change="emit('sort', $event.target.value)">
                <option v-for="option in sorts" :key="option.id" :value="option.id">{{ option.name }}</option>
              </select>
            </label>
            <div class="side-click">
              <span class="label">Click to</span>
              <div class="toggle" role="radiogroup" aria-label="Clicking a photosphere">
                <button v-for="option in CLICK_MODES" :key="option.id" type="button" role="radio" :class="{ selected: clickMode === option.id }" :aria-checked="clickMode === option.id" @click="emit('clickMode', option.id)">{{ option.name }}</button>
              </div>
            </div>
          </div>
          <div class="side-pick collapse" :class="{ open: pickOpen }">
            <div class="collapse-inner">
              <div v-if="shown" class="pick-info">
                <div class="pick-head">
                  <strong>{{ shown.area }}</strong>
                  <span v-if="shown.tribe" class="pick-tribe">{{ shown.tribe }}</span>
                </div>
                <dl v-if="own">
                  <dt>Your best guess</dt>
                  <dd>{{ bestLabel(shown) }}</dd>
                </dl>
                <dl v-if="shown.stats">
                  <dt>Players</dt>
                  <dd>{{ shown.stats.count }}</dd>
                  <dt>Difficulty</dt>
                  <dd>{{ shown.stats.difficulty }} / 10</dd>
                  <dt>Average score</dt>
                  <dd>{{ shown.stats.average.toLocaleString("en") }}</dd>
                  <template v-if="listTab === 'dev'">
                    <dt>Average distance</dt>
                    <dd>{{ formatDistance(shown.stats.distance) }}</dd>
                  </template>
                </dl>
                <p v-else class="pick-none">Nobody has played this one yet.</p>
                <div class="button-row">
                  <button type="button" @click="emit('view')">View photosphere</button>
                </div>
              </div>
            </div>
          </div>
          <div ref="list" class="side-list">
            <button v-for="row in sorted" :key="`${row.game}-${row.name}`" type="button" class="side-row" :class="{ picked: row.name === picked, hovered: row.name === hovered, coloured, solo: !own }" :style="{ '--row-colour': row.colour }" :data-name="row.name" @click="emit('pick', row.name)" @mouseenter="emit('hover', row.name)" @mouseleave="emit('hover', null)">
              <span class="row-text">
                <strong>{{ row.area }}<span v-if="row.tribe"> · {{ row.tribe }}</span></strong>
                <small>{{ meta(row) }}</small>
              </span>
              <span v-if="own" class="row-best">{{ bestLabel(row) }}</span>
            </button>
            <p v-if="!sorted.length" class="side-empty">Play a game to find your first photosphere.</p>
          </div>
        </div>
      </div>
      <div v-if="phone" class="collapse" :class="{ open: listed }">
        <div class="collapse-inner">
          <button class="sheet-toggle" :class="{ open: sheetOpen }" type="button" :aria-expanded="sheetOpen" @click="sheetOpen = !sheetOpen">{{ sheetOpen ? "Hide list" : "Show list" }}<svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" /></svg></button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
  .atlas {
    position: fixed;
    inset: 0;
    z-index: 6;
    display: grid;
    grid-template-rows: auto 1fr;
    align-content: start;
    gap: 18px;
    padding: clamp(20px, 3.6vh, 34px) 56px;
    pointer-events: none;
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.45s ease, visibility 0s linear 0.45s;
  }

  .atlas.visible {
    opacity: 1;
    visibility: visible;
    transition: opacity 0.45s ease;
  }

  .atlas-card {
    --edge: clamp(20px, 3.6vh, 34px);
    position: fixed;
    top: var(--edge);
    right: var(--edge);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    width: 320px;
    max-height: calc(100dvh - var(--edge) * 2);
    padding: 4px;
    pointer-events: auto;
    opacity: 0;
    transition: opacity 0.45s ease;
  }

  .atlas.ready .atlas-card {
    opacity: 1;
  }

  .atlas-tabs {
    display: flex;
    gap: 4px;
  }

  .atlas-tabs button, .toggle button {
    flex: 1;
    padding: 8px 16px;
    font-size: 12px;
    letter-spacing: 0.18em;
    color: var(--muted);
    background: none;
    transition: color 0.2s ease, background 0.2s ease;
  }

  .atlas-tabs button:hover, .toggle button:hover {
    color: var(--text);
    filter: none;
  }

  .atlas-tabs button.selected, .toggle button.selected {
    color: var(--text);
    background: rgba(255, 255, 255, 0.12);
  }

  .atlas-side.open {
    min-height: 0;
  }

  .side-inner {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .found-count {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 12px 4px;
    font-family: var(--font-condensed);
    font-weight: 400;
    font-size: 24px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .side-controls {
    display: grid;
    gap: 10px;
    padding: 10px 12px 12px;
    border-bottom: 1px solid var(--border);
  }

  .side-sort, .side-click {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .side-sort select {
    min-width: 0;
    padding: 6px 28px 6px 10px;
    font: inherit;
    font-size: 13px;
    color: var(--text);
    background: rgba(255, 255, 255, 0.06) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%239aa0a6' stroke-width='1.5'/%3E%3C/svg%3E") right 10px center / 10px 6px no-repeat;
    border: 1px solid var(--border);
    border-radius: 0;
    appearance: none;
    cursor: pointer;
    user-select: none;
  }

  .side-sort select option {
    color: var(--text);
    background: #14171c;
  }

  .toggle {
    display: flex;
    gap: 4px;
  }

  .toggle button {
    padding: 6px 10px;
    font-size: 11px;
    letter-spacing: 0.12em;
    white-space: nowrap;
  }

  .side-pick {
    flex: none;
    border-bottom: 1px solid var(--border);
  }

  .side-pick:not(.open) {
    border-bottom-color: transparent;
  }

  .pick-info {
    display: grid;
    gap: 8px;
    padding: 14px 12px 12px;
  }

  .pick-info strong {
    font-family: var(--font-condensed);
    font-weight: 400;
    font-size: 24px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .pick-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }

  .pick-tribe {
    color: var(--muted);
    font-size: 13px;
    text-align: right;
  }

  .pick-info dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 4px 16px;
    margin: 0;
    font-size: 14px;
  }

  .pick-info dt {
    color: var(--muted);
  }

  .pick-none {
    margin: 0;
    color: var(--muted);
    font-size: 14px;
  }

  .pick-info dd {
    margin: 0;
    text-align: right;
  }

  .pick-info .button-row {
    margin-top: 4px;
  }

  .side-list {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    padding: 4px 0;
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
  }

  .side-row {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 8px 12px;
    font-weight: 400;
    letter-spacing: normal;
    text-align: left;
    text-transform: none;
    color: var(--text);
    background: none;
    transition: background 0.15s ease;
  }

  .side-row.solo {
    grid-template-columns: minmax(0, 1fr);
  }

  .side-row::before {
    content: "";
    position: absolute;
    left: 0;
    top: 6px;
    bottom: 6px;
    width: 3px;
    background: var(--row-colour);
    opacity: 0;
    transition: opacity 0.25s ease;
  }

  .side-row.coloured::before {
    opacity: 1;
  }

  .side-row:hover, .side-row.hovered {
    background: rgba(255, 255, 255, 0.06);
    filter: none;
  }

  .side-row.picked {
    background: rgba(242, 165, 65, 0.14);
  }

  .row-text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .row-text strong {
    overflow: hidden;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .row-text strong span {
    color: var(--muted);
    font-weight: 400;
  }

  .row-text small {
    color: var(--muted);
    font-size: 12px;
  }

  .row-best {
    font-size: 13px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }

  .side-row.picked .row-best {
    color: var(--accent);
  }

  .side-empty {
    margin: 0;
    padding: 12px;
    color: var(--muted);
    font-size: 13px;
  }

  .sheet-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    margin-top: 4px;
    padding: 8px;
    font-size: 11px;
    letter-spacing: 0.18em;
    color: var(--muted);
    background: none;
  }

  .sheet-toggle svg {
    transition: rotate 0.25s ease;
  }

  .sheet-toggle.open svg {
    rotate: 180deg;
  }

  .key {
    height: 1.1em;
    aspect-ratio: 64 / 72;
    background: currentColor;
    mask: url(/glyphs/key.webp) center / contain no-repeat;
  }

  @media (max-width: 760px) {
    .atlas {
      padding: 22px 20px 24px;
    }

    .atlas-card {
      top: 64px;
      left: 20px;
      right: 20px;
      width: auto;
      max-height: 40dvh;
    }
  }
</style>

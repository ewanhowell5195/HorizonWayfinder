<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue"
import { dailyPath, untilLabel } from "../lib/daily.js"
import { MAX_POINTS, ROUNDS } from "../lib/game.js"
import { TRIBES } from "../lib/rules.js"
import { loadScores } from "../lib/stats.js"
import ArrowIcon from "./ArrowIcon.vue"
import DailyGraph from "./DailyGraph.vue"
import HomeSphere from "./HomeSphere.vue"
import NavLink from "./NavLink.vue"

const props = defineProps({ visible: Boolean, count: Number, ready: Boolean, daily: Object, mode: String, unplayed: { type: Array, default: () => [] }, now: Number })
const emit = defineEmits(["play", "privacy", "mode", "history", "play-daily", "daily-results"])
const DAILY_MAX = ROUNDS * MAX_POINTS
const MODES = [["normal", "Normal"], ["hard", "Hard"]]
const result = computed(() => props.daily?.result ?? null)
const until = computed(() => props.daily ? untilLabel(props.daily.next - props.now) : "-")
// the play area masks in public/map at the fog edge's midpoint, both games together
const MAP_KM2 = 45
const TRIBE_COUNT = TRIBES.filter(tribe => tribe.tribe && tribe.tribe !== "neutral").length
const about = ref(null)
const vista = ref(null)
const guesses = ref(null)
const near = ref(new Set())
let observer = null
let nearObserver = null

function number(value) {
  return Number.isInteger(value) ? value.toLocaleString("en") : "-"
}

function playDaily() {
  if (props.daily?.finished) {
    emit("daily-results", props.daily.day)
  } else {
    emit("play-daily")
  }
}

function loadNumbers() {
  loadScores().then(scores => {
    guesses.value = Object.values(scores).reduce((sum, entry) => sum + entry.count, 0)
  })
}

onMounted(() => {
  observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer.disconnect()
      loadNumbers()
    }
  })
  observer.observe(vista.value)
  nearObserver = new IntersectionObserver(entries => {
    for (const entry of entries.filter(entry => entry.isIntersecting)) {
      nearObserver.unobserve(entry.target)
      near.value.add(entry.target.dataset.image)
    }
  }, { root: about.value.closest(".screen"), rootMargin: "100000px 0px 50% 0px" })
  about.value.querySelectorAll("[data-image]").forEach(section => nearObserver.observe(section))
})

onBeforeUnmount(() => {
  observer?.disconnect()
  nearObserver?.disconnect()
})

const SHOTS = [
  { image: "round", title: "Look around", text: "Every photosphere is a full 360 degree view taken in the game. Drag to turn and scroll to zoom in on the details: a landmark on the horizon, the buildings, the plants underfoot.", alt: "A Horizon Wayfinder round, looking around a photosphere of a forest" },
  { image: "guess", title: "Pin the map", text: "Open the map and drop a pin where you think you are. Zero Dawn and Forbidden West share one map, so a wrong guess can land in the wrong game entirely.", alt: "The Horizon Wayfinder guess map showing both Horizon Zero Dawn and Horizon Forbidden West" },
  { image: "result", title: "See how close you got", text: "A guess within 25 metres scores the full 5,000 points, and every metre further away costs you. The result shows how far off you were.", alt: "A Horizon Wayfinder round result scoring 4,310 points" },
  { image: "map", title: "Explore the World Map", text: "Every photosphere you find is added to the World Map. Open them again, see your closest guesses, and explore both maps in 3D with all their icons.", alt: "The Horizon Wayfinder World Map of Horizon Forbidden West with its map icons" }
]
</script>

<template>
  <div ref="about" class="about">
    <section class="intro">
      <p class="eyebrow">About</p>
      <h2 class="about-title"><span>Guess where</span><span class="outline">in Horizon</span></h2>
      <p class="lede">Horizon Wayfinder is a location guessing game for Horizon Zero Dawn and Horizon Forbidden West. Each round drops you somewhere in the world as a photosphere. Look around, work out where you are, and pin it on the map. The closer you get, the more you score.</p>
    </section>
    <section v-for="(shot, n) in SHOTS" :key="shot.image" class="shot" :class="{ flipped: n % 2 }" :data-image="shot.image">
      <img :src="near.has(shot.image) ? `/about/${shot.image}.avif` : undefined" :alt="shot.alt" width="1600" height="900" loading="lazy" decoding="async">
      <div>
        <em>{{ String(n + 1).padStart(2, "0") }}</em>
        <h3>{{ shot.title }}</h3>
        <p>{{ shot.text }}</p>
      </div>
    </section>
    <HomeSphere class="sphere" :active="visible" />
    <section class="daily">
      <div class="daily-text">
        <p class="eyebrow">{{ daily ? daily.title : "Every day" }}</p>
        <h2 class="about-title"><span>Daily</span><span class="outline">Challenge</span></h2>
        <p class="lede">Five photospheres, the same for everyone. Your first try is scored and ranked against everyone else who plays that day. The hard daily has five more with a fixed view. New ones start every midnight UTC.</p>
        <div class="button-row">
          <NavLink class="action" :href="daily ? `/${dailyPath(daily.day)}` : '/daily'" :disabled="!ready || !daily" @go="playDaily">{{ daily?.finished ? "View results" : daily?.progress ? "Continue" : result ? "Replay" : mode === "hard" ? "Play the Hard Daily" : "Play the Daily" }}<ArrowIcon /></NavLink>
          <NavLink class="secondary action" href="/daily" @go="emit('history')">Daily History</NavLink>
        </div>
      </div>
      <div class="panel daily-card">
        <div class="modes" role="radiogroup" aria-label="Which daily">
          <button v-for="[id, name] in MODES" :key="id" type="button" role="radio" :class="{ selected: mode === id }" :aria-checked="mode === id" @click="emit('mode', id)">{{ name }}<span v-if="unplayed.includes(id)" class="unplayed" role="img" title="Not played yet" aria-label="Not played yet"></span></button>
        </div>
        <div class="stat-row daily-numbers">
          <div class="stat-block"><small class="label">Today's average score</small><strong>{{ number(daily?.average) }}</strong></div>
          <div class="stat-block"><small class="label">Next daily</small><strong>{{ until }}</strong></div>
        </div>
        <div class="daily-yours">
          <div class="stat-block"><small class="label">Your score</small><strong :class="{ none: !result }">{{ result ? number(result.score) : "Not played yet" }}</strong><span v-if="result">Out of {{ DAILY_MAX.toLocaleString("en") }}</span></div>
          <DailyGraph v-if="result?.spread" class="daily-graph" :spread="result.spread" :score="result.score" :max="DAILY_MAX" :percentile="result.percentile" ready />
        </div>
      </div>
    </section>
    <section ref="vista" class="vista" data-image="vista">
      <img :src="near.has('vista') ? '/backgrounds/2561580_20241111232818.avif' : undefined" alt="Sunlight through a birch forest in Horizon Forbidden West" width="1920" height="1080" loading="lazy" decoding="async">
      <div class="vista-content">
        <p class="eyebrow">Your turn</p>
        <h2 class="about-title"><span>Are you ready</span><span class="outline">to play?</span></h2>
        <p class="lede">Two games, one map. See how well you really know the world.</p>
        <div class="stat-row numbers">
          <div class="stat-block"><small class="label">Photospheres</small><strong>{{ count ? count.toLocaleString("en") : "-" }}</strong></div>
          <div class="stat-block"><small class="label">Map area</small><strong>{{ MAP_KM2 }} <span class="unit">km²</span></strong></div>
          <div class="stat-block"><small class="label">Tribes</small><strong>{{ TRIBE_COUNT }}</strong></div>
          <div class="stat-block"><small class="label">Guesses made</small><strong>{{ guesses === null ? "-" : guesses.toLocaleString("en") }}</strong></div>
        </div>
        <div class="button-row">
          <NavLink class="action" href="/play" @go="emit('play')">Play<ArrowIcon /></NavLink>
        </div>
      </div>
    </section>
    <section class="points">
      <div>
        <h3>Pick your rules</h3>
        <p>Easy, Normal and Hard, or set your own. Turn off looking around, zooming, the compass or the map icons, and choose which areas and tribes come up.</p>
      </div>
      <div>
        <h3>Challenge a friend</h3>
        <p>Every game has a link. Send it to someone and they play the same photospheres, with your score to beat.</p>
      </div>
      <div>
        <h3>Both games</h3>
        <p>Horizon Zero Dawn and Horizon Forbidden West, as well as both of their DLCs. There are currently {{ count || "hundreds of" }} photospheres between the games, with more on the way.</p>
      </div>
    </section>
    <section class="made">
      <p class="eyebrow">Made with Photosphere</p>
      <p>Every photosphere is captured in game with Photosphere, a mod for Horizon Forbidden West and Horizon Zero Dawn Remastered.</p>
      <div class="button-row bright stack">
        <a class="button secondary above" href="https://www.nexusmods.com/horizonforbiddenwest/mods/226" target="_blank" rel="noopener">Horizon Forbidden West</a>
        <a class="button secondary below" href="https://www.nexusmods.com/horizonzerodawnremastered/mods/57" target="_blank" rel="noopener">Horizon Zero Dawn Remastered</a>
      </div>
    </section>
    <footer class="site-footer">
      <div class="credit">
        <span class="mark"><i class="mark-emblem"></i>Horizon Wayfinder</span>
        <span class="links">
          <a href="/privacy" @click.prevent="emit('privacy')">Privacy Policy</a>
          <span>Made by <a href="https://ewanhowell.com" target="_blank" rel="noopener">Ewan Howell</a></span>
        </span>
      </div>
      <p>Horizon Wayfinder is a fan made project. It is not affiliated with, endorsed or sponsored by Sony Interactive Entertainment or Guerrilla Games. Horizon Zero Dawn, Horizon Forbidden West and all related names and images belong to their respective owners.</p>
    </footer>
  </div>
</template>

<style scoped>
.about {
  display: grid;
  gap: clamp(64px, 10vh, 120px);
  margin: 0 -56px -34px;
  --fade-length: clamp(96px, 16vh, 180px);
  padding: calc(var(--fade-length) + clamp(64px, 10vh, 120px)) 56px 0;
  background: linear-gradient(rgba(7, 9, 12, 0) 0px, rgba(7, 9, 12, 0.001) calc(var(--fade-length) * 0.009), rgba(7, 9, 12, 0.004) calc(var(--fade-length) * 0.024), rgba(7, 9, 12, 0.011) calc(var(--fade-length) * 0.045), rgba(7, 9, 12, 0.021) calc(var(--fade-length) * 0.07), rgba(7, 9, 12, 0.037) calc(var(--fade-length) * 0.099), rgba(7, 9, 12, 0.063) calc(var(--fade-length) * 0.135), rgba(7, 9, 12, 0.097) calc(var(--fade-length) * 0.175), rgba(7, 9, 12, 0.139) calc(var(--fade-length) * 0.218), rgba(7, 9, 12, 0.191) calc(var(--fade-length) * 0.265), rgba(7, 9, 12, 0.271) calc(var(--fade-length) * 0.33), rgba(7, 9, 12, 0.369) calc(var(--fade-length) * 0.405), rgba(7, 9, 12, 0.5) calc(var(--fade-length) * 0.5), rgba(7, 9, 12, 0.631) calc(var(--fade-length) * 0.595), rgba(7, 9, 12, 0.73) calc(var(--fade-length) * 0.67), rgba(7, 9, 12, 0.809) calc(var(--fade-length) * 0.735), rgba(7, 9, 12, 0.861) calc(var(--fade-length) * 0.782), rgba(7, 9, 12, 0.903) calc(var(--fade-length) * 0.825), rgba(7, 9, 12, 0.937) calc(var(--fade-length) * 0.865), rgba(7, 9, 12, 0.963) calc(var(--fade-length) * 0.901), rgba(7, 9, 12, 0.979) calc(var(--fade-length) * 0.93), rgba(7, 9, 12, 0.99) calc(var(--fade-length) * 0.955), rgba(7, 9, 12, 0.996) calc(var(--fade-length) * 0.976), rgba(7, 9, 12, 0.999) calc(var(--fade-length) * 0.991), rgba(7, 9, 12, 1) var(--fade-length));
}

.intro, .shot, .daily, .points, .made, .site-footer {
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
}

.eyebrow {
  margin: 0 0 14px;
}

.about-title {
  margin: 0 0 24px;
  font-size: clamp(40px, 6vw, 84px);
}

.intro .lede {
  max-width: 640px;
  margin: 0;
}

.shot {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  align-items: center;
  gap: clamp(28px, 4vw, 64px);
}

.shot.flipped {
  grid-template-columns: 1fr 1.5fr;
}

.shot.flipped img {
  order: 1;
}

.shot img {
  display: block;
  width: 100%;
  height: auto;
  clip-path: polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 24px 100%, 0 calc(100% - 24px));
}

.shot em {
  font-family: var(--font-condensed);
  font-style: normal;
  font-size: 28px;
  color: var(--accent);
}

h3 {
  margin: 6px 0 12px;
  font-family: var(--font-condensed);
  font-weight: 400;
  font-size: 34px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.shot p, .points p, .made p {
  margin: 0;
  font-size: 16px;
  line-height: 1.65;
  color: rgba(232, 234, 237, 0.8);
}

.daily {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  gap: clamp(28px, 4vw, 64px);
}

.daily .lede {
  margin: 0 0 28px;
}

.daily .button-row {
  width: fit-content;
}

.daily-card {
  display: grid;
  gap: 28px;
  padding: clamp(22px, 3vw, 36px);
}

.modes {
  display: flex;
  gap: 4px;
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

.daily-numbers {
  flex-wrap: wrap;
  row-gap: 18px;
}

.daily-yours {
  display: grid;
  gap: 18px;
  padding-top: 28px;
  border-top: 1px solid var(--border);
}

.daily-yours span {
  font-size: 13px;
  color: var(--muted);
}

.daily-yours strong {
  color: var(--accent);
}

.daily-yours strong.none {
  color: var(--muted);
}

.daily-graph {
  width: min(100%, 460px);
}

.vista {
  --edge: 280px;
  position: relative;
  display: grid;
  align-items: center;
  min-height: 100vh;
  margin: 0 -56px;
  padding: calc(var(--edge) * 0.7) 56px;
  clip-path: inset(0);
  mask-image: url(/about/edge-top.webp), linear-gradient(#000, #000), url(/about/edge-bottom.webp);
  mask-size: calc(var(--edge) * 500 / 280) var(--edge), 100% calc(100% - var(--edge) * 2 + 2px), calc(var(--edge) * 500 / 280) var(--edge);
  mask-position: top left, center, bottom left;
  mask-repeat: repeat-x, no-repeat, repeat-x;
}

.sphere {
  margin: calc(var(--edge) * -0.4) -56px;
}

.vista img {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.vista::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(to right, rgba(7, 9, 12, 0.8) 0%, rgba(7, 9, 12, 0.59) 11.8%, rgba(7, 9, 12, 0.433) 21.1%, rgba(7, 9, 12, 0.306) 29.1%, rgba(7, 9, 12, 0.222) 35%, rgba(7, 9, 12, 0.155) 40.3%, rgba(7, 9, 12, 0.101) 45.3%, rgba(7, 9, 12, 0.06) 49.7%, rgba(7, 9, 12, 0.034) 53.4%, rgba(7, 9, 12, 0.017) 56.4%, rgba(7, 9, 12, 0.006) 59%, rgba(7, 9, 12, 0.002) 60.9%, rgba(7, 9, 12, 0) 62%);
}

.vista-content {
  position: relative;
  z-index: 1;
  display: grid;
  justify-items: start;
  gap: 28px;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
}

.vista-content .eyebrow, .vista-content .about-title, .vista-content .lede {
  margin: 0;
}

.vista-content .eyebrow, .vista-content .about-title, .vista-content .lede, .vista-content .numbers {
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.8));
}

.vista-content .label {
  color: #b9bec3;
}

.numbers {
  flex-wrap: wrap;
  row-gap: 18px;
}

.unit {
  font-family: "Oita Norm", sans-serif;
  font-size: 0.6em;
  letter-spacing: 0.02em;
}

.vista .button-row {
  width: fit-content;
}

.points {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  border-top: 1px solid rgba(255, 255, 255, 0.16);
}

.points div {
  padding: 28px 28px 0 0;
}

.points div + div {
  padding-left: 28px;
  border-left: 1px solid rgba(255, 255, 255, 0.08);
}

.points h3 {
  font-size: 26px;
}

.made {
  display: grid;
  justify-items: start;
  gap: 18px;
  max-width: 640px;
  margin: 0 auto 0 max(0px, (100% - 1180px) / 2);
}

.made .eyebrow {
  margin: 0;
}

.made .button-row {
  width: fit-content;
}

.site-footer {
  display: grid;
  gap: 16px;
  padding: 28px 0 34px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 13px;
  color: var(--muted);
}

.credit {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px 24px;
}

.links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
}

.site-footer p {
  max-width: 820px;
  margin: 0;
  line-height: 1.6;
}

.site-footer a {
  color: var(--text);
}

.site-footer a:hover {
  color: var(--accent);
}

@media (max-width: 760px) {
  .about {
    margin: 0 -20px -24px;
    padding: calc(var(--fade-length) + 40px) 20px 0;
  }

  .shot, .shot.flipped, .daily, .points {
    grid-template-columns: 1fr;
  }

  .sphere {
    margin: calc(var(--edge) * -0.4) -20px;
  }

  .vista {
    --edge: 168px;
    min-height: 0;
    margin: 0 -20px;
    padding: calc(var(--edge) * 0.7) 20px;
  }

  .vista::after {
    background: rgba(7, 9, 12, 0.55);
  }

  .made .button-row {
    width: 100%;
  }

  .shot.flipped img {
    order: 0;
  }

  .points div, .points div + div {
    padding: 22px 0 0;
    border-left: 0;
  }
}
</style>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue"
import { timeLabel } from "../lib/rules.js"
import { MAX_PLAYERS, MIN_PLAYERS, NAME_LENGTH, cleanCode } from "../lib/partyRules.js"
import { PARTY_COLOURS, notReady, party } from "../lib/party.js"
import ArrowIcon from "./ArrowIcon.vue"
import MenuScreen from "./MenuScreen.vue"

const ERRORS = { missing: "That party doesn't exist any more.", full: `That party is full. Up to ${MAX_PLAYERS} players can join.`, replaced: "Someone else took your place in the party.", duel: "That party is in the middle of a duel. Try again once it's over.", bad: "Couldn't join that party." }
const PARTY_MODES = [{ id: false, name: "Standard", note: "Everyone plays the same rounds for the best total" }, { id: true, name: "Duel", note: "Two players, 6,000 health, until one is out" }]

const props = defineProps({ visible: Boolean, back: Boolean, ready: Boolean, state: Object, code: String, error: String, connecting: Boolean, name: String, prefill: String, available: Number, inGame: Boolean, duel: Boolean })
const emit = defineEmits(["back", "name", "create", "join", "leave", "ready", "start", "cancel", "customise", "resume", "duel"])

const nameText = ref(props.name || "")
const codeText = ref(props.prefill || "")
const invite = ref(cleanCode(props.prefill))
const copied = ref(false)
const now = ref(Date.now())
let ticker = 0
let copiedTimer = 0

const you = computed(() => props.state?.players.find(player => player.id === props.state.you) || null)
const isHost = computed(() => Boolean(props.state && props.state.host === props.state.you))
const lobby = computed(() => props.state?.phase === "lobby")
const countdown = computed(() => props.state?.countdown ? Math.min(Math.max(Math.ceil((props.state.countdown.endsAt - now.value - party.offset) / 1000), 0), props.state.countdown.ms / 1000) : null)
const joinCode = computed(() => cleanCode(codeText.value))
const errorText = computed(() => props.error ? ERRORS[props.error] || ERRORS.bad : "")
const link = computed(() => props.code ? `${location.origin}/party/${props.code}` : "")
const present = computed(() => props.state ? props.state.players.filter(player => !player.left) : [])
const waitingOn = computed(() => present.value.filter(player => player.id !== props.state.host && !player.ready))
const duelBlocked = computed(() => Boolean(props.state?.settings?.duel && present.value.length !== 2))
const alone = computed(() => present.value.length < MIN_PLAYERS)
const gameLabel = computed(() => props.state?.settings ? `${props.state.settings.duel ? "Duel, " : ""}${props.state.settings.label}` : "")

watch(() => props.name, value => nameText.value = value || "")
watch(() => props.prefill, value => {
  codeText.value = value || codeText.value
  invite.value = cleanCode(value)
})
watch(() => Boolean(props.state?.countdown), running => {
  clearInterval(ticker)
  if (running) {
    now.value = Date.now()
    ticker = setInterval(() => now.value = Date.now(), 250)
  }
}, { immediate: true })

function saveName() {
  emit("name", nameText.value)
}

function join() {
  if (joinCode.value) {
    saveName()
    emit("join", joinCode.value)
  }
}

function joinInvite() {
  if (nameText.value.trim()) {
    saveName()
    emit("join", invite.value)
  }
}

function create() {
  saveName()
  emit("create")
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(link.value)
    copied.value = true
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => copied.value = false, 1600)
  } catch (error) {
    console.warn(error)
  }
}

function status(player) {
  if (player.away && player.connected) {
    return "Away"
  }
  if (player.left) {
    return "Left"
  }
  if (!player.connected) {
    return "Reconnecting"
  }
  if (player.id === props.state.host) {
    return props.state.countdown ? "Ready" : "Host"
  }
  return player.ready ? "Ready" : "Not ready"
}

onBeforeUnmount(() => {
  clearInterval(ticker)
  clearTimeout(copiedTimer)
})
</script>

<template>
  <MenuScreen :visible="visible" :back="back" @back="emit('back')">
    <p class="eyebrow rise" style="--i: 1">Play together</p>
    <h1 class="screen-title rise" style="--i: 2"><span>Party</span><span v-if="state || invite" class="outline">{{ state ? "Lobby" : "Invite" }}</span></h1>
    <template v-if="!state && invite">
      <p class="lede rise" style="--i: 3">You've been invited to party <strong class="invited">{{ invite }}</strong>. Up to {{ MAX_PLAYERS }} players on the same photospheres at the same time.</p>
      <div class="group rise" style="--i: 4">
        <small class="label">Your name</small>
        <div class="field">
          <input v-model="nameText" type="text" :maxlength="NAME_LENGTH" spellcheck="false" autocomplete="nickname" placeholder="Pick a name" aria-label="Your name" @change="saveName" @keydown.enter="joinInvite">
        </div>
      </div>
      <div class="rise" style="--i: 5">
        <button class="action" type="button" :disabled="!ready || !nameText.trim() || connecting" @click="joinInvite">Join party<ArrowIcon /></button>
      </div>
      <p v-if="connecting" class="note rise" style="--i: 6">Connecting</p>
      <p v-if="errorText" class="error rise" style="--i: 6">{{ errorText }}</p>
      <div class="rise" style="--i: 7">
        <button class="leave other" type="button" @click="invite = ''">Create or join a different party</button>
      </div>
    </template>
    <template v-else-if="!state">
      <p class="lede rise" style="--i: 3">Up to {{ MAX_PLAYERS }} players on the same photospheres at the same time.</p>
      <div class="group rise" style="--i: 4">
        <small class="label">Your name</small>
        <div class="field">
          <input v-model="nameText" type="text" :maxlength="NAME_LENGTH" spellcheck="false" autocomplete="nickname" placeholder="Pick a name" aria-label="Your name" @change="saveName">
        </div>
      </div>
      <div class="group rise" style="--i: 5">
        <small class="label">Join a party</small>
        <div class="field">
          <input v-model="codeText" class="code" type="text" name="party" maxlength="4" spellcheck="false" autocomplete="off" autocapitalize="characters" data-1p-ignore data-lpignore="true" data-form-type="other" placeholder="4 letters" aria-label="Party to join" @keydown.enter="join">
          <button class="secondary" type="button" :disabled="!ready || !joinCode || !nameText.trim() || connecting" @click="join">Join</button>
        </div>
      </div>
      <div class="rise" style="--i: 6">
        <button class="action" type="button" :disabled="!ready || !nameText.trim() || connecting" @click="create">Create a party<ArrowIcon /></button>
      </div>
      <p v-if="connecting" class="note rise" style="--i: 7">Connecting</p>
      <p v-if="errorText" class="error rise" style="--i: 7">{{ errorText }}</p>
    </template>
    <template v-else>
      <div class="invite rise" style="--i: 3">
        <span>Invite friends with the code <strong>{{ code }}</strong> or the link</span>
        <button class="secondary" :class="{ copied }" type="button" :title="link" @click="copyLink">{{ copied ? "Copied" : "Copy link" }}</button>
      </div>
      <ol class="players rise" style="--i: 4">
        <li v-for="player in state.players" :key="player.id" :class="{ you: player.id === state.you, away: !player.connected || player.left, ready: player.ready }" :style="{ '--party': PARTY_COLOURS[player.colour] }">
          <i class="swatch"></i>
          <strong>{{ player.name }}<small v-if="player.id === state.you"> (you)</small></strong>
          <span>{{ status(player) }}</span>
        </li>
        <li v-for="n in MAX_PLAYERS - state.players.length" :key="`empty-${n}`" class="empty"><i class="swatch"></i><span>Waiting for a player</span></li>
      </ol>
      <template v-if="lobby">
        <div v-if="isHost" class="group rise" style="--i: 5">
          <small class="label">Mode</small>
          <div class="modes" role="radiogroup" aria-label="Mode">
            <button v-for="option in PARTY_MODES" :key="option.name" class="choice mode" :class="{ selected: duel === option.id }" type="button" role="radio" :aria-checked="duel === option.id" :disabled="Boolean(state.countdown)" @click="emit('duel', option.id)"><strong class="caps">{{ option.name }}</strong><span>{{ option.note }}</span></button>
          </div>
        </div>
        <div v-if="isHost" class="group rise" style="--i: 6">
          <small class="label">Game</small>
          <div class="game">
            <p class="settings">{{ state.settings?.label || "No photospheres match these settings" }}</p>
            <button class="secondary" type="button" :disabled="Boolean(state.countdown)" @click="emit('customise')">Customise game</button>
          </div>
        </div>
        <div v-else class="group rise" style="--i: 5">
          <small class="label">Game</small>
          <p class="settings">{{ gameLabel || "The host is choosing" }}</p>
        </div>
      </template>
      <div v-if="!lobby" class="controls rise" style="--i: 9">
        <button class="action" type="button" :disabled="!ready" @click="emit('resume')">{{ inGame ? "Back to the game" : "Join the game" }}<ArrowIcon /></button>
        <div class="meta">
          <strong>Round {{ state.game.index + 1 }}<template v-if="!state.game.duel"> of {{ state.game.count }}</template></strong>
          <span>{{ inGame ? "The game is on" : "You get 0 for the rounds you missed" }}</span>
        </div>
      </div>
      <div v-else class="controls rise" style="--i: 9">
        <template v-if="isHost">
          <button v-if="!state.countdown" class="action" type="button" :disabled="!ready || !state.settings || !available || duelBlocked || alone" @click="emit('start')">Start<ArrowIcon /></button>
          <button v-else class="action secondary" type="button" @click="emit('cancel')">Cancel</button>
        </template>
        <button v-else class="action" :class="{ secondary: you?.ready }" type="button" :disabled="Boolean(state.countdown && you?.ready)" @click="emit('ready', !you?.ready)"><template v-if="you?.ready">Ready<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5" /></svg></template><template v-else>I'm ready</template></button>
        <div class="meta">
          <strong v-if="countdown !== null">Starting in {{ countdown }}</strong>
          <strong v-else-if="duelBlocked">A duel needs exactly 2 players</strong>
          <strong v-else-if="isHost">{{ waitingOn.length ? notReady(waitingOn) : alone ? "Waiting for players" : "Everyone is ready" }}</strong>
          <strong v-else>Waiting for the host</strong>
          <span v-if="state.settings?.duel">Duel, {{ timeLabel(state.settings.time) }} rounds</span>
          <span v-else>{{ state.settings ? `${state.settings.count} rounds, ${timeLabel(state.settings.time)} each` : "" }}</span>
        </div>
      </div>
      <div class="rise" style="--i: 10">
        <button class="leave" type="button" @click="emit('leave')">Leave party</button>
      </div>
      <p v-if="connecting" class="note">Reconnecting</p>
    </template>
  </MenuScreen>
</template>

<style scoped>
.group {
  display: grid;
  gap: 8px;
  margin: 0 0 clamp(14px, 2.4vh, 24px);
}

.field {
  display: flex;
  gap: 8px;
  max-width: 470px;
}

.field input {
  flex: 1;
  min-width: 0;
  padding: 9px 12px;
  font: inherit;
  font-size: 15px;
  color: var(--text);
  background: var(--field);
  border: 1px solid var(--border);
  outline: none;
}

.field input:focus {
  border-color: var(--accent);
}

.field input::placeholder {
  color: var(--muted);
}

.field input.code {
  flex: 0 0 120px;
  font-size: 18px;
  letter-spacing: 0.3em;
  text-transform: uppercase;
}

.field input.code::placeholder {
  font-size: 13px;
  letter-spacing: 0.12em;
}

.field button {
  padding: 9px 16px;
  font-size: 13px;
}

.invite {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: 0 0 clamp(14px, 2.4vh, 24px);
  font-size: 14px;
  color: var(--muted);
}

.invite strong {
  color: var(--text);
  letter-spacing: 0.15em;
}

.invite button {
  padding: 7px 14px;
  font-size: 13px;
}

.players {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: 1fr;
  gap: 8px;
  max-width: 560px;
  margin: 0 0 clamp(16px, 2.8vh, 28px);
  padding: 0;
  list-style: none;
}

.players li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  column-gap: 10px;
  padding: 10px 14px;
  background: var(--field);
  border: 1px solid var(--border);
}

.players li.you {
  border-color: var(--party);
}

.players .swatch {
  grid-row: span 2;
  width: 12px;
  height: 12px;
  background: var(--party, transparent);
  border: 1px solid var(--border);
  border-radius: 50%;
}

.players strong {
  overflow: hidden;
  font-size: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.players small {
  font-size: 12px;
  font-weight: 400;
  color: var(--muted);
}

.players span {
  font-size: 12px;
  color: var(--muted);
}

.players li.ready span {
  color: var(--accent);
}

.players li.away {
  opacity: 0.55;
}

.players li.empty {
  border-style: dashed;
  background: none;
}

.players li.empty .swatch {
  grid-row: auto;
}

.modes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  max-width: 560px;
}

.mode {
  display: grid;
  gap: 4px;
  padding: 10px 14px;
  user-select: none;
}

.mode strong {
  font-size: 20px;
}

.mode span {
  font-size: 12px;
}

.game {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}

.game button {
  padding: 7px 14px;
  font-size: 13px;
}

.settings {
  margin: 0;
  font-size: 15px;
}

.controls {
  display: flex;
  align-items: center;
  gap: 24px;
  margin: 0 0 18px;
}

.controls .action.secondary {
  color: var(--text);
  background: rgba(255, 255, 255, 0.1);
  border: 0;
}

.controls .action.secondary:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.2);
  filter: none;
}

.controls .action.secondary:disabled {
  opacity: 1;
  cursor: default;
}

.tick {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: var(--accent);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.meta {
  display: grid;
  gap: 2px;
}

.meta strong {
  font-size: 15px;
}

.meta span {
  font-size: 12px;
  color: var(--muted);
}

.leave {
  padding: 0;
  font-size: 13px;
  color: var(--muted);
  background: none;
  border: none;
  cursor: pointer;
  user-select: none;
}

.invited {
  color: var(--accent);
  letter-spacing: 0.15em;
}

.leave.other {
  margin: 22px 0 0;
}

.leave:hover {
  color: var(--text);
}

.note {
  margin: 12px 0 0;
  font-size: 13px;
  color: var(--muted);
}

.error {
  margin: 16px 0 0;
  font-size: 13px;
  color: var(--error);
}

@media (max-width: 760px) {
  .players {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

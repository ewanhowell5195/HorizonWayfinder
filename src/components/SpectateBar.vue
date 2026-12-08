<script setup>
  import { computed } from "vue"
  import { PARTY_COLOURS } from "../lib/party.js"

  const props = defineProps({ players: Array, you: String, watching: String, shown: Boolean })
  const emit = defineEmits(["watch"])

  const others = computed(() => props.players.filter(player => player.id !== props.you && !player.left))
</script>

<template>
  <div class="spectate panel" :class="{ shown: shown && others.length }">
    <span class="label">Watch</span>
    <button type="button" :class="{ active: !watching }" @click="emit('watch', null)">You</button>
    <button v-for="player in others" :key="player.id" type="button" :class="{ active: watching === player.id }" :disabled="player.guessed" :title="player.guessed ? `${player.name} has guessed` : `Watch ${player.name} look around`" :style="{ '--party': PARTY_COLOURS[player.colour] }" @click="emit('watch', player.id)">
      <i class="swatch"></i>{{ player.name }}<svg v-if="player.guessed" class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5" /></svg>
    </button>
  </div>
</template>

<style scoped>
  .spectate {
    position: fixed;
    left: 50%;
    bottom: 16px;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 6px;
    max-width: calc(100vw - 32px);
    padding: 6px;
    opacity: 0;
    visibility: hidden;
    translate: -50% 12px;
    transition: opacity 0.3s ease, translate 0.3s ease, visibility 0s linear 0.3s;
  }

  .spectate.shown {
    opacity: 1;
    visibility: visible;
    translate: -50% 0;
    transition: opacity 0.3s ease, translate 0.3s ease;
  }

  .label {
    padding: 0 8px 0 6px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--muted);
    user-select: none;
  }

  button {
    --party: var(--accent);
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 8px 14px;
    border: 1px solid transparent;
    color: var(--text);
    background: rgba(255, 255, 255, 0.08);
    font-size: 13px;
    white-space: nowrap;
    user-select: none;
    transition: background 0.2s ease, border-color 0.2s ease, opacity 0.2s ease;
  }

  button:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.16);
  }

  button.active {
    border-color: var(--party);
    background: rgba(255, 255, 255, 0.16);
  }

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .swatch {
    flex: none;
    width: 9px;
    height: 9px;
    background: var(--party);
    border-radius: 50%;
  }

  .tick {
    width: 13px;
    height: 13px;
    margin-left: -2px;
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  @media (hover: none), (max-width: 640px) {
    .spectate {
      bottom: 80px;
    }
  }
</style>

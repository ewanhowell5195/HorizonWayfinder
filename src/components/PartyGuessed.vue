<script setup>
  import { computed } from "vue"
  import { PARTY_COLOURS } from "../lib/party.js"

  const props = defineProps({ players: Array, you: String, shown: Boolean, raised: Boolean })

  const present = computed(() => props.players.filter(player => !player.left))
  const count = computed(() => present.value.filter(player => player.guessed).length)
</script>

<template>
  <div class="guessed panel" :class="{ shown: shown && present.length > 1, raised }" :aria-label="`${count} of ${present.length} guessed`">
    <small class="label">Guessed {{ count }} / {{ present.length }}</small>
    <ul>
      <li v-for="player in present" :key="player.id" :class="{ done: player.guessed }" :style="{ '--party': PARTY_COLOURS[player.colour] }" :title="`${player.name}${player.guessed ? ' has guessed' : ' is still looking'}`">
        <i class="swatch"></i>
        <span class="name">{{ player.name }}<span v-if="player.id === you" class="me"> (you)</span></span>
        <svg v-if="player.guessed" class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5" /></svg>
      </li>
    </ul>
  </div>
</template>

<style scoped>
  .guessed {
    position: fixed;
    left: 16px;
    bottom: 16px;
    z-index: 4;
    display: grid;
    gap: 6px;
    width: 190px;
    padding: 10px 12px;
    pointer-events: none;
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.3s ease, visibility 0s linear 0.3s;
  }

  .guessed.raised {
    bottom: 64px;
  }

  .guessed.shown {
    opacity: 1;
    visibility: visible;
    transition: opacity 0.3s ease;
  }

  .label {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: var(--muted);
  }

  ul {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 9px minmax(0, 1fr) 14px;
    align-items: center;
    column-gap: 8px;
    font-size: 13px;
    color: var(--muted);
    transition: color 0.2s ease;
  }

  li.done {
    color: var(--text);
  }

  .swatch {
    width: 9px;
    height: 9px;
    background: var(--party);
    border-radius: 50%;
    opacity: 0.45;
    transition: opacity 0.2s ease;
  }

  li.done .swatch {
    opacity: 1;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .me {
    color: var(--muted);
  }

  .tick {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  @media (hover: none), (max-width: 640px) {
    .guessed {
      bottom: 76px;
      width: auto;
      padding: 8px 10px;
    }

    .guessed.raised {
      bottom: 120px;
    }

    .label, .name, .tick {
      display: none;
    }

    ul {
      display: flex;
      gap: 8px;
    }

    li {
      display: block;
    }

    .swatch {
      display: block;
      width: 14px;
      height: 14px;
      opacity: 0.3;
      box-shadow: inset 0 0 0 2px var(--party);
      background: transparent;
    }

    li.done .swatch {
      background: var(--party);
    }
  }
</style>

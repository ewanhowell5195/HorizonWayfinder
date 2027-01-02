<script setup>
  import { MAX_PLAYERS } from "../lib/partyRules.js"
  import ArrowIcon from "./ArrowIcon.vue"
  import MenuScreen from "./MenuScreen.vue"
  import NavLink from "./NavLink.vue"

  defineProps({ visible: Boolean, ready: Boolean })
  const emit = defineEmits(["normal", "party"])
</script>

<template>
  <MenuScreen :visible="visible" :width="640">
    <p class="eyebrow rise" style="--i: 1">New game</p>
    <h1 class="screen-title rise" style="--i: 2"><span>Choose</span><span class="outline">Mode</span></h1>
    <div class="picks rise" style="--i: 3">
      <button class="choice pick" type="button" :disabled="!ready" @click="emit('normal')">
        <strong class="caps">Normal<ArrowIcon /></strong>
        <span>Play on your own, with any areas, rules and time limit</span>
        <small>Solo</small>
      </button>
      <NavLink class="choice pick" href="/party" :disabled="!ready" @go="emit('party')">
        <strong class="caps">Party<ArrowIcon /></strong>
        <span>Play the same rounds at the same time as your friends</span>
        <small>Up to {{ MAX_PLAYERS }} players</small>
      </NavLink>
    </div>
  </MenuScreen>
</template>

<style scoped>
  .picks {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    max-width: 640px;
  }

  .pick {
    display: grid;
    align-content: start;
    gap: 6px;
    padding: 22px 20px 20px;
  }

  .pick strong {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 28px;
    color: var(--text);
    transition: color 0.2s ease;
  }

  .pick strong svg {
    color: var(--muted);
    transition: color 0.2s ease, translate 0.25s ease;
  }

  .pick:hover:not(:disabled) strong, .pick:hover:not(:disabled) strong svg {
    color: var(--accent);
  }

  .pick:hover:not(:disabled) strong svg {
    translate: 4px 0;
  }

  .pick span {
    font-size: 13px;
    font-weight: 400;
    line-height: 1.45;
  }

  .pick small {
    margin: 10px 0 0;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.24em;
    text-transform: uppercase;
  }

  @media (max-width: 560px) {
    .picks {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>

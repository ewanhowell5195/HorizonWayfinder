<script setup>
  defineProps({ changed: Boolean, label: String })
  const emit = defineEmits(["reset"])
</script>

<template>
  <button class="reset" type="button" :disabled="!changed" :title="changed ? `Reset ${label}` : null" :aria-label="`Reset ${label}`" @click="emit('reset')">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.64-6.36L3 8.3" /><path d="M3 3v5.3h5.3" /></svg>
  </button>
</template>

<style scoped>
  .reset {
    display: inline-grid;
    place-items: center;
    width: 20px;
    height: 20px;
    margin: -4px 0 -4px 6px;
    padding: 0;
    vertical-align: middle;
    color: var(--muted);
    background: none;
    border: 0;
    user-select: none;
    transition: color 0.2s ease, opacity 0.2s ease, rotate 0.3s ease;
  }

  .reset:disabled {
    opacity: 0;
    pointer-events: none;
  }

  .reset:hover:not(:disabled) {
    color: var(--accent);
    filter: none;
    rotate: -45deg;
  }

  .reset svg {
    width: 13px;
    height: 13px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>

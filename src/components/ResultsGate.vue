<script setup>
  import ArrowIcon from "./ArrowIcon.vue"

  const emit = defineEmits(["show", "play"])
</script>

<template>
  <div class="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
    <div class="gate-panel panel">
      <p class="eyebrow">Shared results</p>
      <h2 id="gate-title" class="caps">You have not played this yet</h2>
      <p class="gate-text">These results show where every photosphere is. Play it first to see how you do.</p>
      <div class="button-row">
        <button class="secondary action" type="button" @click="emit('show')">Show results</button>
        <button class="action" type="button" @click="emit('play')">Play it first<ArrowIcon /></button>
      </div>
    </div>
  </div>
</template>

<style scoped>
  .gate {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    place-items: center;
    padding: 20px;
    background: rgba(0, 0, 0, 0.55);
    animation: gate-in 0.3s ease;
  }

  .gate-panel {
    display: grid;
    justify-items: start;
    gap: 10px;
    width: min(620px, 100%);
    padding: 28px 30px 30px;
  }

  h2 {
    margin: 0;
    font-size: 32px;
    line-height: 1.05;
  }

  .gate-text {
    margin: 0 0 12px;
    font-size: 15px;
    line-height: 1.5;
    color: var(--muted);
  }

  .button-row {
    width: 100%;
  }

  @keyframes gate-in {
    from {
      opacity: 0;
    }
  }
</style>

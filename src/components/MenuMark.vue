<script setup>
  defineProps({ home: Boolean })
  const emit = defineEmits(["mark"])
</script>

<template>
  <div class="menu-mark">
    <a class="mark" :href="home ? null : '/'" :title="home ? null : 'Main menu'" @click.exact="event => emit('mark', event)"><i class="mark-emblem"></i><span class="mark-text">Horizon Wayfinder</span></a>
  </div>
</template>

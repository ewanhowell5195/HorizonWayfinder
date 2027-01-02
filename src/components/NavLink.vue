<script setup>
  const props = defineProps({ href: String, disabled: Boolean })
  const emit = defineEmits(["go"])

  function click(event) {
    if (props.href && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) {
      return
    }
    event.preventDefault()
    if (!props.disabled) {
      emit("go")
    }
  }
</script>

<template>
  <a v-if="href" class="nav-link" :href="href" :aria-disabled="disabled || null" @click="click"><slot /></a>
  <button v-else type="button" :disabled="disabled" @click="click"><slot /></button>
</template>

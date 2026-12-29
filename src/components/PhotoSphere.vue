<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue"
import { createSphere } from "../lib/sphere.js"

const props = defineProps({ active: Boolean, boxed: Boolean, faded: Boolean, bubbles: { type: Array, default: () => [] } })
const emit = defineEmits(["heading", "hold", "frame", "move"])
const canvas = ref(null)
const HOLD_MS = 1000
const pressed = new Set()
let sphere = null
let holdTimer = null

function press(event) {
  pressed.add(event.pointerId)
  if (pressed.size === 1) {
    holdTimer = setTimeout(() => emit("hold", true), HOLD_MS)
  }
}

function release(event) {
  if (!pressed.delete(event.pointerId) || pressed.size) {
    return
  }
  clearTimeout(holdTimer)
  emit("hold", false)
}

function releaseAll() {
  pressed.clear()
  clearTimeout(holdTimer)
  emit("hold", false)
}

onMounted(() => {
  sphere = createSphere(canvas.value, { onHeading: (heading, view) => emit("heading", heading, view), onFrame: framed => emit("frame", framed), onBubble: name => emit("move", name) })
  sphere.setActive(props.active)
  sphere.setBubbles(props.bubbles)
  canvas.value.addEventListener("pointerdown", press)
  addEventListener("pointerup", release)
  addEventListener("pointercancel", release)
  addEventListener("blur", releaseAll)
})

watch(() => props.active, active => sphere?.setActive(active))

watch(() => props.bubbles, bubbles => sphere?.setBubbles(bubbles))

onBeforeUnmount(() => {
  sphere?.destroy()
  clearTimeout(holdTimer)
  removeEventListener("pointerup", release)
  removeEventListener("pointercancel", release)
  removeEventListener("blur", releaseAll)
})

defineExpose({
  decode: (url, onProgress, blob) => sphere.decode(url, onProgress, blob),
  load: (url, blob) => sphere.load(url, blob),
  present: (texture, yaw, pitch) => sphere.present(texture, yaw, pitch),
  swap: texture => sphere.swap(texture),
  discard: texture => sphere.discard(texture),
  setSpare: on => sphere.setSpare(on),
  setThumbs: (image, grid) => sphere.setThumbs(image, grid),
  setDetail: (name, image) => sphere.setDetail(name, image),
  keepDetails: names => sphere.keepDetails(names),
  beginWarp: (name, centred) => sphere.beginWarp(name, centred),
  finishWarp: texture => sphere.finishWarp(texture),
  cancelWarp: () => sphere.cancelWarp(),
  setControls: controls => sphere.setControls(controls),
  setBars: bars => sphere.setBars(bars),
  setOutline: value => sphere.setOutline(value),
  refocus: () => sphere.refocus(),
  follow: target => sphere.follow(target)
})
</script>

<template>
  <canvas ref="canvas" class="sphere" :class="{ boxed, faded }" @contextmenu.prevent></canvas>
</template>

<style scoped>
.sphere {
  position: fixed;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: none;
  transition: opacity 0.2s ease;
}

.sphere.faded {
  opacity: 0;
}

.sphere.boxed {
  position: absolute;
}

.sphere.dragging {
  cursor: grabbing;
}

.sphere.locked {
  cursor: default;
}

.sphere.locked.slack {
  cursor: grab;
}

.sphere.locked.slack.dragging {
  cursor: grabbing;
}

.sphere.following, .sphere.locked.slack.following {
  cursor: default;
}

.sphere.pointing, .sphere.locked.pointing {
  cursor: pointer;
}
</style>

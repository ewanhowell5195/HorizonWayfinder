<script setup>
  import { onBeforeUnmount, onMounted, ref, watch } from "vue"
  import { createCompass } from "../lib/compass.js"
  import { LOW_MEMORY, createSphere } from "../lib/sphere.js"

  const props = defineProps({ active: Boolean })
  const IMAGE = "/about/sphere.avif"
  const FULL = "/photospheres/20261013-123825.avif"
  const DRIFT = 0.04
  const box = ref(null)
  const canvas = ref(null)
  const dial = ref(null)
  const seen = ref(false)
  const touched = ref(false)
  let sphere = null
  let shown = false
  let sharpened = false
  let loads = 0
  const observers = []

  function sharpen() {
    if (LOW_MEMORY || sharpened || !shown || !seen.value) {
      return
    }
    sharpened = true
    const mine = loads
    sphere.decode(FULL).then(bitmap => {
      if (sphere && mine === loads) {
        sphere.swap(sphere.upload(bitmap))
      } else {
        bitmap.close()
      }
    }, error => console.warn(error))
  }

  function load() {
    const mine = ++loads
    sphere?.decode(IMAGE).then(bitmap => {
      if (sphere && mine === loads) {
        sphere.present(sphere.upload(bitmap), 0, 0, { instant: true })
        shown = true
        sharpen()
      } else {
        bitmap.close()
      }
    }, error => console.warn(error))
  }

  function start() {
    if (props.active) {
      load()
    }
  }

  function release() {
    loads++
    shown = false
    sharpened = false
    sphere?.swap(null)
  }

  function update() {
    sphere?.setDrift(props.active && seen.value ? DRIFT : 0)
  }

  function observe(options, callback) {
    const observer = new IntersectionObserver(([entry]) => callback(entry), Object.assign({ root: box.value.closest(".screen") }, options))
    observer.observe(box.value)
    observers.push(observer)
    return observer
  }

  onMounted(() => {
    const compass = createCompass()
    dial.value.append(compass.element)
    sphere = createSphere(canvas.value, { maxPitch: Math.PI / 3, pageScroll: true, onHeading: compass.setHeading })
    sphere.setActive(false)
    sphere.setControls({ pan: true, zoom: false })
    if (document.readyState === "complete") {
      start()
    } else {
      window.addEventListener("load", start, { once: true })
    }
    observe({ threshold: [0, 0.2] }, entry => {
      seen.value = entry.intersectionRatio >= 0.2
      sharpen()
      update()
    })
  })

  watch(() => props.active, active => {
    if (!active) {
      release()
    } else if (!shown && document.readyState === "complete") {
      load()
    }
    update()
  })

  onBeforeUnmount(() => {
    window.removeEventListener("load", start)
    observers.forEach(observer => observer.disconnect())
    sphere?.destroy()
    sphere = null
  })
</script>

<template>
  <div ref="box" class="home-sphere">
    <canvas ref="canvas" @pointerdown="touched = true" @contextmenu.prevent></canvas>
    <div ref="dial" class="dial"></div>
    <span class="hint" :class="{ gone: touched }">Drag to look around</span>
  </div>
</template>

<style scoped>
  .home-sphere {
    --edge: 280px;
    position: relative;
    height: calc(clamp(320px, min(52vw, 64vh), 1400px) + var(--edge) * 0.8);
    background: #000;
    mask-image: url(/about/edge-top.webp), linear-gradient(#000, #000), url(/about/edge-bottom.webp);
    mask-size: calc(var(--edge) * 500 / 280) var(--edge), 100% calc(100% - var(--edge) * 2 + 2px), calc(var(--edge) * 500 / 280) var(--edge);
    mask-position: top left, center, bottom left;
    mask-repeat: repeat-x, no-repeat, repeat-x;
  }

  @media (max-width: 760px) {
    .home-sphere {
      --edge: 168px;
    }
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
    cursor: grab;
    touch-action: pan-y;
  }

  canvas.dragging {
    cursor: grabbing;
  }

  .dial {
    --u: min(100vh / 1080, (100vw - 40px) / 630);
    position: absolute;
    top: calc(var(--edge) * 0.6 + 16px);
    left: 50%;
    width: calc(630 * var(--u));
    translate: -50% 0;
    pointer-events: none;
  }

  .hint {
    position: absolute;
    left: 50%;
    bottom: calc(var(--edge) * 0.6 + 16px);
    translate: -50% 0;
    padding: 8px 16px;
    font-size: 11px;
    letter-spacing: 0.24em;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--text);
    background: rgba(7, 9, 12, 0.6);
    backdrop-filter: blur(6px);
    pointer-events: none;
    user-select: none;
    transition: opacity 0.4s ease;
  }

  .hint.gone {
    opacity: 0;
  }
</style>

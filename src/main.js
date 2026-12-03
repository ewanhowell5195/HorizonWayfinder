import { createApp, nextTick } from "vue"
import App from "./App.vue"
import "./styles.css"

const started = document.querySelector(".prerendered")?.getAnimations({ subtree: true }).find(animation => animation instanceof CSSAnimation)?.startTime

createApp(App).mount("#app")

if (typeof started === "number") {
  await nextTick()
  for (const animation of document.getElementById("app").getAnimations({ subtree: true })) {
    if (animation instanceof CSSAnimation) {
      animation.startTime = started
    }
  }
}

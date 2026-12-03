import { createApp, nextTick } from "vue"
import App from "./App.vue"
import "./styles.css"

const started = Array.from(document.querySelectorAll(".prerendered .rise")).map(element => element.getAnimations()[0]).find(Boolean)?.startTime

createApp(App).mount("#app")

if (typeof started === "number") {
  await nextTick()
  for (const animation of document.querySelector("#app .home")?.getAnimations({ subtree: true }) ?? []) {
    animation.startTime = started
  }
}

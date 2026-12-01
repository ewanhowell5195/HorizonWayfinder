import { createSSRApp, h } from "vue"
import { renderToString } from "vue/server-renderer"
import HomeScreen from "./components/HomeScreen.vue"

export function renderHome(count) {
  return renderToString(createSSRApp({ render: () => h(HomeScreen, { visible: false, count, ready: false, best: null, last: null, average: null }) }))
}

import { createSSRApp, h, provide, ref } from "vue"
import { renderToString } from "vue/server-renderer"
import HomeScreen from "./components/HomeScreen.vue"
import MenuMark from "./components/MenuMark.vue"

export function renderHome(count) {
  return renderToString(createSSRApp({
    setup() {
      provide("firstLoad", ref(true))
      return () => h("div", { class: "prerendered" }, [h(MenuMark, { class: "shown", home: true }), h(HomeScreen, { visible: true, prerendered: true, count, ready: false, best: null, last: null, average: null })])
    }
  }))
}

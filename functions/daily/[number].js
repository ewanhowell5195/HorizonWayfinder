import { renderPage } from "../../node_modules/.prerender/prerender.js"
import { dailyDetail, pageHtml } from "../../src/lib/pages.js"

export function dailyPage(hard) {
  return async function onRequestGet({ request, env, params }) {
    const url = new URL(request.url)
    if (!/^\d+$/.test(params.number)) {
      return env.ASSETS.fetch(request)
    }
    const index = await env.ASSETS.fetch(new URL("/", url))
    if (!index.ok) {
      throw new Error(`index.html: ${index.status}`)
    }
    const app = await renderPage("daily", { number: Number(params.number), search: url.search, hard })
    return new Response(pageHtml(await index.text(), "daily", url.origin, dailyDetail(Number(params.number), url.search, url.origin, hard), app), { headers: { "Content-Type": "text/html; charset=utf-8" } })
  }
}

export const onRequestGet = dailyPage(false)

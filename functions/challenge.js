import { renderPage } from "../node_modules/.prerender/prerender.js"
import { challengeDetail, dailyDetail, pageHtml } from "../src/lib/pages.js"

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url)
  const game = url.pathname.replace(/\/$/, "") === "/game"
  const daily = game && /^\d+$/.test(url.searchParams.get("daily") ?? "") ? Number(url.searchParams.get("daily")) : null
  const detail = daily === null ? challengeDetail(url.search, url.origin) : dailyDetail(daily, "", url.origin, url.searchParams.has("hard"))
  if (!detail) {
    return env.ASSETS.fetch(request)
  }
  const index = await env.ASSETS.fetch(new URL("/", url))
  if (!index.ok) {
    throw new Error(`index.html: ${index.status}`)
  }
  const app = game ? "" : await renderPage("challenge", { search: url.search })
  return new Response(pageHtml(await index.text(), daily === null ? "challenge" : "daily", url.origin, detail, app), { headers: { "Content-Type": "text/html; charset=utf-8" } })
}

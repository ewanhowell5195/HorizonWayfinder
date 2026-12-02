import { dailyDetail, pageHtml } from "../../src/lib/pages.js"

export async function onRequestGet({ request, env, params }) {
  const url = new URL(request.url)
  if (!/^\d+$/.test(params.number)) {
    return env.ASSETS.fetch(request)
  }
  const index = await env.ASSETS.fetch(new URL("/", url))
  if (!index.ok) {
    throw new Error(`index.html: ${index.status}`)
  }
  return new Response(pageHtml(await index.text(), "daily", url.origin, dailyDetail(Number(params.number), url.search, url.origin)), { headers: { "Content-Type": "text/html; charset=utf-8" } })
}

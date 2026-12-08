import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import vue from "@vitejs/plugin-vue"
import { build, defineConfig } from "vite"
import { PAGES, PAGE_ALIASES, challengeDetail, dailyDetail, pageFor, pageHtml, resultsDetail } from "./src/lib/pages.js"

// the routes with a file in functions/
const CHALLENGE_ROUTES = ["challenge", "game"]
const LIVE_SITE = "https://horizonwayfind.ing"
// the port `npx wrangler dev` serves party/ on
const PARTY_DEV = "http://127.0.0.1:8787"
const SPHERES = JSON.parse(await fs.promises.readFile(path.join(import.meta.dirname, "public", "photospheres", "photospheres.json"), "utf8"))
const SPHERE_COUNTS = { both: Object.keys(SPHERES.hzd).length + Object.keys(SPHERES.hfw).length, hzd: Object.keys(SPHERES.hzd).length, hfw: Object.keys(SPHERES.hfw).length }
// functions/ import prerender.js from here
const PRERENDER = path.join(import.meta.dirname, "node_modules", ".prerender")
const ROUTE_SCREENS = { play: "games", setup: "games", game: "games", challenge: "games", map: "map", daily: "daily", privacy: "privacy" }

function minifyJson() {
  let outDir
  return {
    name: "minify-json",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      const files = (await fs.promises.readdir(outDir, { recursive: true })).filter(file => file.endsWith(".json"))
      for (const file of files) {
        const full = path.join(outDir, file)
        await fs.promises.writeFile(full, JSON.stringify(JSON.parse(await fs.promises.readFile(full, "utf8"))))
      }
    }
  }
}

async function buildPrerender(root) {
  const noTooltips = { name: "no-tooltips", enforce: "pre", resolveId: id => id === "easy-tooltips-vue" ? "\0no-tooltips" : null, load: id => id === "\0no-tooltips" ? "export const vTooltip = {}" : null }
  await build({ root, configFile: false, logLevel: "warn", plugins: [vue(), noTooltips], define: { "process.env.NODE_ENV": JSON.stringify("production") }, ssr: { target: "webworker", noExternal: true }, build: { ssr: "src/prerender.js", outDir: PRERENDER, emptyOutDir: true, copyPublicDir: false } })
  return (await import(pathToFileURL(path.join(PRERENDER, "prerender.js")).href)).renderPage
}

function pageStubs() {
  let config
  return {
    name: "page-stubs",
    configResolved(resolved) {
      config = resolved
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const route = req.url.split("?")[0].slice(1)
        const number = /^daily\/(?:hard\/)?(\d+)$/.exec(route)?.[1] ?? (route === "game" ? /[?&]daily=(\d+)/.exec(req.url)?.[1] : undefined)
        const hard = route.startsWith("daily/hard/") || route === "game" && /[?&]hard(?:[=&]|$)/.test(req.url)
        const page = number ? "daily" : pageFor(route)
        if (req.method !== "GET" || !page) {
          next()
          return
        }
        try {
          const index = await server.transformIndexHtml(req.url, await fs.promises.readFile(path.join(config.root, "index.html"), "utf8"))
          res.setHeader("Content-Type", "text/html; charset=utf-8")
          const origin = `${req.headers["x-forwarded-proto"] || "http"}://${req.headers["x-forwarded-host"] || req.headers.host}`
          if (number) {
            res.end(pageHtml(index, "daily", origin, dailyDetail(Number(number), req.url, origin, hard)))
            return
          }
          if (route === "results") {
            res.end(pageHtml(index, "results", origin, resultsDetail(req.url.split("?")[1] ?? "", origin) ?? {}))
            return
          }
          const detail = CHALLENGE_ROUTES.includes(route) ? challengeDetail(req.url, origin) : null
          res.end(pageHtml(index, detail ? "challenge" : page, origin, detail ?? {}))
        } catch (error) {
          next(error)
        }
      })
    },
    async closeBundle() {
      if (config.command !== "build") {
        return
      }
      const outDir = path.resolve(config.root, config.build.outDir)
      const renderPage = await buildPrerender(config.root)
      const file = path.join(outDir, "index.html")
      const index = await fs.promises.readFile(file, "utf8")
      for (const [route, page] of Object.keys(PAGES).map(page => [page, page]).concat(Object.entries(PAGE_ALIASES))) {
        const app = ROUTE_SCREENS[route] ? await renderPage(ROUTE_SCREENS[route], { counts: SPHERE_COUNTS }) : ""
        await fs.promises.writeFile(path.join(outDir, `${route}.html`), pageHtml(index, page, LIVE_SITE, {}, app))
      }
      if (!index.includes(`<div id="app"></div>`)) {
        throw new Error("index.html has no empty #app to put the rendered home page in")
      }
      const home = await renderPage("home", { counts: SPHERE_COUNTS })
      await fs.promises.writeFile(file, index.replace(`<div id="app"></div>`, () => `<div id="app">${home}</div>`))
    }
  }
}

function reloadWebGL() {
  const owners = ["App.vue", "MapView.vue", "PhotoSphere.vue", "SlideBackdrop.vue"]
  const scripts = new Map()
  const scriptOf = code => code.match(/<script[\s\S]*?<\/script>/)?.[0]
  return {
    name: "reload-webgl",
    apply: "serve",
    enforce: "pre",
    transform(code, id) {
      if (owners.includes(path.basename(id))) {
        scripts.set(id, scriptOf(code))
      }
    },
    async handleHotUpdate({ file, server, read }) {
      const name = path.basename(file)
      let reload = file.includes("/src/lib/")
      if (owners.includes(name)) {
        const script = scriptOf(await read())
        reload = scripts.has(file) && scripts.get(file) !== script
        scripts.set(file, script)
      }
      if (reload) {
        server.ws.send({ type: "full-reload" })
        return []
      }
    }
  }
}

function hoverOnly() {
  return {
    postcssPlugin: "hover-only",
    Rule(rule, { AtRule }) {
      if (rule.parent.type === "atrule" && rule.parent.params === "(hover: hover)") {
        return
      }
      const hover = rule.selectors.filter(selector => selector.includes(":hover"))
      if (!hover.length) {
        return
      }
      const media = new AtRule({ name: "media", params: "(hover: hover)" })
      media.append(rule.clone({ selectors: hover }))
      rule.after(media)
      const rest = rule.selectors.filter(selector => !selector.includes(":hover"))
      if (rest.length) {
        rule.selectors = rest
      } else {
        rule.remove()
      }
    }
  }
}

function readOnlyApi() {
  return {
    name: "read-only-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.method !== "POST" || !req.url.startsWith("/api/")) {
          next()
          return
        }
        try {
          let body = ""
          for await (const chunk of req) {
            body += chunk
          }
          if (req.url.startsWith("/api/daily")) {
            const { day, score, mode } = JSON.parse(body || "{}")
            const response = await fetch(`${LIVE_SITE}/api/daily?${new URLSearchParams({ day, score, mode, unsaved: "" })}`)
            res.statusCode = response.status
            res.setHeader("Content-Type", "application/json")
            res.end(await response.text())
            return
          }
          res.statusCode = 204
          res.end()
        } catch (error) {
          next(error)
        }
      })
    }
  }
}

export default defineConfig({
  plugins: [reloadWebGL(), vue(), minifyJson(), pageStubs(), readOnlyApi()],
  define: { __SPHERE_COUNTS__: SPHERE_COUNTS },
  css: { postcss: { plugins: [hoverOnly()] } },
  server: { host: "127.0.0.1", port: 9123, strictPort: true, proxy: { "/api/party": { target: PARTY_DEV, ws: true, changeOrigin: true, rewrite: url => url.replace(/^\/api/, "") }, "/api": { target: LIVE_SITE, changeOrigin: true } } }
})

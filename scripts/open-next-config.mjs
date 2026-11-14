// Ploy's builder writes a default open-next.config.ts before `npm run build` and
// bundles it afterwards, so the build script is the only place the app can set
// OpenNext options. "onStart" evaluates every route while the worker loads
// (5 s startup CPU budget) instead of inside the first request (1 s on Free),
// which is where cold starts were exceeding the limit. The generated file is
// kept and only gains the option, so Ploy's own adapter settings survive.
import { existsSync, readFileSync, writeFileSync } from "node:fs"

const file = new URL("../open-next.config.ts", import.meta.url)
const option = `routePreloadingBehavior: "onStart"`
const fallback = `import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({ ${option} });
`
const current = existsSync(file) ? readFileSync(file, "utf8") : ""
console.log(`open-next.config.ts before:\n${current || "(none)"}`)

const next = current.includes("routePreloadingBehavior")
  ? current
  : /defineCloudflareConfig\(\s*\{/.test(current)
    ? current.replace(/defineCloudflareConfig\(\s*\{/, (m) => `${m} ${option},`)
    : /defineCloudflareConfig\(\s*\)/.test(current)
      ? current.replace(
          /defineCloudflareConfig\(\s*\)/,
          `defineCloudflareConfig({ ${option} })`
        )
      : fallback

writeFileSync(file, next)
console.log(`open-next.config.ts after:\n${next}`)

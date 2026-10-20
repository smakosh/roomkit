// Ploy's builder writes a default open-next.config.ts before `npm run build` and
// bundles it afterwards, so the build script is the only place the app can set
// OpenNext options. "onStart" evaluates every route while the worker loads
// (5 s startup CPU budget) instead of inside the first request (1 s on Free),
// which is where cold starts were exceeding the limit.
import { writeFileSync } from "node:fs"

writeFileSync(
  new URL("../open-next.config.ts", import.meta.url),
  `import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({ routePreloadingBehavior: "onStart" });
`
)

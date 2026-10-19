import "server-only"

interface CloudflareContext {
  env: Record<string, unknown> & { ASSETS?: { fetch: typeof fetch } }
  ctx: { waitUntil(p: Promise<unknown>): void }
}

// OpenNext runs every request inside an AsyncLocalStorage store exposed under this symbol.
export function cloudflareContext(): CloudflareContext | undefined {
  return (globalThis as Record<symbol, CloudflareContext | undefined>)[
    Symbol.for("__cloudflare-context__")
  ]
}

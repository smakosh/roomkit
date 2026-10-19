import "server-only"

import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres"
import { after } from "next/server"
import { Pool } from "pg"

import { cloudflareContext } from "@/lib/server/cloudflare"

import * as schema from "./schema"

export type Db = NodePgDatabase<typeof schema>

function connect(max: number) {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max })
  return { pool, db: drizzle(pool, { schema }) }
}

// Workers forbid reusing a socket across requests, so on Cloudflare every request
// gets its own small pool that is closed once the response has been sent.
// Outside Workers (next dev, scripts, build) a single shared pool is reused.
const perRequest = new WeakMap<object, Db>()
const globalForDb = globalThis as unknown as { db?: Db }

function current(): Db {
  const scope = cloudflareContext()
  if (!scope) return (globalForDb.db ??= connect(5).db)
  let db = perRequest.get(scope)
  if (!db) {
    const conn = connect(2)
    db = conn.db
    perRequest.set(scope, db)
    try {
      after(() => conn.pool.end())
    } catch {
      // outside a Next request scope (e.g. build-time); let GC reclaim the pool
    }
  }
  return db
}

export const db = new Proxy({} as Db, {
  get(_, prop) {
    const target = current()
    const value = Reflect.get(target, prop)
    return typeof value === "function" ? value.bind(target) : value
  },
})

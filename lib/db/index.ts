import "server-only"

import { getPloyContext } from "@meetploy/nextjs"
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1"

import * as schema from "./schema"

export type Db = DrizzleD1Database<typeof schema>

// The DB binding is request-scoped on Ploy, so the drizzle instance is built lazily
// from the current request context on every access.
export const db = new Proxy({} as Db, {
  get(_, prop) {
    const target = drizzle(getPloyContext().env.DB, { schema })
    const value = Reflect.get(target, prop)
    return typeof value === "function" ? value.bind(target) : value
  },
})

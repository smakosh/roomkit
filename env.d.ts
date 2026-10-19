import type { Database } from "@meetploy/types"

declare module "@meetploy/nextjs" {
  interface PloyEnv {
    DB: Database
  }
}

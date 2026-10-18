import "server-only"

import { productsFor } from "@/lib/server/ikea"
import type { Home } from "@/lib/types"

export function withProducts(home: Home): Home {
  return {
    ...home,
    data: {
      ...home.data,
      rooms: home.data.rooms.map((r) => ({
        ...r,
        design: { ...r.design, products: productsFor(r.design.items) },
      })),
    },
  }
}

export const headerUser = (
  session: { user: { name: string; email: string } } | null
) => (session ? { name: session.user.name, email: session.user.email } : null)

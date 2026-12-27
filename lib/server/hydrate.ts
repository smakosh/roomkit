import "server-only"

import data from "@/data/ikea/retired.json"
import { PRODUCTS } from "@/lib/catalog"
import { productsFor } from "@/lib/server/ikea"
import type {
  Home,
  PlacedOverride,
  RoomDesign,
  RoomSize,
  RoomType,
  Turn,
} from "@/lib/types"

interface OldPiece {
  key: string
  symbol: string
  x: number
  y: number
  z: number
}

const OLD_UNIT = 200
const OLD_TURN: Record<string, Turn> = { z: 0, x: 1, nz: 2, nx: 3 }
const OLD_SIZE: Partial<Record<RoomType, RoomSize>> = {
  bathroom: { w: 600, d: 400 },
  nursery: { w: 600, d: 400 },
  entryway: { w: 600, d: 400 },
  laundry: { w: 600, d: 400 },
  closet: { w: 600, d: 400 },
  balcony: { w: 600, d: 400 },
  studio: { w: 800, d: 600 },
  garden: { w: 800, d: 600 },
}

const RETIRED = data as unknown as Record<
  string,
  [to: string, w: number, d: number]
>

// A piece IKEA stopped selling becomes the closest one it still sells.
function replaceRetired(room: RoomDesign): RoomDesign {
  const layout = room.layout ?? []
  const ids = [
    ...room.design.items.map((i) => i.productId),
    ...layout.flatMap((o) => (o.productId ? [o.productId] : [])),
  ]
  const taken = new Set(ids)
  const swaps = new Map<string, string>()
  for (const id of new Set(ids)) {
    const to = PRODUCTS.has(id) ? undefined : RETIRED[id]?.[0]
    if (!to || taken.has(to) || !PRODUCTS.has(to)) continue
    taken.add(to)
    swaps.set(id, to)
  }
  if (!swaps.size) return room
  const now = (id: string) => swaps.get(id) ?? id
  const { tints } = room.finish ?? {}
  return {
    ...room,
    design: {
      ...room.design,
      items: room.design.items.map((i) => ({
        ...i,
        productId: now(i.productId),
      })),
    },
    layout: layout.map((o) => {
      const [id, n] = o.key.split("#")
      const to = swaps.get(id)
      if (!to) return o
      const { dims } = PRODUCTS.get(to)!
      const [, w, d] = RETIRED[id]
      const side = o.turn % 2
      return {
        ...o,
        key: `${to}#${n}`,
        ...(o.productId ? { productId: now(o.productId) } : {}),
        x: Math.max(0, o.x + (side ? d - dims.d : w - dims.w) / 2),
        z: Math.max(0, o.z + (side ? w - dims.w : d - dims.d) / 2),
      }
    }),
    ...(tints
      ? {
          finish: {
            ...room.finish,
            tints: Object.fromEntries(
              Object.entries(tints).map(([id, c]) => [now(id), c])
            ),
          },
        }
      : {}),
  }
}

// Homes saved before October 2026 store sprite names and 2 m grid units.
function modernise(room: RoomDesign): RoomDesign {
  const layout = room.layout as unknown as (PlacedOverride | OldPiece)[]
  if (!layout?.some((p) => "symbol" in p)) return room
  const seen = new Map<string, number>()
  const next: PlacedOverride[] = []
  for (const p of layout) {
    if (!("symbol" in p)) continue
    const m = /^(ikea-\w+)-(nz|nx|z|x)$/.exec(p.symbol)
    if (!m || !(PRODUCTS.has(m[1]) || RETIRED[m[1]])) continue
    const n = (seen.get(m[1]) ?? 0) + 1
    seen.set(m[1], n)
    next.push({
      key: `${m[1]}#${n}`,
      x: p.x * OLD_UNIT,
      y: Math.max(0, (p.y - 0.05) * OLD_UNIT),
      z: p.z * OLD_UNIT,
      turn: OLD_TURN[m[2]],
    })
  }
  return {
    ...room,
    size: room.size ?? OLD_SIZE[room.answers.room] ?? { w: 600, d: 600 },
    layout: next,
  }
}

const GROUND = { id: "ground", name: "Ground floor" }

export function withProducts(home: Home): Home {
  const floors = home.data.floors.length ? home.data.floors : [GROUND]
  const rooms = home.data.rooms.map(modernise).map((saved) => {
    const r = replaceRetired(saved)
    // A room on a floor that is gone moves to the first one, where it can be found.
    const known = floors.some((f) => f.id === r.floorId)
    const products = productsFor(r.design.items)
    const seen = new Set(products.map((p) => p.id))
    const extra = productsFor(
      (r.layout ?? []).flatMap((o) =>
        "productId" in o && o.productId && !seen.has(o.productId)
          ? [{ productId: o.productId }]
          : []
      )
    )
    return {
      ...r,
      floorId: known ? r.floorId : floors[0].id,
      design: {
        ...r.design,
        items: r.design.items.filter((i) => seen.has(i.productId)),
        products: [...products, ...extra],
      },
    }
  })
  return { ...home, data: { ...home.data, floors, rooms } }
}

export const headerUser = (
  session: { user: { name: string; email: string } } | null
) => (session ? { name: session.user.name, email: session.user.email } : null)

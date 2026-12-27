import "server-only"

import data from "@/data/ikea/demo.json"
import { DEMO, MANUAL, SHELF } from "@/lib/demo"
import { PALETTES } from "@/lib/options"
import type { Product, RoomDesign, RoomType } from "@/lib/types"

export type DemoRoom = RoomDesign

const PIECES = new Map(
  (data as unknown as Product[]).map((p) => [p.id.replace("ikea-", ""), p])
)
const pick = (ids: string[]) =>
  ids.map((id) => PIECES.get(id)).filter((p): p is Product => Boolean(p))

const room = ([id, kind, palette, ids, o]: (typeof DEMO)[number]): DemoRoom => {
  const products = pick(ids)
  return {
    id,
    floorId: "demo",
    createdAt: "2026-12-26T00:00:00.000Z",
    answers: {
      room: kind,
      style: "scandinavian",
      palette,
      lighting: o.lighting ?? "daylight",
      budget: "balanced",
      focus: "everyday life",
      size: o.size,
    },
    size: o.size,
    ...(o.finish ? { finish: o.finish } : {}),
    ...(o.layout ? { layout: o.layout } : {}),
    design: {
      title: "Demo flat",
      summary: "",
      palette: {
        ...PALETTES[palette].colors,
        ...(o.wall ? { wall: o.wall } : {}),
        ...(o.floor ? { floor: o.floor } : {}),
      },
      lighting: o.lighting ?? "daylight",
      items: products.map((p) => ({ productId: p.id, reason: "" })),
      products,
      engine: { mode: "instant", model: "roomkit-match", ms: 0 },
    },
  }
}

let flat: DemoRoom[] | null = null

export function demoFlat(): DemoRoom[] {
  flat ??= DEMO.map(room)
  return flat
}

export const demoRoom = (kind: RoomType) =>
  demoFlat().find((r) => r.answers.room === kind)!

export const demoShelf = () => pick(SHELF)
export const demoManual = () => PIECES.get(MANUAL)!

import { PRODUCTS } from "./catalog"
import { DEFAULT_COUNTRY } from "./countries"
import {
  applyLayout,
  compose,
  layoutDiff,
  quantities,
  type Composition,
} from "./layout"
import { roomLabel } from "./options"
import type {
  Floor,
  Home,
  HomeData,
  RoomDesign,
  LocalizedProduct,
} from "./types"

export const FLOOR_NAMES = [
  "Ground floor",
  "First floor",
  "Second floor",
  "Third floor",
  "Basement",
  "Attic",
  "Outside",
]

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)

export function newHome(country = DEFAULT_COUNTRY): Home {
  const now = new Date().toISOString()
  return {
    id: uid(),
    title: "My home",
    country,
    public: false,
    slug: "",
    createdAt: now,
    updatedAt: now,
    data: { floors: [{ id: uid(), name: FLOOR_NAMES[0] }], rooms: [] },
  }
}

export function nextFloorName(floors: Floor[]) {
  const used = new Set(floors.map((f) => f.name))
  return FLOOR_NAMES.find((n) => !used.has(n)) ?? `Floor ${floors.length + 1}`
}

export function roomName(room: RoomDesign, all: RoomDesign[]) {
  const same = all.filter(
    (r) => r.floorId === room.floorId && r.answers.room === room.answers.room
  )
  const label = roomLabel(room.answers.room)
  if (same.length < 2) return label
  return `${label} ${same.indexOf(room) + 1}`
}

export const sizeOfRoom = (room: Pick<RoomDesign, "size" | "answers">) =>
  room.size ?? room.answers.size

export function composeDesign(room: RoomDesign): {
  original: Composition
  composition: Composition
} {
  const original = compose(
    room.answers.room,
    room.design.items,
    sizeOfRoom(room)
  )
  return { original, composition: applyLayout(original, room.layout) }
}

export const saveLayout = (original: Composition, composition: Composition) => {
  const diff = layoutDiff(original, composition)
  return diff.length ? diff : undefined
}

export interface Line {
  productId: string
  count: number
  each: number
  total: number
}

export function linesOf(
  design: RoomDesign["design"],
  composition: Composition
): Line[] {
  const count = quantities(composition)
  return design.items.flatMap(({ productId }) => {
    const p = PRODUCTS.get(productId)
    if (!p) return []
    const n = Math.max(1, count.get(productId) ?? 0)
    return [{ productId, count: n, each: p.price, total: p.price * n }]
  })
}

export function sumOf(
  lines: Line[],
  local: (id: string) => LocalizedProduct | undefined
) {
  const here = lines.map((l) => local(l.productId))
  const currency = here[0]?.currency
  const known =
    currency !== undefined &&
    currency !== "USD" &&
    here.every((p) => p?.price && p.currency === currency)
  const value = lines.reduce(
    (s, l, i) => s + (known ? (here[i]?.price ?? 0) : l.each) * l.count,
    0
  )
  return {
    value: Math.round(value * 100) / 100,
    currency: known ? currency : "USD",
  }
}

export function roomTotal(room: RoomDesign) {
  return linesOf(room.design, composeDesign(room).composition).reduce(
    (s, l) => s + l.total,
    0
  )
}

export function homeTotal(data: HomeData) {
  return data.rooms.reduce((s, r) => s + roomTotal(r), 0)
}

export const roomsOnFloor = (data: HomeData, floorId: string) =>
  data.rooms.filter((r) => r.floorId === floorId)

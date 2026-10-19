import { PRODUCTS } from "./catalog"
import { DEFAULT_COUNTRY } from "./countries"
import { applyLayout, composeRoom, type Composition } from "./layout"
import { roomLabel } from "./options"
import type { Floor, Home, HomeData, RoomDesign } from "./types"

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

export function composeDesign(room: RoomDesign): {
  original: Composition
  composition: Composition
} {
  const original = composeRoom(room.answers.room, room.design.items)
  return { original, composition: applyLayout(original, room.layout) }
}

export function roomTotal(room: RoomDesign) {
  const own = new Map(room.design.products?.map((p) => [p.id, p]) ?? [])
  return room.design.items.reduce(
    (s, i) =>
      s +
      (own.get(i.productId)?.price ?? PRODUCTS.get(i.productId)?.price ?? 0),
    0
  )
}

export function homeTotal(data: HomeData) {
  return data.rooms.reduce((s, r) => s + roomTotal(r), 0)
}

export const roomsOnFloor = (data: HomeData, floorId: string) =>
  data.rooms.filter((r) => r.floorId === floorId)

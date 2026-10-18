import type { Category, Product, RoomType } from "./types"

export const MAX_ITEMS = 6
export const MIN_ITEMS = 4

export const ESSENTIALS: Record<RoomType, Category[][]> = {
  living: [["sofa"], ["coffee-table"]],
  bedroom: [["bed"], ["nightstand"]],
  kitchen: [["fridge"], ["stove"], ["sink"]],
  bathroom: [["vanity"], ["toilet"], ["bathtub", "shower"]],
  dining: [["dining-table"], ["dining-chair"]],
  office: [["desk"], ["desk-chair"]],
  kids: [["bed"], ["shelving", "dresser"]],
  nursery: [["crib"], ["dresser"]],
  entryway: [
    ["shoe-storage", "bench"],
    ["coat-rack", "mirror"],
  ],
  laundry: [["laundry"], ["shelving", "upper-cabinet"]],
  studio: [["bed"], ["sofa"], ["dining-table", "desk"]],
  closet: [["wardrobe"], ["dresser", "mirror"]],
  balcony: [["dining-chair", "armchair", "lounger"], ["plant"]],
  garden: [["sofa", "lounger", "dining-table"], ["plant"]],
}

export const ROOM_CATEGORIES: Record<RoomType, Category[]> = {
  living: [
    "sofa",
    "coffee-table",
    "armchair",
    "media",
    "tv",
    "rug",
    "lamp-floor",
    "shelving",
    "side-table",
    "plant",
    "ottoman",
    "lamp-table",
    "lamp-ceiling",
    "lamp-wall",
    "sideboard",
    "audio",
    "decor",
  ],
  bedroom: [
    "bed",
    "nightstand",
    "wardrobe",
    "dresser",
    "lamp-table",
    "rug",
    "mirror",
    "armchair",
    "lamp-floor",
    "bench",
    "plant",
    "lamp-ceiling",
    "lamp-wall",
    "desk",
    "shelving",
    "decor",
  ],
  kitchen: [
    "fridge",
    "stove",
    "sink",
    "dining-table",
    "dining-chair",
    "counter",
    "upper-cabinet",
    "hood",
    "bar",
    "bar-stool",
    "lamp-ceiling",
    "appliance",
    "bin",
    "plant",
    "rug",
  ],
  bathroom: [
    "vanity",
    "toilet",
    "bathtub",
    "shower",
    "mirror",
    "bath-storage",
    "rug",
    "bin",
    "laundry",
    "plant",
    "lamp-wall",
    "lamp-ceiling",
  ],
  dining: [
    "dining-table",
    "dining-chair",
    "lamp-ceiling",
    "sideboard",
    "rug",
    "shelving",
    "plant",
    "lamp-floor",
    "bar",
    "bar-stool",
    "decor",
    "mirror",
  ],
  office: [
    "desk",
    "desk-chair",
    "shelving",
    "lamp-table",
    "lamp-floor",
    "computer",
    "armchair",
    "rug",
    "plant",
    "dresser",
    "lamp-ceiling",
    "side-table",
    "bin",
  ],
  kids: [
    "bed",
    "shelving",
    "dresser",
    "desk",
    "desk-chair",
    "rug",
    "lamp-table",
    "nightstand",
    "bench",
    "armchair",
    "lamp-ceiling",
    "wardrobe",
    "plant",
  ],
  nursery: [
    "crib",
    "dresser",
    "armchair",
    "rug",
    "shelving",
    "lamp-floor",
    "ottoman",
    "lamp-ceiling",
    "nightstand",
    "wardrobe",
    "plant",
    "laundry",
  ],
  entryway: [
    "shoe-storage",
    "bench",
    "coat-rack",
    "mirror",
    "rug",
    "side-table",
    "lamp-table",
    "lamp-ceiling",
    "plant",
    "shelving",
    "decor",
  ],
  laundry: [
    "laundry",
    "shelving",
    "upper-cabinet",
    "bin",
    "counter",
    "sink",
    "lamp-ceiling",
    "bath-storage",
    "rug",
    "plant",
  ],
  studio: [
    "bed",
    "sofa",
    "dining-table",
    "desk",
    "dining-chair",
    "desk-chair",
    "shelving",
    "rug",
    "lamp-floor",
    "coffee-table",
    "wardrobe",
    "nightstand",
    "plant",
    "lamp-ceiling",
    "media",
  ],
  closet: [
    "wardrobe",
    "dresser",
    "mirror",
    "bench",
    "ottoman",
    "shoe-storage",
    "rug",
    "lamp-ceiling",
    "coat-rack",
    "lamp-floor",
  ],
  balcony: [
    "dining-table",
    "dining-chair",
    "armchair",
    "lounger",
    "side-table",
    "plant",
    "rug",
    "lamp-floor",
    "bench",
    "shelving",
  ],
  garden: [
    "sofa",
    "lounger",
    "dining-table",
    "dining-chair",
    "armchair",
    "coffee-table",
    "side-table",
    "bench",
    "plant",
    "rug",
    "lamp-floor",
    "shelving",
    "bar",
    "bar-stool",
  ],
}

export const REQUIRES: Partial<Record<Category, Category[]>> = {
  tv: ["media", "side-table"],
  "desk-chair": ["desk"],
  computer: ["desk"],
  "dining-chair": ["dining-table"],
  "bar-stool": ["bar"],
  hood: ["stove"],
  "upper-cabinet": ["counter", "sink"],
  appliance: ["counter", "sink"],
  "lamp-table": ["nightstand", "side-table", "desk", "media"],
}

export function selectItems<T extends { p: Product }>(
  room: RoomType,
  primary: T[],
  fallback: T[] = [],
  min = MAX_ITEMS
) {
  const chosen: T[] = []
  const used = new Set<Category>()
  const allowed = (e: T) => {
    if (used.has(e.p.category) || chosen.some((c) => c.p.id === e.p.id))
      return false
    const needs = REQUIRES[e.p.category]
    if (needs && !needs.some((c) => used.has(c))) return false
    if (e.p.category === "bathtub" && used.has("shower")) return false
    if (e.p.category === "shower" && used.has("bathtub")) return false
    return true
  }
  const take = (e: T) => {
    chosen.push(e)
    used.add(e.p.category)
  }
  for (const group of ESSENTIALS[room]) {
    if (group.some((c) => used.has(c))) continue
    const best = [...primary, ...fallback].find(
      (e) => group.includes(e.p.category) && allowed(e)
    )
    if (best) take(best)
  }
  const hostFor = (e: T) => {
    const needs = REQUIRES[e.p.category]
    if (!needs || needs.some((c) => used.has(c))) return null
    return (
      [...primary, ...fallback].find(
        (h) => needs.includes(h.p.category) && allowed(h)
      ) ?? null
    )
  }
  const fill = (list: T[], limit: number, pullHosts: boolean) => {
    for (const e of list) {
      if (chosen.length >= limit) break
      if (allowed(e)) {
        take(e)
        continue
      }
      if (!pullHosts || chosen.length > limit - 2) continue
      const host = hostFor(e)
      if (!host) continue
      take(host)
      if (allowed(e)) take(e)
    }
  }
  fill(primary, MAX_ITEMS, true)
  fill(fallback, Math.min(MAX_ITEMS, min), false)
  return chosen
}

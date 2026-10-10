import type { Category, Product, RoomType } from "./types"

export const MAX_ITEMS = 6
export const MIN_ITEMS = 4

export const ESSENTIALS: Record<RoomType, Category[][]> = {
  living: [["sofa"], ["coffee-table"]],
  bedroom: [["bed"], ["nightstand"]],
  kitchen: [["fridge"], ["stove"], ["sink"]],
  bathroom: [["vanity"], ["toilet"], ["bathtub", "shower"]],
}

export const REQUIRES: Partial<Record<Category, Category[]>> = {
  tv: ["media", "side-table"],
  "desk-chair": ["desk"],
  computer: ["desk"],
  "dining-chair": ["dining-table"],
  "bar-stool": ["bar"],
  hood: ["stove"],
  mirror: ["vanity"],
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

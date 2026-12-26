import type { Answers, Category, Product, RoomType } from "./types"

export const MAX_ITEMS = 6
export const MIN_ITEMS = 4

export const ESSENTIALS: Record<RoomType, Category[][]> = {
  living: [["sofa"], ["coffee-table"]],
  bedroom: [["bed"], ["nightstand"]],
  kitchen: [["sink"], ["stove"], ["counter"]],
  bathroom: [["vanity"], ["mirror", "bath-storage"]],
  dining: [["dining-table"], ["dining-chair"]],
  office: [["desk"], ["desk-chair"]],
  kids: [["bed"], ["shelving", "dresser"]],
  nursery: [["crib"], ["dresser"]],
  entryway: [
    ["shoe-storage", "bench"],
    ["mirror", "coat-rack"],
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
    "rug",
    "lamp-floor",
    "shelving",
    "side-table",
    "plant",
    "ottoman",
    "wall-art",
    "curtain",
    "lamp-table",
    "lamp-ceiling",
    "cushion",
    "sideboard",
    "wall-shelf",
    "lamp-wall",
    "audio",
    "decor",
    "basket",
  ],
  bedroom: [
    "bed",
    "nightstand",
    "wardrobe",
    "dresser",
    "lamp-table",
    "rug",
    "mirror",
    "curtain",
    "armchair",
    "lamp-floor",
    "bench",
    "wall-art",
    "plant",
    "lamp-ceiling",
    "lamp-wall",
    "dressing-table",
    "desk",
    "cushion",
    "shelving",
    "wall-shelf",
    "decor",
    "basket",
  ],
  kitchen: [
    "fridge",
    "stove",
    "sink",
    "counter",
    "upper-cabinet",
    "hood",
    "dining-table",
    "dining-chair",
    "bar",
    "bar-stool",
    "pantry",
    "cart",
    "lamp-ceiling",
    "appliance",
    "bin",
    "plant",
    "wall-shelf",
    "rug",
  ],
  bathroom: [
    "vanity",
    "mirror",
    "bath-storage",
    "laundry",
    "cart",
    "rug",
    "lamp-wall",
    "stool",
    "plant",
    "bin",
    "lamp-ceiling",
    "basket",
  ],
  dining: [
    "dining-table",
    "dining-chair",
    "lamp-ceiling",
    "sideboard",
    "rug",
    "wall-art",
    "shelving",
    "curtain",
    "plant",
    "lamp-floor",
    "high-chair",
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
    "wall-shelf",
    "armchair",
    "rug",
    "plant",
    "dresser",
    "wall-art",
    "curtain",
    "lamp-ceiling",
    "side-table",
    "bin",
    "basket",
  ],
  kids: [
    "bed",
    "shelving",
    "dresser",
    "desk",
    "desk-chair",
    "rug",
    "play",
    "lamp-table",
    "nightstand",
    "stool",
    "bench",
    "armchair",
    "basket",
    "lamp-ceiling",
    "wardrobe",
    "curtain",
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
    "play",
    "basket",
    "curtain",
    "lamp-ceiling",
    "nightstand",
    "wardrobe",
    "wall-art",
    "plant",
  ],
  entryway: [
    "shoe-storage",
    "bench",
    "coat-rack",
    "mirror",
    "rug",
    "side-table",
    "lamp-table",
    "wall-art",
    "lamp-ceiling",
    "plant",
    "stool",
    "shelving",
    "basket",
    "decor",
  ],
  laundry: [
    "laundry",
    "shelving",
    "upper-cabinet",
    "bin",
    "counter",
    "basket",
    "cart",
    "wall-shelf",
    "lamp-ceiling",
    "rug",
    "plant",
  ],
  studio: [
    "bed",
    "sofa",
    "dining-table",
    "dining-chair",
    "shelving",
    "rug",
    "lamp-floor",
    "coffee-table",
    "wardrobe",
    "media",
    "desk",
    "desk-chair",
    "nightstand",
    "curtain",
    "plant",
    "lamp-ceiling",
    "wall-art",
    "cushion",
  ],
  closet: [
    "wardrobe",
    "dresser",
    "mirror",
    "ottoman",
    "bench",
    "shoe-storage",
    "rug",
    "stool",
    "basket",
    "lamp-ceiling",
    "coat-rack",
    "lamp-floor",
  ],
  balcony: [
    "dining-chair",
    "dining-table",
    "armchair",
    "lounger",
    "side-table",
    "plant",
    "rug",
    "lamp-table",
    "bench",
    "stool",
    "shelving",
  ],
  garden: [
    "sofa",
    "dining-table",
    "dining-chair",
    "lounger",
    "armchair",
    "coffee-table",
    "grill",
    "parasol",
    "side-table",
    "ottoman",
    "bench",
    "plant",
    "rug",
    "lamp-table",
    "shelving",
    "bar",
    "bar-stool",
  ],
}

export const FINISHING: Record<RoomType, Category[][]> = {
  living: [
    ["rug"],
    ["curtain"],
    ["wall-art"],
    ["cushion"],
    ["plant"],
    ["lamp-floor", "lamp-ceiling"],
  ],
  bedroom: [
    ["lamp-table"],
    ["rug"],
    ["curtain"],
    ["wall-art"],
    ["plant"],
    ["lamp-ceiling"],
  ],
  kitchen: [
    ["upper-cabinet"],
    ["hood"],
    ["lamp-ceiling"],
    ["appliance"],
    ["bin"],
  ],
  bathroom: [["rug"], ["plant"], ["basket", "laundry"], ["lamp-wall"]],
  dining: [["lamp-ceiling"], ["rug"], ["wall-art"], ["curtain"], ["plant"]],
  office: [
    ["lamp-table"],
    ["rug"],
    ["wall-shelf", "wall-art"],
    ["plant"],
    ["curtain"],
  ],
  kids: [["rug"], ["curtain"], ["play"], ["lamp-ceiling"], ["basket"]],
  nursery: [["rug"], ["curtain"], ["play"], ["lamp-ceiling"], ["wall-art"]],
  entryway: [["rug"], ["wall-art"], ["lamp-ceiling"], ["plant"]],
  laundry: [["basket"], ["lamp-ceiling"], ["rug"], ["plant"]],
  studio: [
    ["rug"],
    ["curtain"],
    ["lamp-floor"],
    ["wall-art"],
    ["plant"],
    ["cushion"],
  ],
  closet: [["rug"], ["lamp-ceiling"], ["stool"], ["basket"]],
  balcony: [["rug"], ["plant"], ["side-table"]],
  garden: [["parasol"], ["plant"], ["side-table"]],
}

export const REQUIRES: Partial<Record<Category, Category[]>> = {
  "desk-chair": ["desk"],
  "dining-chair": ["dining-table"],
  "high-chair": ["dining-table"],
  "bar-stool": ["bar"],
  hood: ["stove"],
  "upper-cabinet": ["counter", "sink", "laundry"],
  appliance: ["counter", "sink"],
  cushion: ["sofa", "bed", "armchair"],
  "lamp-table": [
    "nightstand",
    "side-table",
    "desk",
    "media",
    "sideboard",
    "dresser",
    "shoe-storage",
  ],
  audio: ["media", "sideboard", "shelving", "side-table", "dresser"],
  decor: ["coffee-table", "sideboard", "dining-table", "dresser", "shelving"],
}

const USES: [RegExp, Category[]][] = [
  [/\b(work|working|homework|crafts|calls?|sketching)\b/, ["desk"]],
  [/\b(movies?|gaming|tv)\b/, ["media"]],
  [/\b(dinners?|meals|dining|eating|seats)\b/, ["dining-table"]],
  [/\bbreakfasts?\b/, ["bar", "dining-table"]],
  [/\bcoffee\b/, ["bar", "dining-table", "side-table", "cart"]],
  [/\breading\b/, ["armchair", "lounger", "sofa"]],
  [/\b(books?|files)\b/, ["shelving"]],
  [/\b(laundry|folding|drying)\b/, ["laundry"]],
  [/\b(playful|playing|toys?)\b/, ["play", "shelving"]],
  [/\b(grill|barbecue)\b/, ["grill"]],
  [/\bsunbathing\b/, ["lounger", "sofa"]],
  [/\bfeeds?\b/, ["armchair"]],
  [/\bshoes\b/, ["shoe-storage", "shelving"]],
  [/\b(plants?|planting|herbs|greenery)\b/, ["plant"]],
]

export const needsOf = ({ room, focus }: Pick<Answers, "room" | "focus">) =>
  USES.filter(([words]) => words.test(focus.toLowerCase()))
    .map(([, cats]) => cats.filter((c) => ROOM_CATEGORIES[room].includes(c)))
    .filter((cats) => cats.length)

const COMPANION: Partial<Record<Category, Category>> = {
  bar: "bar-stool",
  "dining-table": "dining-chair",
  desk: "desk-chair",
}

export function selectItems<T extends { p: Product }>(
  answers: Pick<Answers, "room" | "focus">,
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
  const take = (e: T, limit = MAX_ITEMS) => {
    chosen.push(e)
    used.add(e.p.category)
    const mate = COMPANION[e.p.category]
    if (!mate || used.has(mate) || chosen.length >= limit) return
    const best = [...primary, ...fallback].find((m) => m.p.category === mate)
    if (!best) return
    chosen.push(best)
    used.add(mate)
  }
  const essentials = ESSENTIALS[answers.room]
  const needs = needsOf(answers)
  const seated = needs.filter((cats) =>
    cats.some((c) => essentials.some((e) => e.includes(COMPANION[c]!)))
  )
  for (const group of [...seated, ...essentials, ...needs]) {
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
      const mate = COMPANION[e.p.category]
      if (mate && !used.has(mate) && chosen.length > limit - 2) continue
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

import { mkdirSync, writeFileSync } from "node:fs"

const QUERIES = [
  "sofa",
  "sectional",
  "loveseat",
  "sleeper sofa",
  "armchair",
  "recliner",
  "ottoman",
  "pouffe",
  "footstool",
  "coffee table",
  "side table",
  "nesting tables",
  "tv stand",
  "tv bench",
  "media storage",
  "bookcase",
  "shelving unit",
  "storage combination",
  "display cabinet",
  "sideboard",
  "buffet cabinet",
  "floor lamp",
  "table lamp",
  "desk lamp",
  "pendant lamp",
  "ceiling lamp",
  "chandelier",
  "wall lamp",
  "rug",
  "doormat",
  "artificial potted plant",
  "plant pot",
  "plant stand",
  "vase",
  "candle holder",
  "speaker",
  "bed frame",
  "daybed",
  "loft bed",
  "bunk bed",
  "children's bed",
  "crib",
  "changing table",
  "nightstand",
  "bedside table",
  "wardrobe",
  "chest of drawers",
  "dresser",
  "desk",
  "office chair",
  "gaming chair",
  "bench",
  "storage bench",
  "shoe cabinet",
  "shoe rack",
  "coat rack",
  "hat and coat stand",
  "clothes rack",
  "kitchen island",
  "bar stool",
  "bar table",
  "dining table",
  "dining chair",
  "chair",
  "children's table",
  "children's chair",
  "toy storage",
  "high chair",
  "bathroom vanity",
  "mirror",
  "mirror cabinet",
  "bathroom cabinet",
  "bathroom shelf",
  "trash can",
  "waste bin",
  "laundry basket",
  "drying rack",
  "refrigerator",
  "range",
  "cooktop",
  "range hood",
  "dishwasher",
  "microwave",
  "kitchen sink",
  "base cabinet",
  "wall cabinet",
  "high cabinet",
  "kitchen cart",
  "laundry cabinet",
  "room divider",
  "step stool",
  "fireplace",
  "monitor stand",
  "outdoor sofa",
  "outdoor armchair",
  "outdoor table",
  "outdoor dining table",
  "outdoor chair",
  "outdoor bench",
  "sun lounger",
  "outdoor side table",
  "outdoor coffee table",
  "outdoor plant pot",
  "outdoor rug",
  "outdoor floor lamp",
  "outdoor storage",
  "outdoor bar table",
  "outdoor bar stool",
  "balcony table",
  "balcony chair",
  "garden bench",
  "plant stand outdoor",
]

const BASE = "https://sik.search.blue.cdtapps.com/us/en/search-result-page"

async function search(q) {
  const url = `${BASE}?q=${encodeURIComponent(q)}&size=1000&types=PRODUCT`
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" } })
    if (res.ok) {
      const data = await res.json()
      return data.searchResultPage?.products?.main?.items ?? []
    }
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)))
  }
  throw new Error(`search failed: ${q}`)
}

const byId = new Map()
const queue = [...QUERIES]
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const q = queue.shift()
      const items = await search(q)
      for (const { product: p } of items) {
        if (!p || byId.has(p.id)) continue
        byId.set(p.id, {
          id: p.id,
          itemNo: p.itemNo,
          name: p.name,
          typeName: p.typeName,
          measure: p.itemMeasureReferenceText,
          price: p.salesPrice?.numeral ?? null,
          url: p.pipUrl,
          image: p.mainImageUrl,
          imageAlt: p.mainImageAlt,
          contextAlt: p.contextualImageAlt,
          design: p.validDesignText,
          colors: (p.colors ?? []).map((c) => c.hex).filter(Boolean),
          colorNames: (p.colors ?? []).map((c) => c.name),
          filterClass: p.filterClass,
          area: p.businessStructure?.productAreaName,
          business: p.businessStructure?.homeFurnishingBusinessName,
          path: (p.categoryPath ?? []).map((c) => c.name),
          rating: p.ratingValue ?? null,
          ratingCount: p.ratingCount ?? 0,
          sellable: p.onlineSellable,
          query: q,
        })
      }
      console.log(`${q}: ${items.length} (total ${byId.size})`)
    }
  })
)

mkdirSync("data/ikea", { recursive: true })
writeFileSync("data/ikea/raw.json", JSON.stringify([...byId.values()]))
console.log(`saved ${byId.size} products`)

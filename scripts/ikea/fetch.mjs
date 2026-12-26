import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"

const QUERIES = `
sofa|sectional|loveseat|sleeper sofa|chaise longue|armchair|recliner|rocking chair|ottoman|pouffe|footstool
coffee table|side table|nesting tables|tv stand|tv bench|media storage|bookcase|shelving unit|storage combination
display cabinet|sideboard|buffet cabinet|console table|wall shelf|picture ledge|bridging shelf|wall cabinet combination
floor lamp|table lamp|desk lamp|pendant lamp|ceiling lamp|chandelier|wall lamp|spotlight|lamp shade|uplighter
rug|doormat|runner|sheepskin|bath mat|artificial potted plant|artificial plant|plant pot|plant stand|vase|candle holder
lantern|decoration|wall clock|clock|picture|poster|frame with poster|canvas|wall decoration|mirror|full length mirror
curtains|sheer curtains|black-out curtains|cushion|cushion cover|throw pillow|bean bag|speaker|soundbar
bed frame|upholstered bed|daybed|loft bed|bunk bed|children's bed|extendable bed|crib|changing table|nightstand|bedside table
headboard|wardrobe|wardrobe combination|open wardrobe|chest of drawers|dresser|drawer unit|dressing table|vanity table
desk|sit stand desk|corner desk|gaming desk|office chair|gaming chair|desk chair|conference chair|children's desk
bench|storage bench|shoe cabinet|shoe rack|coat rack|hat and coat stand|clothes rack|umbrella stand|step stool|stool
kitchen island|kitchen cart|utility cart|trolley|bar stool|bar table|dining table|extendable table|round table|folding table
dining chair|chair|folding chair|upholstered chair|children's table|children's chair|toy storage|high chair|junior chair
play kitchen|children's tent|easel|children's stool|toy box|storage with boxes|bathroom vanity|wash-stand|mirror cabinet
bathroom cabinet|bathroom shelf|high cabinet|trash can|waste bin|pedal bin|laundry basket|laundry hamper|drying rack
refrigerator|freezer|range|oven|cooktop|range hood|dishwasher|microwave|kitchen sink|base cabinet|wall cabinet
base cabinet with drawers|high cabinet for oven|laundry cabinet|washing machine|room divider|screen|fireplace|monitor stand
basket|storage basket|storage box|rattan basket|outdoor sofa|outdoor armchair|outdoor table|outdoor dining table
outdoor chair|outdoor bench|sun lounger|deck chair|outdoor side table|outdoor coffee table|outdoor plant pot|outdoor rug
outdoor floor lamp|solar lamp|outdoor storage|storage bench outdoor|outdoor bar table|outdoor bar stool|balcony table
balcony chair|garden bench|plant stand outdoor|umbrella|parasol|umbrella base|gazebo|charcoal grill|gas grill|outdoor kitchen
hammock|swing chair|pax|besta|kallax|ivar|billy|eket|sektion|enhet|havbäck|ångsjön|hemnes|malm|brimnes|platsa|idanäs
`
  .split(/[|\n]/)
  .map((q) => q.trim())
  .filter(Boolean)

const BASE = "https://sik.search.blue.cdtapps.com/us/en/search-result-page"
const FILE = "data/ikea/raw.json"

async function search(q) {
  const url = `${BASE}?q=${encodeURIComponent(q)}&size=1000&types=PRODUCT`
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0" },
    }).catch(() => null)
    if (res?.ok) {
      const data = await res.json()
      return data.searchResultPage?.products?.main?.items ?? []
    }
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)))
  }
  console.warn(`search failed: ${q}`)
  return []
}

const byId = new Map()

function record(p, base, query) {
  if (!p?.id || byId.has(p.id)) return
  const images = p.allProductImage ?? []
  byId.set(p.id, {
    id: p.id,
    itemNo: p.itemNo,
    kind: p.itemType,
    name: p.name,
    typeName: p.typeName,
    measure: p.itemMeasureReferenceText,
    price: p.salesPrice?.numeral ?? null,
    url: p.pipUrl,
    image: p.mainImageUrl,
    imageAlt: p.mainImageAlt,
    images: images
      .filter((i) => i.type !== "QUALITY_PRODUCT_IMAGE")
      .slice(0, 4)
      .map((i) => [i.type.replace("_PRODUCT_IMAGE", ""), i.url]),
    design: p.validDesignText,
    colors: (p.colors ?? base.colors ?? []).map((c) => c.hex).filter(Boolean),
    filterClass: p.filterClass ?? base.filterClass,
    area: base.businessStructure?.productAreaName,
    business: base.businessStructure?.homeFurnishingBusinessName,
    path: (base.categoryPath ?? []).map((c) => c.name),
    rating: p.ratingValue ?? null,
    ratingCount: p.ratingCount ?? 0,
    sellable: p.onlineSellable,
    lastChance: p.lastChance ?? false,
    family: base.id,
    query,
  })
}

async function drain(queries, label) {
  const queue = [...queries]
  let done = 0
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const q = queue.shift()
        for (const { product: p } of await search(q)) {
          if (!p) continue
          record(p, p, q)
          for (const v of p.gprDescription?.variants ?? []) record(v, p, q)
        }
        if (++done % 25 === 0)
          console.log(
            `${label}: ${done}/${queries.length} → ${byId.size} products`
          )
      }
    })
  )
  console.log(`${label}: done → ${byId.size} products`)
}

await drain(QUERIES, "queries")
const names = [
  ...new Set(
    [...byId.values()].flatMap((p) =>
      (p.name ?? "").split(/\s*\/\s*/).filter((n) => n.length > 2)
    )
  ),
]
await drain(names, "series")

if (existsSync(FILE)) {
  const before = JSON.parse(readFileSync(FILE, "utf8"))
  const gone = before.filter((p) => !byId.has(p.id)).length
  console.log(`${gone} of ${before.length} earlier products are no longer sold`)
}
mkdirSync("data/ikea", { recursive: true })
writeFileSync(FILE, JSON.stringify([...byId.values()]))
console.log(`saved ${byId.size} products`)

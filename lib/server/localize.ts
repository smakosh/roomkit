import "server-only"

import { inArray, and, eq } from "drizzle-orm"

import { countryOf, DEFAULT_COUNTRY } from "@/lib/countries"
import { db } from "@/lib/db"
import { ikeaLocale } from "@/lib/db/schema"
import { PRODUCTS } from "@/lib/server/ikea"
import type { LocalizedProduct, Product } from "@/lib/types"

const TTL = 7 * 24 * 60 * 60 * 1000
const BASE = "https://sik.search.blue.cdtapps.com"

interface SearchHit {
  itemNo: string
  name: string
  typeName: string
  pipUrl: string
  validDesignText?: string
  salesPrice?: { numeral: number; currencyCode: string }
  itemMeasureReferenceText?: string
}

const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2)
  )

const overlap = (a: string, b: string) => {
  const wa = words(a)
  const wb = words(b)
  if (!wa.size || !wb.size) return 0
  let n = 0
  for (const w of wa) if (wb.has(w)) n++
  return n / Math.max(wa.size, wb.size)
}

async function search(country: string, q: string): Promise<SearchHit[]> {
  const c = countryOf(country)
  const url = `${BASE}/${c.code}/${c.lang}/search-result-page?q=${encodeURIComponent(q)}&size=12&types=PRODUCT`
  const res = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 Roomkit" },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`IKEA ${c.code} search failed (${res.status})`)
  const data = (await res.json()) as {
    searchResultPage?: {
      products?: { main?: { items?: { product?: SearchHit }[] } }
    }
  }
  return (data.searchResultPage?.products?.main?.items ?? [])
    .map((i) => i.product)
    .filter((p): p is SearchHit => Boolean(p))
}

function pickMatch(p: Product, hits: SearchHit[]): LocalizedProduct {
  const itemNo = p.id.replace(/^ikea-/, "")
  const exact = hits.find((h) => h.itemNo === itemNo)
  if (exact) return hit(exact)
  const family = p.name.toLowerCase().split(/[\s/]+/)[0]
  const sameName = hits.filter((h) =>
    h.name
      .toLowerCase()
      .split(/[\s/]+/)
      .includes(family)
  )
  if (!sameName.length) return { available: false }
  const width = p.dims?.w ? String(p.dims.w) : null
  const scored = sameName
    .map((h) => ({
      h,
      score:
        overlap(h.typeName, p.type ?? "") * 2 +
        overlap(h.validDesignText ?? "", p.description) +
        (width && h.itemMeasureReferenceText?.includes(width) ? 1 : 0) +
        (h.name.toLowerCase() === p.name.toLowerCase() ? 0.3 : 0),
    }))
    .sort((a, b) => b.score - a.score)
  const best = scored[0]
  return { ...hit(best.h), approximate: best.score < 0.6 }
}

const hit = (h: SearchHit): LocalizedProduct => ({
  available: true,
  price: h.salesPrice?.numeral,
  currency: h.salesPrice?.currencyCode,
  url: h.pipUrl,
  name: h.name,
  type: h.typeName,
})

export async function localizeProducts(country: string, ids: string[]) {
  const out: Record<string, LocalizedProduct> = {}
  if (country === DEFAULT_COUNTRY || !ids.length) return out
  const cached = await db
    .select()
    .from(ikeaLocale)
    .where(
      and(eq(ikeaLocale.country, country), inArray(ikeaLocale.productId, ids))
    )
  const now = Date.now()
  for (const row of cached)
    if (now - row.fetchedAt.getTime() < TTL) out[row.productId] = row.data
  const todo = ids.filter(
    (id) => !(id in out) && PRODUCTS.get(id)?.maker === "IKEA"
  )
  await Promise.all(
    todo.map(async (id) => {
      const p = PRODUCTS.get(id)!
      let data: LocalizedProduct
      try {
        data = pickMatch(
          p,
          await search(country, `${p.name} ${p.type ?? ""}`.trim())
        )
      } catch {
        out[id] = { available: false, error: true }
        return
      }
      out[id] = data
      await db
        .insert(ikeaLocale)
        .values({ country, productId: id, data, fetchedAt: new Date() })
        .onConflictDoUpdate({
          target: [ikeaLocale.country, ikeaLocale.productId],
          set: { data, fetchedAt: new Date() },
        })
    })
  )
  return out
}

import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { appendFile } from "node:fs/promises"
import { createInterface } from "node:readline"

const CACHE = ".cache/ikea/pages.ndjson"
const OUT = "data/ikea/pages.json"
const LIMIT = Number(process.env.LIMIT ?? Infinity)
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 6)

mkdirSync(".cache/ikea", { recursive: true })
const selected = JSON.parse(readFileSync("data/ikea/selected.json", "utf8"))

const FRACTIONS = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875 }
const inches = (t = "") =>
  [...t.matchAll(/(?:(\d+)\s*'\s*)?(\d+)?\s*(?:(\d+)\/(\d+)|([½¼¾⅛⅜⅝⅞]))?/g)]
    .map(
      ([, ft, whole, a, b, glyph]) =>
        Number(ft ?? 0) * 12 +
        Number(whole ?? 0) +
        (a ? Number(a) / Number(b) : 0) +
        (glyph ? FRACTIONS[glyph] : 0)
    )
    .filter(Boolean)
const fold = (s) =>
  s
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("å", "a")
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
const SIZED = ["sofa", "armchair", "bed", "wardrobe", "dresser", "media", "desk"]
const byId = new Map(selected.map((p) => [p.id, p]))

// IKEA's edge regularly answers with another product's facts, often in another
// language. The US site only speaks inches, the listing's own size has to show
// up in the facts, and a manual should carry the product's name.
const foreign = (g) => g.measures.some(([, v]) => /\d\s*(cm|mm)\b/.test(v ?? "") && !v.includes('"'))
const plausible = (g) => {
  const p = byId.get(g.id)
  if (!p) return false
  const listed = inches(p.measure)
  const found = g.measures.flatMap(([, v]) => inches(v))
  if (listed.length && !listed.some((a) => found.some((b) => Math.abs(a - b) < 0.3)))
    return false
  const names = p.name
    .split(/[\s/]+/)
    .filter((n) => n.length > 2)
    .map(fold)
  if (
    g.pdfs.length &&
    !g.pdfs.some((x) => names.some((n) => fold(x.url.split("/").pop()).includes(n)))
  )
    return false
  return (
    !SIZED.includes(p.category) ||
    g.measures.some(([n]) => /width|length/i.test(n))
  )
}

const votes = new Map()
const print = (p) =>
  JSON.stringify([
    [...p.measures].sort(),
    p.pdfs.map((x) => x.url).sort(),
    p.materials,
  ])
const vote = (p) => {
  if (p.gone || p.error || !p.measures || foreign(p)) return
  const mine = votes.get(p.id) ?? new Map()
  const key = print(p)
  const seen = mine.get(key) ?? { n: 0, page: p, sure: plausible(p) }
  seen.n++
  mine.set(key, seen)
  votes.set(p.id, mine)
}
const best = (id) =>
  [...(votes.get(id)?.values() ?? [])].sort(
    (a, b) => b.n + (b.sure ? 3 : 0) - a.n - (a.sure ? 3 : 0)
  )[0]
const settled = (id) => {
  const top = best(id)
  return Boolean(top) && top.n >= (top.sure ? 2 : 5)
}
if (existsSync(CACHE))
  for await (const line of createInterface({ input: createReadStream(CACHE) }))
    if (line) vote(JSON.parse(line))

const text = (v) => (typeof v === "string" ? v.trim() : "")

export function readPage(id, html) {
  const at = html.indexOf('"productInformationSectionProps"')
  if (at < 0) return null
  const open = html.lastIndexOf("<script", at)
  const body = html.slice(
    html.indexOf(">", open) + 1,
    html.indexOf("</script>", at)
  )
  const root = JSON.parse(body)
  const props = Object.values(root)
    .map((x) => x?.loaderData?.pageProps)
    .find((x) => x?.productInformationSectionProps)
  if (!props) return null
  const info = props.productInformationSectionProps
  const acc = info.productDetailsProps?.accordionObject ?? {}
  const files = acc.assemblyAndDocuments?.contentProps?.attachments ?? {}
  const pdfs = (files.assembly?.attachments ?? []).map((a) => ({
    label: a.label,
    url: a.url,
  }))
  const measures = info.measurementsProps ?? {}
  return {
    id,
    type: text(props.product?.description),
    summary: text(props.productSummaryProps?.description),
    about: (
      info.productDetailsProps?.productDescriptionProps?.paragraphs ?? []
    ).slice(0, 5),
    know: (acc.goodToKnow?.contentProps?.goodToKnow ?? [])
      .map((g) => text(g.text ?? g))
      .filter(Boolean)
      .slice(0, 6),
    designer: text(
      info.productDetailsProps?.productDescriptionProps?.designerName
    ),
    materials: (acc.materialsAndCare?.contentProps?.materials ?? []).flatMap(
      (m) =>
        (m.materials ?? []).map((x) => [
          text(m.productType),
          text(x.partMaterials?.[0]?.partName ?? x.partName),
          text(x.partMaterials?.[0]?.material ?? x.material),
        ])
    ),
    measures: (measures.measurements ?? []).map((m) => [m.name, m.measure]),
    drawing: (measures.images ?? [])
      .filter((i) => i.type === "MEASUREMENT_ILLUSTRATION")
      .map((i) => i.url)
      .slice(0, 2),
    images: (props.product?.mediaList ?? [])
      .filter((m) => m.type === "image")
      .map((m) => [
        m.content.type.replace("_PRODUCT_IMAGE", ""),
        m.content.url,
        text(m.content.alt).slice(0, 160),
      ])
      .slice(0, 8),
    packages: (props.product?.packaging?.packages ?? []).map((p) => [
      p.name,
      p.typeName,
      p.quantity?.value ?? 1,
    ]),
    colours: (props.productStylePickerProps?.variationStyles ?? [])
      .filter((v) => /COLOU?R|COVER|FRAME/i.test(v.code ?? v.title ?? ""))
      .flatMap((v) =>
        (v.allOptions ?? []).map((o) => [o.title, o.linkId, o.isSelected])
      )
      .slice(0, 16),
    pdfs,
  }
}

async function load(p) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${p.url}?v=${Math.random().toString(36).slice(2)}`, {
        headers: {
          "user-agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
          "accept-language": "en-US,en",
        },
        signal: AbortSignal.timeout(45_000),
      })
      if (res.status === 404) return { id: p.id, gone: true }
      if (!res.ok) throw new Error(String(res.status))
      if (!/\/p\//.test(res.url)) return { id: p.id, gone: true }
      return readPage(p.id, await res.text()) ?? { id: p.id, gone: true }
    } catch (e) {
      if (attempt === 3) return { id: p.id, error: String(e) }
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)))
    }
  }
}

for (let round = 1; round <= Number(process.env.ROUNDS ?? 9); round++) {
  const queue = selected.filter((p) => !settled(p.id)).slice(0, LIMIT)
  const total = queue.length
  console.log(`round ${round}: ${total} pages to confirm`)
  if (!total) break
  let done = 0
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length) {
        const p = queue.shift()
        const page = await load(p)
        if (page.measures) {
          vote(page)
          await appendFile(CACHE, `${JSON.stringify(page)}\n`)
        }
        if (++done % 500 === 0) console.log(`  ${done}/${total}`)
      }
    })
  )
}

const sure = selected.filter((p) => settled(p.id))
writeFileSync(OUT, JSON.stringify(sure.map((p) => best(p.id).page)))
console.log(
  `${sure.length} of ${selected.length} pages confirmed, ${new Set(sure.flatMap((p) => best(p.id).page.pdfs.map((x) => x.url))).size} assembly PDFs`
)

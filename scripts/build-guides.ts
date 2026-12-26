import { readdirSync, readFileSync, writeFileSync } from "node:fs"

import { ESSENTIALS, FINISHING, REQUIRES } from "../lib/rules"
import { ROOM_TYPES, STYLES, type Category, type Product } from "../lib/types"

const DIR = "lib/furniture"
const MARK =
  "<!-- Everything below is generated from data/ikea/catalog.json by `npm run guides`. Edit above this line. -->"

const catalog = JSON.parse(
  readFileSync("data/ikea/catalog.json", "utf8")
) as Product[]

const span = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b)
  const at = (k: number) => Math.round(s[Math.floor((s.length - 1) * k)])
  return at(0.05) === at(0.95) ? `${at(0.5)}` : `${at(0.05)} to ${at(0.95)}`
}

let written = 0
for (const file of readdirSync(DIR).filter((f) => f.endsWith(".md"))) {
  const category = file.replace(".md", "") as Category
  const path = `${DIR}/${file}`
  const hand = readFileSync(path, "utf8").split("<!-- Everything below")[0]
  const mine = catalog.filter((p) => p.category === category)
  const lines: string[] = []
  if (mine.length) {
    const families = new Map<string, number>()
    for (const p of mine) {
      const name = p.name.split(/[\s/]/)[0]
      families.set(
        name,
        (families.get(name) ?? 0) + 1 + Math.log10((p.rating?.count ?? 0) + 1)
      )
    }
    const top = [...families]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([n]) => n)
    const styles = STYLES.map(
      (s) => [s, mine.filter((p) => p.styles.includes(s)).length] as const
    )
      .filter(([, n]) => n)
      .sort((a, b) => b[1] - a[1])
    const must = ROOM_TYPES.filter((r) =>
      ESSENTIALS[r].some((g) => g.includes(category))
    )
    const nice = ROOM_TYPES.filter((r) =>
      FINISHING[r].some((g) => g.includes(category))
    )
    const manuals = mine.filter((p) => p.manual)
    lines.push(
      "## At a glance",
      "",
      `- ${mine.length} products in the catalog, $${span(mine.map((p) => p.price))}.`,
      `- Sizes in cm: ${span(mine.map((p) => p.dims.w))} wide, ${span(mine.map((p) => p.dims.d))} deep, ${span(mine.map((p) => p.dims.h))} high.`,
      `- Best known series: ${top.join(", ")}.`,
      `- Styles: ${styles.map(([s, n]) => `${s} ${n}`).join(", ")}.`,
      ...(must.length ? [`- Every ${must.join(", ")} gets one.`] : []),
      ...(nice.length ? [`- A finishing touch in: ${nice.join(", ")}.`] : []),
      ...(REQUIRES[category]
        ? [`- Needs one of: ${REQUIRES[category].join(", ")}.`]
        : []),
      ...(manuals.length
        ? [
            `- ${manuals.length} have a 3D manual, ${span(manuals.map((p) => p.manual!.minutes))} minutes to build.`,
          ]
        : [])
    )
  }
  writeFileSync(
    path,
    lines.length
      ? `${hand.trimEnd()}\n\n${MARK}\n\n${lines.join("\n")}\n`
      : `${hand.trimEnd()}\n`
  )
  written++
}
console.log(`${written} guides written`)

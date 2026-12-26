import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"

import { pool } from "./ai"

export const IMG = ".cache/ikea/img"

interface Item {
  id: string
  image: string
}
interface Page {
  id: string
  drawing: string[]
}

async function save(url: string, file: string) {
  if (existsSync(file)) return
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(30_000),
      })
      if (res.status === 404) return
      if (!res.ok) throw new Error(String(res.status))
      return writeFileSync(file, Buffer.from(await res.arrayBuffer()))
    } catch {
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)))
    }
  }
}

mkdirSync(IMG, { recursive: true })
const selected: Item[] = JSON.parse(
  readFileSync("data/ikea/selected.json", "utf8")
)
const pages = new Map(
  (JSON.parse(readFileSync("data/ikea/pages.json", "utf8")) as Page[]).map(
    (p) => [p.id, p]
  )
)
await pool(
  selected,
  12,
  async (p) => {
    await save(`${p.image}?f=m`, `${IMG}/${p.id}.jpg`)
    const drawing = pages.get(p.id)?.drawing[0]
    if (drawing) await save(`${drawing}?f=s`, `${IMG}/${p.id}-m.jpg`)
  },
  500
)
console.log("images ready")

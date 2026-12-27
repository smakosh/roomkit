import { readFileSync } from "node:fs"

import { PRODUCTS, registerProducts } from "../lib/catalog"
import { compose, inspect, ROOM_SIZES, type Report } from "../lib/layout"
import { randomFrom } from "../lib/model/mesh"
import { ESSENTIALS, ROOM_CATEGORIES } from "../lib/rules"
import {
  isOutdoorRoom,
  ROOM_TYPES,
  type Category,
  type Product,
  type RoomType,
} from "../lib/types"

const catalog = JSON.parse(
  readFileSync("data/ikea/catalog.json", "utf8")
) as Product[]
registerProducts(catalog)

export function sampleRoom(room: RoomType, seed: number, count = 9) {
  const rnd = randomFrom(seed * 7919 + 13)
  const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)]
  const chosen = new Map<Category, string>()
  const add = (cat: Category) => {
    if (chosen.has(cat)) return
    const pool = catalog.filter(
      (p) => p.category === cat && Boolean(p.outdoor) === isOutdoorRoom(room)
    )
    if (pool.length) chosen.set(cat, pick(pool).id)
  }
  for (const group of ESSENTIALS[room]) add(pick(group))
  const rest = ROOM_CATEGORIES[room].filter((c) => !chosen.has(c))
  while (chosen.size < count && rest.length)
    add(rest.splice(Math.floor(rnd() * rest.length), 1)[0])
  return [...chosen.values()].map((productId) => ({ productId }))
}

if (process.argv[1]?.endsWith("layout-audit.ts")) {
  const each = Number(process.argv[2] ?? 60)
  const rows: Record<string, number | string>[] = []
  const worst: string[] = []
  const total = { rooms: 0, picks: 0, missing: 0 }
  const lost = new Map<string, number>()
  const started = Date.now()
  for (const room of ROOM_TYPES) {
    const sum = {
      clash: 0,
      door: 0,
      window: 0,
      out: 0,
      float: 0,
      curtain: 0,
      twice: 0,
      missing: 0,
      walk: 0,
    }
    for (let i = 0; i < each; i++) {
      const picks = sampleRoom(room, i)
      const c = compose(room, picks)
      const r: Report = inspect(c)
      total.rooms++
      total.picks += picks.length
      total.missing += c.missing.length
      sum.missing += c.missing.length
      sum.clash += r.clashes.length
      sum.door += r.blockedDoor.length
      sum.window += r.coveredWindows.length
      sum.out += r.outside.length
      sum.float += r.floating.length
      sum.curtain += r.intoCurtains.length
      sum.twice += r.twice.length
      sum.walk += r.walkable
      for (const id of c.missing) {
        const p = PRODUCTS.get(id)!
        const k = `${room}/${p.category}`
        lost.set(k, (lost.get(k) ?? 0) + 1)
      }
      const name = (id: string) => {
        const p = PRODUCTS.get(id)!
        return `${p.name} ${p.category}`
      }
      for (const [a, b] of r.clashes.slice(0, 1))
        worst.push(`${room}#${i} clash ${name(a)} × ${name(b)}`)
      for (const a of r.intoCurtains.slice(0, 1))
        worst.push(`${room}#${i} curtain × ${name(a)}`)
      for (const a of r.coveredWindows.slice(0, 1))
        worst.push(`${room}#${i} window ${name(a)}`)
      for (const a of r.outside.slice(0, 1))
        worst.push(`${room}#${i} outside ${name(a)}`)
      for (const a of r.blockedDoor.slice(0, 1))
        worst.push(`${room}#${i} door ${name(a)}`)
      for (const a of r.twice) worst.push(`${room}#${i} twice ${name(a)}`)
    }
    rows.push({
      room: `${room} ${ROOM_SIZES[room].w}×${ROOM_SIZES[room].d}`,
      ...Object.fromEntries(
        Object.entries(sum).map(([k, v]) => [
          k,
          k === "walk" ? `${Math.round((v / each) * 100)}%` : v,
        ])
      ),
    })
  }
  console.table(rows)
  console.log(
    `${total.rooms} rooms in ${Date.now() - started} ms, ${total.missing} of ${total.picks} picks did not fit`
  )
  console.log(
    [...lost]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 24)
      .map(([k, v]) => `${k} ${v}`)
      .join(", ")
  )
  console.log(worst.slice(0, Number(process.argv[3] ?? 24)).join("\n"))
  const never = ["clash", "door", "out", "float", "curtain", "twice"]
  process.exit(rows.some((r) => never.some((k) => r[k])) ? 1 : 0)
}

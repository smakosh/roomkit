import { readFileSync } from "node:fs"

import { PRODUCTS, registerProducts } from "../lib/catalog"
import {
  addProduct,
  rearrange,
  removePiece,
  removeProduct,
  resize,
  RUN,
  swapProduct,
  type RoomEdit,
} from "../lib/edit"
import { linesOf } from "../lib/home"
import {
  applyLayout,
  carriedBy,
  clampSize,
  compose,
  duplicate,
  inspect,
  isFixture,
  layoutDiff,
  movePiece,
  rotatePiece,
  SIZE_LIMITS,
  type Composition,
  type Moved,
  type Placed,
} from "../lib/layout"
import { randomFrom } from "../lib/model/mesh"
import { PALETTES } from "../lib/options"
import { ROOM_CATEGORIES } from "../lib/rules"
import { designSchema, layoutSchema } from "../lib/schemas"
import {
  isOutdoorRoom,
  ROOM_TYPES,
  type Product,
  type RoomType,
} from "../lib/types"
import { sampleRoom } from "./layout-audit"

const catalog = JSON.parse(
  readFileSync("data/ikea/catalog.json", "utf8")
) as Product[]
registerProducts(catalog)

const OPS = [
  "add",
  "remove one",
  "remove all",
  "one more",
  "swap",
  "move",
  "turn",
  "resize",
  "tidy up",
] as const
type Op = (typeof OPS)[number]
const OFTEN: Op[] = [...OPS, "add", "remove one", "one more", "move", "swap"]
const NEVER = [
  "clashes",
  "outside",
  "blockedDoor",
  "floating",
  "intoCurtains",
] as const

const name = (id: string) => {
  const p = PRODUCTS.get(id)
  return p ? `${p.name} ${p.category}` : id
}
const copies = (c: Composition, id: string) =>
  c.placed.filter((p) => p.productId === id)
const spot = (p: Placed) =>
  [p.x, p.y, p.z, p.w, p.d, p.h].map((v) => Math.round(v * 5) / 5).join()
const close = (a: Placed, b?: Placed) =>
  Boolean(b) &&
  a.turn === b!.turn &&
  a.mount === b!.mount &&
  a.light === b!.light &&
  (["x", "y", "z", "w", "d", "h"] as const).every(
    (k) => Math.abs(a[k] - b![k]) < 0.06
  )

function firstEdit(room: RoomType, seed: number): RoomEdit {
  const items = sampleRoom(room, seed).map((i) => ({ ...i, reason: "" }))
  const original = compose(room, items)
  return {
    answers: {
      room,
      style: "modern",
      palette: "oat",
      lighting: "daylight",
      budget: "balanced",
      focus: "everyday life",
    },
    design: {
      title: "",
      summary: "",
      palette: PALETTES.oat.colors,
      lighting: "daylight",
      items,
      engine: { mode: "instant", model: "audit", ms: 0 },
    },
    original,
    composition: original,
  }
}

const counts = new Map<Op, number>(OPS.map((op) => [op, 0]))
const wrong = new Map<string, { n: number; example: string }>()
const report = (op: Op, what: string, example: string) => {
  const key = `${op}: ${what}`
  const at = wrong.get(key) ?? { n: 0, example }
  wrong.set(key, { ...at, n: at.n + 1 })
}

const each = Number(process.argv[2] ?? 12)
const steps = Number(process.argv[3] ?? 30)
const started = Date.now()
for (const [r, room] of ROOM_TYPES.entries())
  for (let i = 0; i < each; i++) {
    const rnd = randomFrom(i * 104729 + r * 31 + 5)
    const any = <T>(list: T[]) => list[Math.floor(rnd() * list.length)]
    const shelf = catalog.filter(
      (p) =>
        ROOM_CATEGORIES[room].includes(p.category) &&
        Boolean(p.outdoor) === isOutdoorRoom(room)
    )
    let edit = firstEdit(room, i)
    for (let s = 0; s < steps; s++) {
      const op = any(OFTEN)
      const { composition: was, design } = edit
      const piece = any(was.placed.filter((p) => !isFixture(p)))
      const item = any(design.items)
      if (!piece || !item) continue
      const old = PRODUCTS.get(item.productId)!
      const [lo, hi] = SIZE_LIMITS[room]
      const to = (m: Moved | null) =>
        m?.ok ? { ...edit, composition: m.composition } : null
      const more = op === "one more" && duplicate(was, piece.key)
      const other = any(
        op === "swap" ? shelf.filter((p) => p.category === old.category) : shelf
      )
      const next: Record<Op, () => RoomEdit | null> = {
        add: () => addProduct(edit, other, ""),
        "remove one": () => removePiece(edit, piece.key),
        "remove all": () => removeProduct(edit, item.productId),
        "one more": () => (more ? { ...edit, composition: more } : null),
        swap: () => swapProduct(edit, old.id, other, ""),
        move: () =>
          to(
            movePiece(was, piece.key, rnd() * was.spec.w, rnd() * was.spec.d, {
              settle: true,
            })
          ),
        turn: () => to(rotatePiece(was, piece.key)),
        resize: () =>
          resize(
            edit,
            clampSize(room, {
              w: lo.w + rnd() * (hi.w - lo.w),
              d: lo.d + rnd() * (hi.d - lo.d),
            })
          ),
        "tidy up": () => rearrange(edit),
      }
      if (design.items.length < 2 && op.startsWith("remove")) continue
      const now = next[op]()
      if (!now) continue
      counts.set(op, counts.get(op)! + 1)
      const at = `${room} ${i}, step ${s}`
      const { composition: is } = now
      const whole = op === "resize" || op === "tidy up"

      const touched = whole
        ? was.placed
        : op === "remove all" || op === "swap"
          ? copies(was, item.productId)
          : op === "remove one" || op === "move" || op === "turn"
            ? [piece]
            : []
      const along = touched.flatMap((p) => carriedBy(p, was.placed))
      const free = new Set([...touched, ...along].map((p) => p.key))
      // Curtains push furniture forward, and a kitchen run is fitted again as a whole.
      const changed: Partial<Record<Op, Product[]>> = {
        add: [other],
        swap: [old, other],
        "remove one": [PRODUCTS.get(piece.productId)!],
        "remove all": [old],
      }
      const shifts = changed[op]?.some(
        (p) => p.category === "curtain" || RUN.includes(p.category)
      )
      for (const p of shifts ? [] : was.placed) {
        const same = is.placed.find((q) => q.key === p.key)
        if (!free.has(p.key) && !close(p, same))
          report(
            op,
            "moves a piece nobody touched",
            `${at} ${name(p.productId)}`
          )
      }

      for (const { productId: id } of now.design.items)
        if (!copies(is, id).length && !is.missing.includes(id) && !whole)
          if (copies(was, id).length)
            report(op, "on the list, not in the room", `${at} ${name(id)}`)
      for (const p of is.placed)
        if (
          !isFixture(p) &&
          !now.design.items.some((q) => q.productId === p.productId)
        )
          report(
            op,
            "in the room, not on the list",
            `${at} ${name(p.productId)}`
          )

      const [before, after] = [inspect(was), inspect(is)]
      for (const k of NEVER)
        if (after[k].length > before[k].length)
          report(
            op,
            k,
            `${at} ${[after[k][after[k].length - 1]].flat().map(name).join(" and ")}`
          )

      const bill = linesOf(now.design, is).reduce((t, l) => t + l.total, 0)
      const real = is.placed.reduce(
        (t, p) => t + (isFixture(p) ? 0 : PRODUCTS.get(p.productId)!.price),
        0
      )
      if (Math.abs(bill - real) > 0.01)
        report(
          op,
          "wrong total",
          `${at} ${bill.toFixed(2)}, not ${real.toFixed(2)}`
        )

      const layout = layoutDiff(now.original, is)
      if (!designSchema.safeParse(now.design).success)
        report(op, "the server refuses the design", at)
      if (!layoutSchema.safeParse(layout).success)
        report(op, "the server refuses the layout", at)
      const loaded = applyLayout(
        compose(room, now.design.items, now.size),
        JSON.parse(JSON.stringify(layout))
      )
      const lost = is.placed.find(
        (p) =>
          !close(
            p,
            loaded.placed.find((q) => q.key === p.key)
          )
      )
      if (lost || loaded.placed.length !== is.placed.length)
        report(
          op,
          "looks different after a reload",
          `${at} ${lost ? `${name(lost.productId)} ${spot(lost)}` : ""}`
        )
      edit = now
    }
  }

console.table(Object.fromEntries(counts))
const total = [...counts.values()].reduce((a, b) => a + b, 0)
console.log(`${total} edits in ${Date.now() - started} ms`)
for (const [what, { n, example }] of [...wrong].sort((a, b) => b[1].n - a[1].n))
  console.log(`${n} × ${what}, for example ${example}`)
if (!wrong.size) console.log("Nothing went wrong")
process.exit(wrong.size ? 1 : 0)

import { readFileSync } from "node:fs"

import { PRODUCTS, registerProducts } from "../lib/catalog"
import {
  addProduct,
  amountOf,
  copyPiece,
  rearrange,
  removePiece,
  removeProduct,
  resize,
  RUN,
  swapProduct,
  type Edited,
  type Lost,
  type RoomEdit,
} from "../lib/edit"
import { isFixture } from "../lib/fixtures"
import { linesOf } from "../lib/home"
import {
  applyLayout,
  carriedBy,
  clampSize,
  compose,
  inspect,
  layoutDiff,
  movePiece,
  quantities,
  rotatePiece,
  SIZE_LIMITS,
  type Composition,
  type Moved,
  type Placed,
} from "../lib/layout"
import { restOf } from "../lib/layout/groups"
import { LIMITS } from "../lib/limits"
import { randomFrom } from "../lib/model/mesh"
import { PALETTES } from "../lib/options"
import { describePieces } from "../lib/photo"
import { ROOM_CATEGORIES } from "../lib/rules"
import { designSchema, layoutSchema, renderRequestSchema } from "../lib/schemas"
import {
  isOutdoorRoom,
  ROOM_TYPES,
  type Product,
  type RoomType,
} from "../lib/types"
import {
  applyVoiceAction,
  describeScene,
  sceneSchema,
  type VoiceAction,
} from "../lib/voice"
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

interface Step {
  op: Op
  edit: RoomEdit
  piece: Placed
  old: Product
  other: Product
  // The answer, when the edit was asked for in words.
  said?: string
}
type Say = (what: string, about?: string) => void

const name = (id: string) => {
  const p = PRODUCTS.get(id)
  return p ? `${p.name} ${p.category}` : id
}
const copies = (c: Composition, id: string) =>
  c.placed.filter((p) => p.productId === id)
const has = (edit: RoomEdit, id: string) =>
  edit.design.items.some((i) => i.productId === id)
const whole = (op: Op) => op === "resize" || op === "tidy up"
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

function perform(step: Step, rnd: () => number): Edited {
  const { op, edit, piece, old, other } = step
  const { composition: c, answers } = edit
  const [lo, hi] = SIZE_LIMITS[answers.room]
  const to = (m: Moved | null): Edited =>
    m?.ok
      ? { ok: true, edit: { ...edit, composition: m.composition }, lost: [] }
      : { ok: false, why: "No space there" }
  const ops: Record<Op, () => Edited> = {
    add: () => addProduct(edit, other, ""),
    "remove one": () => removePiece(edit, piece.key),
    "remove all": () => removeProduct(edit, old.id),
    "one more": () => copyPiece(edit, piece.key),
    swap: () => swapProduct(edit, old.id, other, ""),
    move: () => {
      const [x, z] = [rnd() * c.spec.w, rnd() * c.spec.d]
      return to(movePiece(c, piece.key, x, z, { settle: true }))
    },
    turn: () => to(rotatePiece(c, piece.key)),
    resize: () => {
      const w = lo.w + rnd() * (hi.w - lo.w)
      const d = lo.d + rnd() * (hi.d - lo.d)
      return resize(edit, clampSize(answers.room, { w, d }))
    },
    "tidy up": () => rearrange(edit),
  }
  return ops[op]()
}

// The same edit through the ask bar, once the model has turned the words into an action.
function ask(step: Step): Edited | null {
  const { op, edit, piece, old, other } = step
  const type = { add: "add", "remove one": "remove", swap: "replace" }[
    op as string
  ] as VoiceAction["type"] | undefined
  const target = op === "swap" ? copies(edit.composition, old.id)[0] : piece
  if (!type || !target) return null
  const { keys } = describeScene(edit)
  const ref = [...keys].find(([, key]) => key === target.key)![0]
  const action = { type, ref, productId: other.id }
  const { edit: next, outcome } = applyVoiceAction(edit, action, [other], keys)
  step.said = outcome.text
  return outcome.ok
    ? { ok: true, edit: next, lost: [] }
    : { ok: false, why: outcome.text }
}

function checkRefusal(step: Step, why: string, say: Say) {
  const { op, edit, old, other } = step
  const { placed } = edit.composition
  const [a, b] = [restOf(other), restOf(old)]
  const smaller =
    a.mount === b.mount &&
    Boolean(a.y) === Boolean(b.y) &&
    (["w", "d", "h"] as const).every((k) => other.dims[k] <= old.dims[k])
  const there = copies(edit.composition, old.id).length
  if (!why) say("refuses without a reason")
  if (why.startsWith("A room holds")) {
    const listFull =
      edit.design.items.length === LIMITS.products &&
      !has(edit, other.id) &&
      (op === "add" || isFixture(old.id))
    const many = Math.max(...quantities(edit.composition).values())
    const crowded =
      placed.length + there >= LIMITS.pieces || many * 2 >= LIMITS.copies
    if (!listFull && !crowded) say("says the room is full when it is not")
  } else if (op === "swap" && there && smaller && old.category !== "curtain")
    say("refuses a smaller piece", `${name(old.id)} for ${name(other.id)}`)
}

// As many of everything as asked for. What found no place has to be said.
function checkNumbers(step: Step, now: RoomEdit, lost: Lost[], say: Say) {
  const { op, edit, piece, old, other, said } = step
  const [had, drawn, have, natural] = [
    edit.composition,
    edit.original,
    now.composition,
    now.original,
  ].map(quantities)
  const count = (id: string) => had.get(id) ?? 0
  const some =
    op === "add" || (op === "swap" && (isFixture(old.id) || !count(old.id)))
  const asked = new Map<string, number>()
  if (op === "one more") asked.set(piece.productId, 1)
  if (op === "remove one") asked.set(piece.productId, -1)
  if (op === "remove all") asked.set(old.id, -count(old.id))
  if (op === "swap" && old.id !== other.id)
    asked.set(old.id, -count(old.id)).set(other.id, count(old.id))
  for (const id of new Set([...had.keys(), ...have.keys()])) {
    if (isFixture(id)) continue
    const open = some && id === other.id
    const want = open ? count(id) + 1 : count(id) + (asked.get(id) ?? 0)
    // A room placed again gets the studio's number, unless you changed it.
    const studios =
      whole(op) && (!count(id) || count(id) === (drawn.get(id) ?? 0))
    const most = open
      ? Infinity
      : Math.max(want, studios ? (natural.get(id) ?? 0) : 0)
    const n = have.get(id) ?? 0
    const about = `${name(id)}, ${want} to ${n}`
    if (n > most) say("adds a piece nobody asked for", about)
    const gone = Math.max(0, want - n)
    const told =
      said === undefined
        ? (lost.find((l) => l.productId === id)?.count ?? 0) === gone
        : !gone || said.includes(amountOf(id, gone)) || / more$/.test(said)
    if (!told) say("loses a piece and does not say so", about)
  }
  const tv = (e: RoomEdit) => copies(e.composition, "fx-tv").length
  const low = (other.top?.y ?? other.dims.h) < 110
  if (op === "swap" && old.category === "media" && low && tv(now) < tv(edit))
    say("loses your TV", name(other.id))
}

// Nothing moves that nobody touched. Curtains push furniture forward, and a kitchen run is fitted again as a whole.
function checkRest(step: Step, now: RoomEdit, say: Say) {
  const { op, edit, piece, old, other } = step
  if (whole(op)) return
  const { placed } = edit.composition
  const one = PRODUCTS.get(piece.productId)!
  const touches: Record<string, [Placed[], Product[]]> = {
    add: [[], [other]],
    swap: [copies(edit.composition, old.id), [old, other]],
    "remove all": [copies(edit.composition, old.id), [old]],
    "remove one": [[piece], [one]],
    "one more": [[], [one]],
  }
  const [touched, changed] = touches[op] ?? [[piece], []]
  const pushes = (p: Product) =>
    p.category === "curtain" || RUN.includes(p.category)
  if (changed.some(pushes)) return
  const along = touched.flatMap((p) => carriedBy(p, placed))
  const free = new Set([...touched, ...along].map((p) => p.key))
  for (const p of placed) {
    const same = now.composition.placed.find((q) => q.key === p.key)
    if (!free.has(p.key) && !close(p, same))
      say("moves a piece nobody touched", name(p.productId))
  }
}

function checkRoom({ edit }: Step, now: RoomEdit, say: Say) {
  const [before, after] = [edit, now].map((e) => inspect(e.composition))
  for (const flaw of [
    "clashes",
    "outside",
    "blockedDoor",
    "floating",
    "intoCurtains",
    "twice",
  ] as const)
    if (after[flaw].length > before[flaw].length)
      say(flaw, [after[flaw].at(-1)!].flat().map(name).join(" and "))
}

function checkList({ op, edit }: Step, now: RoomEdit, say: Say) {
  const { composition: c, design } = now
  for (const { productId: id } of design.items)
    if (!whole(op) && !copies(c, id).length && !c.missing.includes(id))
      if (copies(edit.composition, id).length)
        say("on the list, not in the room", name(id))
  const bought = c.placed.filter((p) => !isFixture(p.productId))
  for (const { productId: id } of bought)
    if (!has(now, id)) say("in the room, not on the list", name(id))
  const bill = linesOf(design, c).reduce((sum, l) => sum + l.total, 0)
  const real = bought.reduce((s, p) => s + PRODUCTS.get(p.productId)!.price, 0)
  if (Math.abs(bill - real) > 0.01)
    say("wrong total", `${bill.toFixed(2)}, not ${real.toFixed(2)}`)
}

function checkSave(_: Step, now: RoomEdit, say: Say) {
  const { composition: c, design, original } = now
  const layout = layoutDiff(original, c)
  const photo = describePieces(
    c,
    c.placed.map((p) => p.key)
  )
  const { pieces } = renderRequestSchema.shape
  const refused = {
    design: !designSchema.safeParse(design).success,
    layout: !layoutSchema.safeParse(layout).success,
    photo: !pieces.safeParse(photo).success,
    "voice request": !sceneSchema.safeParse(describeScene(now).scene).success,
  }
  for (const [what, no] of Object.entries(refused))
    if (no) say(`the server refuses the ${what}`)
  const loaded = applyLayout(
    compose(now.answers.room, design.items, now.size),
    JSON.parse(JSON.stringify(layout))
  )
  const twin = (p: Placed) => loaded.placed.find((q) => q.key === p.key)
  const moved = c.placed.find((p) => !close(p, twin(p)))
  if (moved || loaded.placed.length !== c.placed.length)
    say("looks different after a reload", moved && name(moved.productId))
}

const tally = new Map<Op, number>(OPS.map((op) => [op, 0]))
const refused = new Map<string, number>()
const wrong = new Map<string, { n: number; example: string }>()

function walk(room: RoomType, i: number, steps: number, seed: number) {
  const rnd = randomFrom(seed)
  const any = <T>(list: T[]) => list[Math.floor(rnd() * list.length)]
  const shelf = catalog.filter(
    (p) =>
      ROOM_CATEGORIES[room].includes(p.category) &&
      Boolean(p.outdoor) === isOutdoorRoom(room)
  )
  let edit = firstEdit(room, i)
  // Every sixth room starts as full as it can be.
  for (let k = 0; i % 6 === 5 && k < 70; k++) {
    const more = addProduct(edit, any(shelf), "")
    if (more.ok) edit = more.edit
  }
  for (let s = 0; s < steps; s++) {
    const { placed } = edit.composition
    const { items } = edit.design
    const op = any(OFTEN)
    const piece = any(placed.filter((p) => !isFixture(p.productId)))
    const yours = placed
      .map((p) => PRODUCTS.get(p.productId)!)
      .filter((p) => isFixture(p.id) && RUN.includes(p.category))
    const mine = op === "swap" && rnd() < 0.3 && any(yours)
    const old = mine || PRODUCTS.get(any(items)?.productId)
    const other = any(
      shelf.filter((p) => op !== "swap" || p.category === old?.category)
    )
    if (!piece || !old || !other) continue
    if (items.length < 2 && op.startsWith("remove")) continue

    const step: Step = { op, edit, piece, old, other }
    const result = (rnd() < 0.4 && ask(step)) || perform(step, rnd)
    const say: Say = (what, about = "") => {
      const key = `${op}: ${what}`
      const example = `${room} ${i}, step ${s} ${about}`
      wrong.set(key, { example, n: (wrong.get(key)?.n ?? 0) + 1 })
    }
    if (!result.ok) {
      const why = result.why.replace(/ for .*/, "")
      refused.set(why, (refused.get(why) ?? 0) + 1)
      checkRefusal(step, result.why, say)
      continue
    }
    tally.set(op, tally.get(op)! + 1)
    checkNumbers(step, result.edit, result.lost, say)
    for (const check of [checkRest, checkRoom, checkList, checkSave])
      check(step, result.edit, say)
    edit = result.edit
  }
}

const each = Number(process.argv[2] ?? 12)
const steps = Number(process.argv[3] ?? 30)
const started = Date.now()
for (const [r, room] of ROOM_TYPES.entries())
  for (let i = 0; i < each; i++) walk(room, i, steps, i * 104729 + r * 31 + 5)

const ranked = (
  counts: Map<string, number>,
  line: (k: string, n: number) => string
) => [...counts].sort((a, b) => b[1] - a[1]).map(([k, n]) => line(k, n))
console.table(Object.fromEntries(tally))
const total = [...tally.values()].reduce((a, b) => a + b, 0)
console.log(`${total} edits in ${Date.now() - started} ms`)
console.log(
  `Refused: ${ranked(refused, (why, n) => `${n} × ${why}`).join("; ")}`
)
for (const [what, { n, example }] of [...wrong].sort((a, b) => b[1].n - a[1].n))
  console.log(`${n} × ${what}, for example ${example}`)
if (!wrong.size) console.log("Nothing went wrong")
process.exit(wrong.size ? 1 : 0)

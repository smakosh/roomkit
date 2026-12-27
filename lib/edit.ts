import { PRODUCTS } from "./catalog"
import { isFixture } from "./fixtures"
import {
  another,
  categoryOf,
  centre,
  clashes,
  compose,
  duplicate,
  movePiece,
  placeProduct,
  quantities,
  rehouse,
  standIn,
  takeOut,
  type Composition,
  type Placed,
} from "./layout"
import { LIMITS } from "./limits"
import type {
  Answers,
  Category,
  Design,
  Finish,
  PickedItem,
  Product,
  RoomSize,
} from "./types"

export interface RoomEdit {
  answers: Answers
  design: Design
  size?: RoomSize
  original: Composition
  composition: Composition
  finish?: Finish
}

// Pieces a change took out of the room, or could not put in, because there was no place for them.
export interface Lost {
  productId: string
  count: number
}

export type Edited =
  { ok: true; edit: RoomEdit; lost: Lost[] } | { ok: false; why: string }

export function pieceName(productId?: string) {
  const p = productId ? PRODUCTS.get(productId) : undefined
  if (!p) return "piece"
  return !p.type || p.type === p.name
    ? p.name
    : `${p.name} ${p.type.toLowerCase()}`
}

export const amountOf = (productId: string, count: number) =>
  count > 1 ? `${count} × ${pieceName(productId)}` : pieceName(productId)

const inWords = new Intl.ListFormat("en")
const NAMED = 3

export function noteOf(lost: Lost[]) {
  if (!lost.length) return ""
  const names = lost.map((l) => amountOf(l.productId, l.count))
  const more = lost.slice(NAMED).reduce((n, l) => n + l.count, 0)
  const said = names.slice(0, NAMED).concat(more ? `${more} more` : [])
  return `No place left for ${inWords.format(said)}`
}

const no = (why: string): Edited => ({ ok: false, why })
const noPlace = (productId: string, count = 1) =>
  no(noteOf([{ productId, count }]))

const baseOf = (edit: RoomEdit, items: Design["items"]) =>
  compose(edit.answers.room, items, edit.size)

const copiesOf = (c: Composition, productId: string) =>
  c.placed.filter((p) => p.productId === productId)

const has = (items: PickedItem[], productId: string) =>
  items.some((i) => i.productId === productId)

export const FULL = `A room holds ${LIMITS.products} different products. Take one out first.`

// Why a room can't become what an edit makes of it, or null when it can.
function tooFull(was: RoomEdit, now: RoomEdit): string | null {
  const over = (limit: number, size: (e: RoomEdit) => number) =>
    size(now) > limit && size(now) > size(was)
  if (over(LIMITS.products, (e) => e.design.items.length)) return FULL
  if (over(LIMITS.pieces, (e) => e.composition.placed.length))
    return `A room holds ${LIMITS.pieces} pieces. Take one out first.`
  if (
    over(LIMITS.copies, (e) => Math.max(...quantities(e.composition).values()))
  )
    return `A room holds ${LIMITS.copies} of the same piece.`
  return null
}

// `asked` is the change in numbers the user wants. Whatever else is missing afterwards is lost.
function done(
  was: RoomEdit,
  edit: RoomEdit,
  asked: Record<string, number> = {}
): Edited {
  const full = tooFull(was, edit)
  if (full) return no(full)
  const [had, now] = [was, edit].map((e) => quantities(e.composition))
  const ids = new Set([...had.keys(), ...Object.keys(asked)])
  const lost = [...ids].flatMap((productId) => {
    const wanted = (had.get(productId) ?? 0) + (asked[productId] ?? 0)
    const count = wanted - (now.get(productId) ?? 0)
    return count > 0 && !isFixture(productId) ? [{ productId, count }] : []
  })
  return { ok: true, edit, lost }
}

// The list follows the room: a product whose last piece left is off the list, with its colour.
function listed(
  edit: RoomEdit,
  composition: Composition,
  items = edit.design.items,
  fresh: Product[] = []
): RoomEdit {
  const had = quantities(edit.composition)
  const now = quantities(composition)
  const kept = items.filter(({ productId: id }) => now.has(id) || !had.has(id))
  const tints = Object.entries(edit.finish?.tints ?? {}).filter(
    ([productId]) => has(kept, productId) || isFixture(productId)
  )
  return {
    ...edit,
    original: baseOf(edit, kept),
    composition,
    design: {
      ...edit.design,
      items: kept,
      products: [...(edit.design.products ?? []), ...fresh].filter((p) =>
        has(kept, p.id)
      ),
    },
    ...(edit.finish
      ? { finish: { ...edit.finish, tints: Object.fromEntries(tints) } }
      : {}),
  }
}

export const RUN: Category[] = [
  "sink",
  "stove",
  "fridge",
  "pantry",
  "counter",
  "appliance",
  "upper-cabinet",
  "hood",
]
const FILLER = "fx-counter"
const inRun = (p: Placed) =>
  RUN.includes(categoryOf(p)!) && p.mount !== "surface"
const cooks = (p: Placed) => ["sink", "stove"].includes(categoryOf(p)!)

const unmoved = (a: Placed, b?: Placed) =>
  b && Math.hypot(a.x - b.x, a.z - b.z) < 0.5 && a.turn === b.turn

// A kitchen run with at most so many of each product. A plain cabinet closes the gap an extra one leaves.
function trimmed(run: Placed[], most: (productId: string) => number) {
  const plain = PRODUCTS.get(FILLER)!.dims
  const seen = new Map<string, number>()
  let fillers = run.filter((p) => p.productId === FILLER).length
  return run.flatMap((p): Placed[] => {
    const n = (seen.get(p.productId) ?? 0) + 1
    seen.set(p.productId, n)
    if (isFixture(p.productId) || n <= most(p.productId)) return [p]
    if (categoryOf(p) !== "counter" || p.turn || p.z > 1) return []
    const key = `${FILLER}#${++fillers}`
    return [{ ...p, key, productId: FILLER, d: plain.d, h: plain.h }]
  })
}

// A kitchen is built wall to wall: another sink or fridge means fitting the whole run again.
function refit(
  edit: RoomEdit,
  items: PickedItem[],
  changed: Product,
  most = Infinity
): Composition | null {
  const { composition: c, original, answers } = edit
  if (!RUN.includes(changed.category)) return null
  const now = quantities(c)
  const run = c.placed.filter(inRun)
  const built = trimmed(original.placed.filter(inRun), (id) => now.get(id) ?? 0)
  const asBuilt =
    (answers.room === "kitchen" || run.some(cooks)) &&
    run.length === built.length &&
    built.every((p) =>
      unmoved(
        p,
        run.find((q) => q.key === p.key)
      )
    )
  if (!asBuilt) return null
  const fresh = trimmed(baseOf(edit, items).placed.filter(inRun), (id) =>
    id === changed.id ? most : (now.get(id) ?? 0)
  )
  const wanted = (p: Placed) =>
    isFixture(p.productId) || has(items, p.productId)
  const { rest, carried } = takeOut(
    c,
    run.map((p) => p.key)
  )
  const others = rest.placed.filter(wanted)
  let next = { ...rest, placed: [...fresh, ...others] }
  for (const p of others) {
    if (p.mount === "surface" || !clashes(p, next).length) continue
    const [x, z] = centre(p)
    const aside = movePiece(next, p.key, x, z, { settle: true })
    if (!aside?.ok) return null
    next = aside.composition
  }
  return rehouse(next, answers.room, carried.filter(wanted))
}

const holds = (c: Composition | null, productId: string) =>
  c && copiesOf(c, productId).length ? c : null

export function addProduct(
  edit: RoomEdit,
  product: Product,
  reason: string,
  most?: number
): Edited {
  const { items } = edit.design
  const known = has(items, product.id)
  const list = known ? items : [...items, { productId: product.id, reason }]
  const run = known || most ? null : refit(edit, list, product)
  const space = Math.min(
    LIMITS.pieces - edit.composition.placed.length,
    LIMITS.copies - copiesOf(edit.composition, product.id).length
  )
  const next =
    holds(run, product.id) ??
    placeProduct(edit.composition, edit.answers.room, product, {
      most: Math.max(1, Math.min(space, most ?? Infinity)),
    })
  if (!next)
    return product.category === "curtain"
      ? no("There is no bare window left. Swap what hangs there instead.")
      : noPlace(product.id)
  const fresh = known ? [] : [product]
  return done(edit, listed(edit, next, list, fresh), { [product.id]: 1 })
}

export function copyPiece(edit: RoomEdit, key: string): Edited {
  const piece = findPiece(edit, key)
  const product = piece && PRODUCTS.get(piece.productId)
  if (!product) return no("That piece is gone")
  const { room } = edit.answers
  const next =
    duplicate(edit.composition, key) ??
    another(edit.composition, room, product, piece)
  if (!next) return no("No space for one more")
  return done(edit, { ...edit, composition: next }, { [product.id]: 1 })
}

function without(edit: RoomEdit, gone: Placed[]) {
  const { rest, carried } = takeOut(
    edit.composition,
    gone.map((p) => p.key)
  )
  return rehouse(rest, edit.answers.room, carried)
}

export function removeProduct(edit: RoomEdit, productId: string): Edited {
  const items = edit.design.items.filter((i) => i.productId !== productId)
  const product = PRODUCTS.get(productId)
  const gone = copiesOf(edit.composition, productId)
  const next = (product && refit(edit, items, product)) ?? without(edit, gone)
  return done(edit, listed(edit, next, items), { [productId]: -gone.length })
}

export function removePiece(edit: RoomEdit, key: string): Edited {
  const piece = findPiece(edit, key)
  if (!piece) return no("That piece is gone")
  const { productId } = piece
  const last = copiesOf(edit.composition, productId).length === 1
  return last && has(edit.design.items, productId)
    ? removeProduct(edit, productId)
    : done(edit, listed(edit, without(edit, [piece])), { [productId]: -1 })
}

export function swapProduct(
  edit: RoomEdit,
  oldId: string,
  product: Product,
  reason: string
): Edited {
  if (oldId === product.id) return done(edit, edit)
  const { room } = edit.answers
  const { items } = edit.design
  const known = has(items, product.id)
  const was = items.find((i) => i.productId === oldId)
  const item: PickedItem = {
    productId: product.id,
    reason,
    ...(was?.extra ? { extra: true } : {}),
  }
  const list = known
    ? items.filter((i) => i !== was)
    : was
      ? items.map((i) => (i === was ? item : i))
      : [...items, item]

  const olds = copiesOf(edit.composition, oldId)
  const alike = PRODUCTS.get(oldId)?.category === product.category
  // One new piece for every old one. The studio picks the number when they are another kind of furniture.
  const same = alike && !isFixture(oldId) ? olds.length : 0
  const finish = (c: Composition) =>
    done(edit, listed(edit, c, list, known ? [] : [product]), {
      [oldId]: -olds.length,
      [product.id]: same || 1,
    })

  const had = copiesOf(edit.composition, product.id).length
  const most = same ? had + same : Infinity
  const run = holds(refit(edit, list, product, most), product.id)
  if (run) return finish(run)

  const { rest, carried } = takeOut(
    edit.composition,
    olds.map((p) => p.key)
  )
  let next = rest
  for (const old of alike ? olds : [])
    next =
      standIn(next, old, product) ?? another(next, room, product, old) ?? next
  if (next === rest && !same)
    next = placeProduct(rest, room, product, { near: olds[0] }) ?? rest
  if (next === rest) return noPlace(product.id, same)
  return finish(rehouse(next, room, carried))
}

// The studio's arrangement with the numbers you settled on: a chair you added or took away stays that way.
function arranged(was: RoomEdit, edit: RoomEdit): Edited {
  const { room } = edit.answers
  const [now, drawn] = [was.composition, was.original].map(quantities)
  const settled = (id: string) => {
    const n = now.get(id) ?? 0
    const studios = n === (drawn.get(id) ?? 0) || id === FILLER
    return studios || (!n && has(edit.design.items, id)) ? null : n
  }
  const swapOut = (c: Composition, gone: Placed[], put: Placed[] = []) => {
    if (!gone.length) return c
    const { rest, carried } = takeOut(
      c,
      gone.map((p) => p.key)
    )
    const filled = { ...rest, placed: [...rest.placed, ...put] }
    return rehouse(filled, room, carried)
  }
  const run = edit.original.placed.filter(inRun)
  const kept = trimmed(run, (id) => settled(id) ?? Infinity)
  let next = swapOut(
    edit.original,
    run.filter((p) => !kept.includes(p)),
    kept.filter((p) => !run.includes(p))
  )
  for (const id of new Set([...drawn.keys(), ...now.keys()])) {
    const n = settled(id)
    const product = PRODUCTS.get(id)
    if (n === null || !product) continue
    const copies = copiesOf(next, id)
    next = swapOut(next, copies.slice(n))
    for (let i = copies.length; i < n; i++)
      next = another(next, room, product) ?? next
  }
  return done(was, { ...edit, composition: next })
}

export const rearrange = (edit: RoomEdit): Edited => arranged(edit, edit)

export function resize(edit: RoomEdit, size: RoomSize): Edited {
  const next = { ...edit, size }
  const original = baseOf(next, edit.design.items)
  return arranged(edit, { ...next, original })
}

export const findPiece = (edit: RoomEdit, key: string): Placed | undefined =>
  edit.composition.placed.find((p) => p.key === key)

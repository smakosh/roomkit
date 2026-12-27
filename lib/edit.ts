import { PRODUCTS } from "./catalog"
import {
  categoryOf,
  centre,
  clashes,
  compose,
  isFixture,
  movePiece,
  nextCopy,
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

export function pieceName(productId?: string) {
  const p = productId ? PRODUCTS.get(productId) : undefined
  if (!p) return "piece"
  return p.type ? `${p.name} ${p.type.toLowerCase()}` : p.name
}

const baseOf = (edit: RoomEdit, items: Design["items"]) =>
  compose(edit.answers.room, items, edit.size)

const copiesOf = (edit: RoomEdit, productId: string) =>
  edit.composition.placed.filter((p) => p.productId === productId)

const has = (items: PickedItem[], productId: string) =>
  items.some((i) => i.productId === productId)

// Why a room can't take another piece of a product, or null when it can.
export function whyFull(edit: RoomEdit, productId: string): string | null {
  const { items } = edit.design
  if (items.length >= LIMITS.products && !has(items, productId))
    return `A room holds ${LIMITS.products} different products. Take one out first.`
  if (edit.composition.placed.length >= LIMITS.pieces)
    return `A room holds ${LIMITS.pieces} pieces. Take one out first.`
  if (copiesOf(edit, productId).length >= LIMITS.copies)
    return `A room holds ${LIMITS.copies} of the same piece.`
  return null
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
    ([productId]) => has(kept, productId) || isFixture({ productId })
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
const inRun = (p: Placed) =>
  RUN.includes(categoryOf(p)!) && p.mount !== "surface"

const unmoved = (a: Placed, b?: Placed) =>
  b && Math.hypot(a.x - b.x, a.z - b.z) < 0.5 && a.turn === b.turn

// A kitchen is built wall to wall: another sink or fridge means fitting the whole run again.
function refit(
  edit: RoomEdit,
  items: PickedItem[],
  changed: Product
): Composition | null {
  const { composition: c, original, answers } = edit
  if (!RUN.includes(changed.category)) return null
  const run = c.placed.filter(inRun)
  const built = original.placed.filter(inRun)
  const asBuilt =
    run.some(isFixture) &&
    run.length === built.length &&
    built.every((p) =>
      unmoved(
        p,
        run.find((q) => q.key === p.key)
      )
    )
  if (!asBuilt) return null
  const fresh = baseOf(edit, items).placed.filter(inRun)
  const wanted = (p: Placed) => isFixture(p) || has(items, p.productId)
  const { rest, carried } = takeOut(
    c,
    run.map((p) => p.key)
  )
  const others = rest.placed.filter(wanted)
  let now = { ...rest, placed: [...fresh, ...others] }
  for (const p of others) {
    if (p.mount === "surface" || !clashes(p, now).length) continue
    const [x, z] = centre(p)
    const aside = movePiece(now, p.key, x, z, { settle: true })
    if (!aside?.ok) return null
    now = aside.composition
  }
  return rehouse(now, answers.room, carried.filter(wanted))
}

const holds = (c: Composition | null, productId: string) =>
  c?.placed.some((p) => p.productId === productId) ? c : null

export function addProduct(
  edit: RoomEdit,
  product: Product,
  reason: string,
  near?: { x: number; z: number }
): RoomEdit | null {
  if (whyFull(edit, product.id)) return null
  const { items } = edit.design
  const known = has(items, product.id)
  const list = known ? items : [...items, { productId: product.id, reason }]
  const next =
    (known ? null : holds(refit(edit, list, product), product.id)) ??
    placeProduct(
      edit.composition,
      edit.answers.room,
      product,
      near,
      LIMITS.copies - copiesOf(edit, product.id).length
    )
  return next && listed(edit, next, list, known ? [] : [product])
}

function without(edit: RoomEdit, gone: Placed[]) {
  const { rest, carried } = takeOut(
    edit.composition,
    gone.map((p) => p.key)
  )
  return rehouse(rest, edit.answers.room, carried)
}

export function removeProduct(edit: RoomEdit, productId: string): RoomEdit {
  const items = edit.design.items.filter((i) => i.productId !== productId)
  const product = PRODUCTS.get(productId)
  const next =
    (product && refit(edit, items, product)) ??
    without(edit, copiesOf(edit, productId))
  return listed(edit, next, items)
}

export function removePiece(edit: RoomEdit, key: string): RoomEdit {
  const piece = findPiece(edit, key)
  if (!piece) return edit
  const last = copiesOf(edit, piece.productId).length === 1
  return last && has(edit.design.items, piece.productId)
    ? removeProduct(edit, piece.productId)
    : listed(edit, without(edit, [piece]))
}

export function swapProduct(
  edit: RoomEdit,
  oldId: string,
  product: Product,
  reason: string
): RoomEdit | null {
  if (oldId === product.id) return edit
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
  const done = (c: Composition) => listed(edit, c, list, known ? [] : [product])

  const run = holds(refit(edit, list, product), product.id)
  if (run) return done(run)

  const old = PRODUCTS.get(oldId)
  const olds = copiesOf(edit, oldId)
  const { rest, carried } = takeOut(
    edit.composition,
    olds.map((p) => p.key)
  )
  const alike =
    old?.category === product.category &&
    old.placement === product.placement &&
    product.category !== "curtain"
  let now = rest
  for (const p of alike ? olds : []) {
    const n = nextCopy(now, product.id)
    if (n > LIMITS.copies) break
    now = standIn(now, p, product, `${product.id}#${n}`) ?? now
  }
  const next = now === rest ? placeProduct(rest, room, product) : now
  return next && done(rehouse(next, room, carried))
}

// What left the room along with a change, because it had nowhere else to stand.
export function lostWith(before: RoomEdit, after: RoomEdit, asked: string[]) {
  const now = quantities(after.composition)
  return [...quantities(before.composition)].flatMap(([productId, n]) =>
    asked.includes(productId) ||
    isFixture({ productId }) ||
    (now.get(productId) ?? 0) >= n
      ? []
      : [productId]
  )
}

export const rearrange = (edit: RoomEdit): RoomEdit => ({
  ...edit,
  composition: edit.original,
})

export function resize(edit: RoomEdit, size: RoomSize): RoomEdit {
  const next = { ...edit, size }
  return rearrange({ ...next, original: baseOf(next, edit.design.items) })
}

export const findPiece = (edit: RoomEdit, key: string): Placed | undefined =>
  edit.composition.placed.find((p) => p.key === key)

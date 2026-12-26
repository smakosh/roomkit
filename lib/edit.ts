import { PRODUCTS } from "./catalog"
import {
  carriedBy,
  clearCurtains,
  compose,
  dropPiece,
  placeProduct,
  type Composition,
  type Placed,
} from "./layout"
import type { Answers, Design, Finish, Product, RoomSize } from "./types"

export interface RoomEdit {
  answers: Answers
  design: Design
  size?: RoomSize
  original: Composition
  composition: Composition
  finish?: Finish
}

export const MAX_ITEMS_IN_ROOM = 24

export function pieceName(productId?: string) {
  const p = productId ? PRODUCTS.get(productId) : undefined
  if (!p) return "piece"
  return p.type ? `${p.name} ${p.type.toLowerCase()}` : p.name
}

const baseOf = (edit: RoomEdit, items: Design["items"]) =>
  compose(edit.answers.room, items, edit.size)

export function addProduct(
  edit: RoomEdit,
  product: Product,
  reason: string,
  near?: { x: number; z: number }
): RoomEdit | null {
  const added = placeProduct(edit.composition, edit.answers.room, product, near)
  if (!added) return null
  const known = edit.design.items.some((i) => i.productId === product.id)
  const items = known
    ? edit.design.items
    : [...edit.design.items, { productId: product.id, reason }]
  return {
    ...edit,
    original: baseOf(edit, items),
    composition: clearCurtains({
      ...edit.composition,
      placed: [...edit.composition.placed, ...added],
    }),
    design: {
      ...edit.design,
      items,
      products: known
        ? edit.design.products
        : [...(edit.design.products ?? []), product],
    },
  }
}

export function removeProduct(edit: RoomEdit, productId: string): RoomEdit {
  const all = edit.composition.placed
  const mine = all.filter((p) => p.productId === productId)
  const carried = mine.flatMap((h) => carriedBy(h, all))
  let composition = edit.composition
  for (const p of mine) composition = dropPiece(composition, p.key)
  const items = edit.design.items.filter((i) => i.productId !== productId)
  for (const id of new Set(carried.map((p) => p.productId))) {
    const product = PRODUCTS.get(id)
    if (!product || composition.placed.some((p) => p.productId === id)) continue
    const back = placeProduct(composition, edit.answers.room, product)
    if (back)
      composition = { ...composition, placed: [...composition.placed, ...back] }
  }
  const tints = { ...edit.finish?.tints }
  delete tints[productId]
  return {
    ...edit,
    original: baseOf(edit, items),
    composition,
    design: {
      ...edit.design,
      items,
      products: edit.design.products?.filter((p) => p.id !== productId),
    },
    ...(edit.finish ? { finish: { ...edit.finish, tints } } : {}),
  }
}

export function removePiece(edit: RoomEdit, key: string): RoomEdit {
  const piece = edit.composition.placed.find((p) => p.key === key)
  if (!piece) return edit
  const twins = edit.composition.placed.filter(
    (p) => p.productId === piece.productId
  )
  if (twins.length <= 1) return removeProduct(edit, piece.productId)
  return { ...edit, composition: dropPiece(edit.composition, key) }
}

export function swapProduct(
  edit: RoomEdit,
  oldId: string,
  product: Product,
  reason: string
): RoomEdit | null {
  if (oldId === product.id) return edit
  const mine = edit.composition.placed.filter((p) => p.productId === oldId)
  const at = edit.design.items.findIndex((i) => i.productId === oldId)
  const removed = removeProduct(edit, oldId)
  const old = PRODUCTS.get(oldId)
  const spot = mine[0]
  const near =
    spot && mine.length === 1 && old?.category === product.category
      ? { x: spot.x + spot.w / 2, z: spot.z + spot.d / 2 }
      : undefined
  const next =
    addProduct(removed, product, reason, near) ??
    addProduct(removed, product, reason)
  if (!next) return null
  if (at >= 0) {
    const items = [...next.design.items]
    const [last] = items.splice(items.length - 1, 1)
    items.splice(at, 0, last)
    return {
      ...next,
      design: { ...next.design, items },
      original: baseOf(next, items),
    }
  }
  return next
}

export function resize(edit: RoomEdit, size: RoomSize): RoomEdit {
  const next = { ...edit, size }
  const original = baseOf(next, edit.design.items)
  return { ...next, original, composition: original }
}

export const rearrange = (edit: RoomEdit): RoomEdit => ({
  ...edit,
  composition: edit.original,
})

export const findPiece = (edit: RoomEdit, key: string): Placed | undefined =>
  edit.composition.placed.find((p) => p.key === key)

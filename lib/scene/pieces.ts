import { PRODUCTS } from "../catalog"
import type { Placed } from "../layout"
import { buildModel, tinted } from "../model"
import { draw, TURNS, type Drawing, type Turn as View } from "../model/draw"
import type { Model } from "../model/types"
import type { Finish, Product, Size } from "../types"

const VIEWS = Object.keys(TURNS) as View[]
const models = new Map<string, Model>()
const drawings = new Map<string, Drawing>()
const LIMIT = 700

function keep<T>(cache: Map<string, T>, key: string, make: () => T): T {
  const hit = cache.get(key)
  if (hit) return hit
  const value = make()
  if (cache.size > LIMIT) cache.delete(cache.keys().next().value!)
  cache.set(key, value)
  return value
}

export const sizeOfPlaced = (
  p: Pick<Placed, "w" | "d" | "h" | "turn">
): Size =>
  p.turn % 2 ? { w: p.d, d: p.w, h: p.h } : { w: p.w, d: p.d, h: p.h }

export function modelOf(
  product: Product,
  size: Size = product.dims,
  tint?: string,
  interior = false
): Model {
  const key = `${product.id}|${size.w}|${size.d}|${size.h}|${tint ?? ""}|${interior}`
  return keep(models, key, () =>
    tinted(buildModel(product.spec, size, { interior }), tint)
  )
}

export interface Piece {
  id: string
  placed: Placed
  product: Product
  drawing: Drawing
}

export const symbolId = (p: Placed, tint = "") =>
  `s-${p.productId}-${p.turn}-${Math.round(p.w)}-${Math.round(p.d)}-${Math.round(p.h)}${tint.replace("#", "-")}`

export function pieceOf(
  placed: Placed,
  finish?: Finish,
  px = 460
): Piece | null {
  const product = PRODUCTS.get(placed.productId)
  if (!product) return null
  const tint = finish?.tints?.[placed.productId]
  const id = symbolId(placed, tint)
  const drawing = keep(drawings, `${id}|${px}`, () =>
    draw(modelOf(product, sizeOfPlaced(placed), tint), VIEWS[placed.turn], {
      flat: true,
      px,
    })
  )
  return { id, placed, product, drawing }
}

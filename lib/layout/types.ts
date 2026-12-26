import { PRODUCTS } from "../catalog"
import type { Category, Product, Size, Turn } from "../types"
import type { RoomSpec, Side } from "./room"

export type Mount = "floor" | "rug" | "wall" | "surface" | "ceiling"
export type LightKind = "floor" | "table" | "ceiling" | "wall"

export interface Placed {
  key: string
  productId: string
  mount: Mount
  turn: Turn
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  light?: LightKind
}

export interface Composition {
  spec: RoomSpec
  placed: Placed[]
  missing: string[]
}

export interface Box {
  x0: number
  x1: number
  y0: number
  y1: number
  z0: number
  z1: number
}

export const boxOf = (p: Pick<Placed, "x" | "y" | "z" | "w" | "h" | "d">) => ({
  x0: p.x,
  x1: p.x + p.w,
  y0: p.y,
  y1: p.y + p.h,
  z0: p.z,
  z1: p.z + p.d,
})

export const overlaps = (a: Box, b: Box, eps = 1) =>
  a.x0 < b.x1 - eps &&
  b.x0 < a.x1 - eps &&
  a.z0 < b.z1 - eps &&
  b.z0 < a.z1 - eps &&
  a.y0 < b.y1 - eps &&
  b.y0 < a.y1 - eps

export const turnFor: Record<Side, Turn> = {
  back: 0,
  left: 1,
  front: 2,
  right: 3,
}
export const FACING: Record<Turn, readonly [x: number, z: number]> = {
  0: [0, 1],
  1: [1, 0],
  2: [0, -1],
  3: [-1, 0],
}

export const turned = (s: Size, turn: Turn): Size =>
  turn % 2 ? { w: s.d, d: s.w, h: s.h } : s

export const productOf = (p: Pick<Placed, "productId">): Product | undefined =>
  PRODUCTS.get(p.productId)
export const categoryOf = (p: Placed): Category | undefined =>
  productOf(p)?.category

export const centre = (p: Placed) => [p.x + p.w / 2, p.z + p.d / 2] as const

export function localPoint(p: Placed, [lx, lz]: readonly [number, number]) {
  const [cx, cz] = centre(p)
  const [fx, fz] = FACING[p.turn]
  return [cx + lx * fz + lz * fx, cz - lx * fx + lz * fz] as const
}

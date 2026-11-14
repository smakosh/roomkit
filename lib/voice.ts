import { z } from "zod"

import { PRODUCTS, SPRITES } from "./catalog"
import {
  carriedBy,
  composeRoom,
  FLOOR_Y,
  hostOf,
  rotatedPlaced,
  sizeOf,
  withPiece,
  type Composition,
  type Placed,
} from "./layout"
import {
  FLOOR_TEXTURES,
  LIGHTINGS,
  ROOM_TYPES,
  WALL_TEXTURES,
  type Answers,
  type Design,
  type Finish,
  type FloorTexture,
  type Lighting,
  type Palette,
  type PickedItem,
  type Product,
  type WallTexture,
} from "./types"

export const VOICE_ACTION_TYPES = [
  "move",
  "rotate",
  "remove",
  "add",
  "replace",
  "tint",
  "paint",
  "texture",
  "lighting",
  "reset",
  "undo",
] as const

export const PAINT_SURFACES = [
  "wall",
  "floor",
  "trim",
  "wood",
  "fabric",
  "accent",
  "linen",
] as const

export const voiceActionSchema = z.object({
  type: z.enum(VOICE_ACTION_TYPES),
  ref: z.string().max(60).nullish(),
  x: z.number().nullish(),
  z: z.number().nullish(),
  wall: z.enum(["left", "right"]).nullish(),
  turns: z.number().nullish(),
  category: z.string().max(40).nullish(),
  query: z.string().max(120).nullish(),
  color: z.string().max(9).nullish(),
  surface: z.string().max(20).nullish(),
  texture: z.string().max(20).nullish(),
  lighting: z.string().max(20).nullish(),
  productId: z.string().max(60).nullish(),
})
export type VoiceAction = z.infer<typeof voiceActionSchema>

const sceneItemSchema = z.object({
  ref: z.string().max(60),
  productId: z.string().max(60),
  name: z.string().max(120),
  category: z.string().max(40),
  x: z.number(),
  z: z.number(),
  w: z.number(),
  d: z.number(),
  facing: z.string().max(4).optional(),
  where: z.string().max(60).optional(),
  tint: z.string().max(9).optional(),
})
export type SceneItem = z.infer<typeof sceneItemSchema>

export const sceneSchema = z.object({
  room: z.enum(ROOM_TYPES),
  w: z.number(),
  d: z.number(),
  items: z.array(sceneItemSchema).max(60),
  openings: z.array(z.string().max(80)).max(8),
  palette: z.record(z.string().max(12), z.string().max(9)),
  lighting: z.enum(LIGHTINGS),
  floor: z.enum(FLOOR_TEXTURES),
  wall: z.enum(WALL_TEXTURES),
})
export type Scene = z.infer<typeof sceneSchema>

export const voiceRequestSchema = z
  .object({
    audio: z
      .string()
      .max(2_800_000)
      .regex(/^[A-Za-z0-9+/=]+$/)
      .optional(),
    text: z.string().trim().min(1).max(400).optional(),
    scene: sceneSchema,
    history: z
      .array(z.object({ said: z.string().max(400), did: z.string().max(1200) }))
      .max(6)
      .default([]),
  })
  .refine((v) => Boolean(v.audio) !== Boolean(v.text))

export interface VoiceResponse {
  transcript: string
  reply: string
  actions: VoiceAction[]
  products: Product[]
  model: string
  ms: number
}

export interface RoomEdit {
  answers: Answers
  design: Design
  original: Composition
  composition: Composition
  finish?: Finish
}

export interface Outcome {
  ok: boolean
  text: string
}

const round = (v: number) => Math.round(v * 100) / 100
const SNAP = 0.025
const snap = (v: number) => Math.round(v / SNAP) * SNAP
const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), Math.max(min, max))
const raisedOf = (p: Placed) => p.y > FLOOR_Y + 0.01
const standing = (p: Placed) => p.layer === "item" && !raisedOf(p)

export function hexOf(value?: string | null) {
  const m = value?.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!m) return null
  const h = m[1].toLowerCase()
  return `#${h.length === 3 ? [...h].map((c) => c + c).join("") : h}`
}

export function pieceName(productId?: string) {
  const p = productId ? PRODUCTS.get(productId) : undefined
  if (!p) return "piece"
  return p.type ? `${p.name} ${p.type.toLowerCase()}` : p.name
}

export function describeScene(edit: RoomEdit): {
  scene: Scene
  keys: Map<string, string>
} {
  const { composition, design, finish, answers } = edit
  const keys = new Map<string, string>()
  const counts = new Map<string, number>()
  const refs = new Map<Placed, string>()
  const pieces = composition.placed.filter(
    (p) => p.productId && PRODUCTS.has(p.productId)
  )
  for (const p of pieces) {
    const category = PRODUCTS.get(p.productId!)!.category
    const n = (counts.get(category) ?? 0) + 1
    counts.set(category, n)
    const ref = `${category}-${n}`
    refs.set(p, ref)
    keys.set(ref, p.key)
  }
  const items = pieces.map((p) => {
    const product = PRODUCTS.get(p.productId!)!
    const host = raisedOf(p) ? hostOf(p, composition.placed) : undefined
    const where = host
      ? `on ${refs.get(host) ?? "a surface"}`
      : p.light === "ceiling"
        ? "ceiling"
        : raisedOf(p)
          ? `mounted on ${p.z < 0.02 ? "right" : "left"} wall`
          : p.layer === "rug"
            ? "rug"
            : undefined
    return {
      ref: refs.get(p)!,
      productId: product.id,
      name: pieceName(product.id).slice(0, 120),
      category: product.category,
      x: round(p.x + p.w / 2),
      z: round(p.z + p.d / 2),
      w: round(p.w),
      d: round(p.d),
      facing: p.symbol.match(/-(z|x|nz|nx)$/)?.[1],
      where,
      tint: finish?.tints?.[product.id],
    }
  })
  return {
    keys,
    scene: {
      room: answers.room,
      w: composition.spec.w,
      d: composition.spec.d,
      items,
      openings: [
        ...composition.spec.windows.map((w) => ({ ...w, kind: "window" })),
        ...(composition.spec.door
          ? [{ ...composition.spec.door, kind: "door" }]
          : []),
      ].map((o) =>
        o.wall === "L"
          ? `${o.kind} on the left wall from z=${o.index} to z=${o.index + 1}`
          : `${o.kind} on the right wall from x=${o.index} to x=${o.index + 1}`
      ),
      palette: { ...design.palette },
      lighting: design.lighting,
      floor: finish?.floor ?? "plain",
      wall: finish?.wall ?? "plain",
    },
  }
}

function freeSpot(
  item: Placed,
  all: Placed[],
  spec: Composition["spec"],
  ignore: Set<string>,
  lock?: "x" | "z"
): Placed | null {
  const others = all.filter((q) => standing(q) && !ignore.has(q.key))
  const clear = (x: number, z: number) =>
    x >= -0.001 &&
    z >= -0.001 &&
    x + item.w <= spec.w + 0.001 &&
    z + item.d <= spec.d + 0.001 &&
    !others.some(
      (q) =>
        q.x < x + item.w - 0.01 &&
        x < q.x + q.w - 0.01 &&
        q.z < z + item.d - 0.01 &&
        z < q.z + q.d - 0.01
    )
  if (clear(item.x, item.z)) return item
  for (let r = 0.05; r <= Math.max(spec.w, spec.d); r += 0.05) {
    const steps = lock ? 2 : 24
    for (let a = 0; a < steps; a++) {
      const ang = (a / steps) * Math.PI * 2
      const x = lock === "x" ? item.x : snap(item.x + Math.cos(ang) * r)
      const z =
        lock === "z"
          ? item.z
          : snap(item.z + (lock === "x" ? (a ? -r : r) : Math.sin(ang) * r))
      const lx = lock === "z" ? snap(item.x + (a ? -r : r)) : x
      if (clear(lx, z)) return { ...item, x: lx, z }
    }
  }
  return null
}

const swapPiece = (
  composition: Composition,
  key: string,
  next: Placed
): Composition => ({
  ...composition,
  placed: composition.placed.map((p) => (p.key === key ? next : p)),
})

function placePiece(
  composition: Composition,
  key: string,
  to: { x?: number | null; z?: number | null; wall?: "left" | "right" | null },
  carry = true
): Composition | null {
  const all = composition.placed
  const item = all.find((p) => p.key === key)
  if (!item) return composition
  const { spec } = composition
  const host = raisedOf(item) ? hostOf(item, all) : undefined
  const mounted =
    item.layer === "item" && raisedOf(item) && !host && item.light !== "ceiling"
  let next = { ...item }
  if (to.wall && !mounted && !host && item.light !== "ceiling") {
    const want = to.wall === "left" ? "x" : "z"
    const m = item.symbol.match(/^(.*)-(z|x|nz|nx)$/)
    const symbol = m ? `${m[1]}-${want}` : ""
    if (m && m[2] !== want && SPRITES[symbol]) {
      const [w, h, d] = sizeOf(symbol)
      next = { ...next, symbol, w, h, d }
    }
  }
  const cx = to.x ?? item.x + item.w / 2
  const cz = to.z ?? item.z + item.d / 2
  let x = cx - next.w / 2
  let z = cz - next.d / 2
  let lock: "x" | "z" | undefined
  if (mounted) {
    if (item.z < 0.02) z = item.z
    else x = item.x
  } else if (!host && to.wall === "left") {
    x = 0
    lock = "x"
  } else if (!host && to.wall === "right") {
    z = 0
    lock = "z"
  }
  const [x0, x1, z0, z1] = host
    ? [host.x, host.x + host.w - next.w, host.z, host.z + host.d - next.d]
    : [0, spec.w - next.w, 0, spec.d - next.d]
  next = { ...next, x: clamp(snap(x), x0, x1), z: clamp(snap(z), z0, z1) }
  if (standing(next)) {
    const ignore = new Set([key, ...carriedBy(item, all).map((q) => q.key)])
    const spot =
      freeSpot(next, all, spec, ignore, lock) ??
      (lock ? freeSpot(next, all, spec, ignore) : null)
    if (!spot) return null
    next = spot
  }
  return carry
    ? withPiece(composition, key, next)
    : swapPiece(composition, key, next)
}

function recompose(
  edit: RoomEdit,
  items: PickedItem[],
  fresh: Set<string>
): Pick<RoomEdit, "original" | "composition"> {
  const original = composeRoom(edit.answers.room, items)
  const slot = (p: Placed) =>
    p.productId
      ? fresh.has(p.productId)
        ? null
        : `product:${p.productId}`
      : p.layer === "item" || p.layer === "rug"
        ? `fixture:${p.symbol.replace(/-(z|x|nz|nx)$/, "")}`
        : null
  const pool = new Map<string, Placed[]>()
  for (const p of edit.composition.placed) {
    const id = slot(p)
    if (id) pool.set(id, [...(pool.get(id) ?? []), p])
  }
  const placed = original.placed.map((p) => {
    const id = slot(p)
    const prev = id ? pool.get(id)?.shift() : undefined
    return prev
      ? {
          ...p,
          symbol: prev.symbol,
          x: prev.x,
          y: prev.y,
          z: prev.z,
          w: prev.w,
          h: prev.h,
          d: prev.d,
        }
      : p
  })
  return { original, composition: { ...original, placed } }
}

function settle(composition: Composition, productId: string): Composition {
  let next = composition
  for (const p of composition.placed)
    if (p.productId === productId && standing(p)) {
      const spot = freeSpot(p, next.placed, next.spec, new Set([p.key]))
      if (spot && spot !== p) next = swapPiece(next, p.key, spot)
    }
  return next
}

function removeProduct(edit: RoomEdit, productId: string): RoomEdit {
  const hosts = edit.composition.placed.filter((p) => p.productId === productId)
  const fresh = new Set(
    hosts
      .flatMap((h) => carriedBy(h, edit.composition.placed))
      .map((p) => p.productId)
      .filter((id): id is string => Boolean(id))
  )
  const items = edit.design.items.filter((i) => i.productId !== productId)
  const tints = { ...edit.finish?.tints }
  delete tints[productId]
  return {
    ...edit,
    ...recompose(edit, items, fresh),
    design: {
      ...edit.design,
      items,
      products: edit.design.products?.filter((p) => p.id !== productId),
    },
    finish: edit.finish ? { ...edit.finish, tints } : edit.finish,
  }
}

function addProduct(
  edit: RoomEdit,
  product: Product,
  reason: string
): RoomEdit | null {
  if (edit.design.items.some((i) => i.productId === product.id)) return null
  const items = [...edit.design.items, { productId: product.id, reason }]
  const next = recompose(edit, items, new Set([product.id]))
  if (
    next.original.missing.includes(product.id) ||
    !next.composition.placed.some((p) => p.productId === product.id)
  )
    return null
  return {
    ...edit,
    original: next.original,
    composition: settle(next.composition, product.id),
    design: {
      ...edit.design,
      items,
      products: [...(edit.design.products ?? []), product],
    },
  }
}

const keyOfProduct = (edit: RoomEdit, productId: string) =>
  edit.composition.placed.find((p) => p.productId === productId)?.key

export const MAX_VOICE_ITEMS = 14

export function applyVoiceAction(
  edit: RoomEdit,
  action: VoiceAction,
  products: Product[]
): { edit: RoomEdit; outcome: Outcome } {
  const fail = (text: string) => ({ edit, outcome: { ok: false, text } })
  const done = (next: RoomEdit, text: string) => ({
    edit: next,
    outcome: { ok: true, text },
  })
  const { keys } = describeScene(edit)
  const key = action.ref ? keys.get(action.ref) : undefined
  const piece = key
    ? edit.composition.placed.find((p) => p.key === key)
    : undefined
  const name = pieceName(piece?.productId)
  const color = hexOf(action.color)
  const product = action.productId
    ? products.find((p) => p.id === action.productId)
    : undefined
  const reason = `Added by voice${action.query ? `: “${action.query}”` : ""}.`
  const tinted = (next: RoomEdit, id: string) =>
    color && !product?.colors?.some((c) => colorDistance(c, color) < 90)
      ? {
          ...next,
          finish: {
            ...next.finish,
            tints: { ...next.finish?.tints, [id]: color },
          },
        }
      : next

  switch (action.type) {
    case "move": {
      if (!piece) return fail("Couldn't find that piece")
      const host = raisedOf(piece)
        ? hostOf(piece, edit.composition.placed)
        : undefined
      const inside =
        host &&
        !action.wall &&
        (action.x ?? host.x) >= host.x &&
        (action.x ?? host.x) <= host.x + host.w &&
        (action.z ?? host.z) >= host.z &&
        (action.z ?? host.z) <= host.z + host.d
      const target = host && !inside ? host : piece
      const composition = placePiece(edit.composition, target.key, action)
      if (!composition) return fail(`No clear floor for ${name} there`)
      const moved = composition.placed.find((p) => p.key === piece.key)!
      if (
        moved.x === piece.x &&
        moved.z === piece.z &&
        moved.symbol === piece.symbol
      )
        return fail(`${name} can't move there`)
      return done({ ...edit, composition }, `Moved ${name}`)
    }
    case "rotate": {
      if (!piece) return fail("Couldn't find that piece")
      let composition = edit.composition
      const turns = clamp(Math.round(action.turns ?? 1), 1, 3)
      for (let i = 0; i < turns; i++) {
        const current = composition.placed.find((p) => p.key === piece.key)!
        const next = rotatedPlaced(current, composition.spec)
        if (!next) return fail(`${name} only has one orientation`)
        composition = withPiece(composition, piece.key, next)
      }
      return done({ ...edit, composition }, `Rotated ${name}`)
    }
    case "remove": {
      if (!piece?.productId) return fail("Couldn't find that piece")
      return done(removeProduct(edit, piece.productId), `Removed ${name}`)
    }
    case "add": {
      if (!product) return fail("Nothing in the catalog matched")
      if (edit.design.items.length >= MAX_VOICE_ITEMS)
        return fail("The room is full, remove a piece first")
      const added = addProduct(edit, product, reason)
      if (!added) return fail(`No space left for ${pieceName(product.id)}`)
      const placedKey = keyOfProduct(added, product.id)!
      const wants = action.x != null || action.z != null || action.wall
      const next = wants
        ? {
            ...added,
            composition:
              placePiece(added.composition, placedKey, action, false) ??
              added.composition,
          }
        : added
      return done(tinted(next, product.id), `Added ${pieceName(product.id)}`)
    }
    case "replace": {
      if (!piece?.productId) return fail("Couldn't find that piece")
      if (!product) return fail("Nothing in the catalog matched")
      const removed = removeProduct(edit, piece.productId)
      const added = addProduct(removed, product, reason)
      if (!added) return fail(`${pieceName(product.id)} doesn't fit there`)
      const placedKey = keyOfProduct(added, product.id)!
      const fresh = added.composition.placed.find((p) => p.key === placedKey)!
      const sameKind =
        raisedOf(fresh) === raisedOf(piece) && fresh.layer === piece.layer
      const next = sameKind
        ? {
            ...added,
            composition:
              placePiece(
                added.composition,
                placedKey,
                {
                  x: piece.x + piece.w / 2,
                  z: piece.z + piece.d / 2,
                  wall: raisedOf(piece)
                    ? null
                    : piece.x < 0.02
                      ? "left"
                      : piece.z < 0.02
                        ? "right"
                        : null,
                },
                false
              ) ?? added.composition,
          }
        : added
      return done(
        tinted(next, product.id),
        `Swapped ${name} for ${pieceName(product.id)}`
      )
    }
    case "tint": {
      const ids =
        action.ref === "all"
          ? edit.design.items.map((i) => i.productId)
          : piece?.productId
            ? [piece.productId]
            : []
      if (!ids.length) return fail("Couldn't find that piece")
      const tints = { ...edit.finish?.tints }
      for (const id of ids)
        if (color) tints[id] = color
        else delete tints[id]
      const what = action.ref === "all" ? "every piece" : name
      return done(
        { ...edit, finish: { ...edit.finish, tints } },
        color ? `Recoloured ${what} ${color}` : `Restored ${what}'s colour`
      )
    }
    case "paint": {
      const surface = PAINT_SURFACES.find((s) => s === action.surface)
      if (!surface || !color) return fail("Couldn't tell which colour to paint")
      const palette: Palette = { ...edit.design.palette, [surface]: color }
      return done(
        { ...edit, design: { ...edit.design, palette } },
        `Painted ${surface === "wall" ? "the walls" : `the ${surface}`} ${color}`
      )
    }
    case "texture": {
      if (edit.composition.spec.outdoor)
        return fail("Outdoor rooms keep their lawn and fences")
      if (action.surface === "floor") {
        const floor = FLOOR_TEXTURES.find((t) => t === action.texture)
        if (!floor) return fail("Unknown floor finish")
        return done(
          { ...edit, finish: { ...edit.finish, floor } },
          `Floor set to ${floor}`
        )
      }
      const wall = WALL_TEXTURES.find((t) => t === action.texture)
      if (!wall) return fail("Unknown wall finish")
      return done(
        { ...edit, finish: { ...edit.finish, wall } },
        `Walls set to ${wall}`
      )
    }
    case "lighting": {
      const lighting = LIGHTINGS.find((l) => l === action.lighting)
      if (!lighting) return fail("Unknown lighting")
      return done(
        { ...edit, design: { ...edit.design, lighting } },
        `Lighting set to ${lighting}`
      )
    }
    case "reset":
      return done(
        { ...edit, composition: edit.original },
        "Layout back to the original"
      )
    case "undo":
      return fail("Nothing to undo")
  }
}

export function colorDistance(a: string, b: string) {
  const rgb = (h: string) => {
    const v = hexOf(h) ?? "#808080"
    return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16))
  }
  const [r1, g1, b1] = rgb(a)
  const [r2, g2, b2] = rgb(b)
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2)
}

export type { FloorTexture, Lighting, WallTexture }

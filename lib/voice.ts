import { z } from "zod"

import { PRODUCTS } from "./catalog"
import {
  addProduct,
  amountOf,
  noteOf,
  pieceName,
  rearrange,
  removePiece,
  swapProduct,
  type Edited,
  type RoomEdit,
} from "./edit"
import {
  hostOf,
  movePiece,
  quantities,
  rotatePiece,
  sideName,
  type Placed,
  type Side,
} from "./layout"
import { LIMITS } from "./limits"
import {
  FLOOR_TEXTURES,
  LIGHTINGS,
  ROOM_TYPES,
  WALL_TEXTURES,
  type Palette,
  type Product,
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

export const PAINT_SURFACES = ["wall", "floor", "trim"] as const
export const SIDES = ["back", "left", "front", "right"] as const

export const voiceActionSchema = z.object({
  type: z.enum(VOICE_ACTION_TYPES),
  ref: z.string().max(60).nullish(),
  x: z.number().nullish(),
  z: z.number().nullish(),
  wall: z.enum(SIDES).nullish(),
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
  h: z.number(),
  faces: z.string().max(8),
  where: z.string().max(60).optional(),
  tint: z.string().max(9).optional(),
})

export const sceneSchema = z.object({
  room: z.enum(ROOM_TYPES),
  w: z.number(),
  d: z.number(),
  quarter: z.number().int().min(0).max(3).default(0),
  items: z.array(sceneItemSchema).max(LIMITS.pieces),
  openings: z.array(z.string().max(90)).max(8),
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

export interface Outcome {
  ok: boolean
  text: string
}

export function hexOf(value?: string | null) {
  const m = value?.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!m) return null
  const h = m[1].toLowerCase()
  return `#${h.length === 3 ? [...h].map((c) => c + c).join("") : h}`
}

const FACES = ["front", "right", "back", "left"] as const

export function describeScene(
  edit: RoomEdit,
  quarter = 0
): { scene: Scene; keys: Map<string, string> } {
  const { composition, design, finish, answers } = edit
  const keys = new Map<string, string>()
  const counts = new Map<string, number>()
  const refs = new Map<Placed, string>()
  for (const p of composition.placed) {
    const category = PRODUCTS.get(p.productId)?.category
    if (!category) continue
    const n = (counts.get(category) ?? 0) + 1
    counts.set(category, n)
    refs.set(p, `${category}-${n}`)
    keys.set(`${category}-${n}`, p.key)
  }
  const items = [...refs].map(([p, ref]) => {
    const product = PRODUCTS.get(p.productId)!
    const host = hostOf(p, composition.placed)
    const side = sideName(p, composition)
    const where = host
      ? `on ${refs.get(host) ?? "a surface"}`
      : p.mount === "ceiling"
        ? "hanging from the ceiling"
        : p.mount === "wall"
          ? `mounted on the ${side ?? "back"} wall`
          : p.mount === "rug"
            ? "rug on the floor"
            : side
              ? `against the ${side} wall`
              : undefined
    return {
      ref,
      productId: product.id,
      name: pieceName(product.id).slice(0, 120),
      category: product.category,
      x: Math.round(p.x + p.w / 2),
      z: Math.round(p.z + p.d / 2),
      w: Math.round(p.w),
      d: Math.round(p.d),
      h: Math.round(p.h),
      faces: FACES[p.turn],
      ...(where ? { where } : {}),
      ...(finish?.tints?.[product.id]
        ? { tint: finish.tints[product.id] }
        : {}),
    }
  })
  return {
    keys,
    scene: {
      room: answers.room,
      w: composition.spec.w,
      d: composition.spec.d,
      quarter,
      items: items.slice(0, LIMITS.pieces),
      openings: composition.spec.openings.map(
        (o) =>
          `${o.kind} on the ${o.side} wall, centred at ${Math.round(o.at)} cm, ${o.w} cm wide`
      ),
      palette: { ...design.palette },
      lighting: design.lighting,
      floor: finish?.floor ?? "planks",
      wall: finish?.wall ?? "plain",
    },
  }
}

const countOf = (edit: RoomEdit, productId: string) =>
  quantities(edit.composition).get(productId) ?? 0

export function applyVoiceAction(
  edit: RoomEdit,
  action: VoiceAction,
  products: Product[],
  seen: Map<string, string>
): { edit: RoomEdit; outcome: Outcome } {
  const fail = (text: string) => ({ edit, outcome: { ok: false, text } })
  const done = (next: RoomEdit, text: string) => ({
    edit: next,
    outcome: { ok: true, text },
  })
  const changed = (result: Edited, text: string) => {
    if (!result.ok) return fail(result.why)
    const note = noteOf(result.lost)
    return done(result.edit, note ? `${text}. ${note}` : text)
  }
  const key =
    action.ref &&
    (seen.get(action.ref) ?? describeScene(edit).keys.get(action.ref))
  const piece = key
    ? edit.composition.placed.find((p) => p.key === key)
    : undefined
  const name = pieceName(piece?.productId)
  const color = hexOf(action.color)
  const product = action.productId
    ? products.find((p) => p.id === action.productId)
    : undefined
  const reason = `You asked for it${action.query ? `: “${action.query}”` : ""}.`
  const tinted = (next: RoomEdit, id: string): RoomEdit =>
    color && !product?.colors?.some((c) => colorDistance(c, color) < 90)
      ? {
          ...next,
          finish: {
            ...next.finish,
            tints: { ...next.finish?.tints, [id]: color },
          },
        }
      : next
  const move = (next: RoomEdit, target: Placed, wall?: Side | null) => {
    const { w, d } = next.composition.spec
    const cx =
      action.x ??
      (wall === "left" ? 0 : wall === "right" ? w : target.x + target.w / 2)
    const cz =
      action.z ??
      (wall === "back" ? 0 : wall === "front" ? d : target.z + target.d / 2)
    return movePiece(next.composition, target.key, cx, cz, {
      settle: true,
      wall: wall ?? null,
    })
  }

  switch (action.type) {
    case "move": {
      if (!piece) return fail("Couldn't find that piece")
      const host = hostOf(piece, edit.composition.placed)
      const target = host && action.wall ? host : piece
      const moved = move(edit, target, action.wall)
      if (!moved?.ok) return fail(`No clear floor for ${name} there`)
      if (
        Math.abs(moved.item.x - target.x) < 1 &&
        Math.abs(moved.item.z - target.z) < 1
      )
        return fail(`${name} is already there`)
      return done({ ...edit, composition: moved.composition }, `Moved ${name}`)
    }
    case "rotate": {
      if (!piece) return fail("Couldn't find that piece")
      let composition = edit.composition
      const turns = Math.min(3, Math.max(1, Math.round(action.turns ?? 1)))
      for (let i = 0; i < turns; i++) {
        const next = rotatePiece(composition, piece.key)
        if (!next?.ok) return fail(`No room to turn ${name}`)
        composition = next.composition
      }
      return done({ ...edit, composition }, `Turned ${name}`)
    }
    case "remove": {
      if (!piece) return fail("Couldn't find that piece")
      return changed(removePiece(edit, piece.key), `Removed ${name}`)
    }
    case "add": {
      if (!product) return fail("Nothing in the catalog matched")
      const there = action.x != null || action.z != null || action.wall
      const added = addProduct(edit, product, reason, there ? 1 : undefined)
      if (!added.ok) return fail(added.why)
      const fresh = added.edit.composition.placed.at(-1)!
      const moved = there ? move(added.edit, fresh, action.wall) : null
      const next = moved?.ok
        ? { ...added.edit, composition: moved.composition }
        : added.edit
      const n = countOf(next, product.id) - countOf(edit, product.id)
      const text = `Added ${amountOf(product.id, n)}`
      return changed(
        { ...added, edit: tinted(next, product.id) },
        there && !moved?.ok ? `${text}, where there was space` : text
      )
    }
    case "replace": {
      if (!piece) return fail("Couldn't find that piece")
      if (!product) return fail("Nothing in the catalog matched")
      const swapped = swapProduct(edit, piece.productId, product, reason)
      if (!swapped.ok) return fail(swapped.why)
      const old = countOf(edit, piece.productId)
      const n = countOf(swapped.edit, product.id) - countOf(edit, product.id)
      return changed(
        { ...swapped, edit: tinted(swapped.edit, product.id) },
        `Swapped ${amountOf(piece.productId, old)} for ${amountOf(product.id, n)}`
      )
    }
    case "tint": {
      const ids =
        action.ref === "all"
          ? edit.design.items.map((i) => i.productId)
          : piece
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
        color ? `Recoloured ${what}` : `Restored ${what}`
      )
    }
    case "paint": {
      const surface = PAINT_SURFACES.find((s) => s === action.surface)
      if (!surface || !color) return fail("Couldn't tell which colour to paint")
      const palette: Palette = { ...edit.design.palette, [surface]: color }
      return done(
        { ...edit, design: { ...edit.design, palette } },
        surface === "wall" ? "Painted the walls" : `Changed the ${surface}`
      )
    }
    case "texture": {
      if (edit.composition.spec.outdoor === "garden")
        return fail("Gardens keep their lawn")
      if (action.surface === "floor") {
        const floor = FLOOR_TEXTURES.find((t) => t === action.texture)
        if (!floor) return fail("Unknown floor")
        return done(
          { ...edit, finish: { ...edit.finish, floor } },
          `Laid a ${floor} floor`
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
        `Light set to ${lighting}`
      )
    }
    case "reset":
      return changed(rearrange(edit), "Back to the first arrangement")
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

import { z } from "zod"

import { LIMITS } from "./limits"
import {
  DECISION_MODEL_IDS,
  EMBEDDING_MODEL_IDS,
  IMAGE_MODEL_IDS,
  INSTANT_MODEL_IDS,
  PALETTES,
  TEXT_MODEL_IDS,
} from "./options"
import {
  ENGINE_MODES,
  FLOOR_TEXTURES,
  LIGHTINGS,
  MOUNTS,
  ROOM_TYPES,
  STYLES,
  WALL_TEXTURES,
} from "./types"

export const sizeSchema = z.object({
  w: z.number().min(120).max(1400),
  d: z.number().min(120).max(1400),
})

export const answersSchema = z.object({
  room: z.enum(ROOM_TYPES),
  style: z.enum(STYLES),
  palette: z.string().refine((p) => Object.hasOwn(PALETTES, p)),
  lighting: z.enum(LIGHTINGS),
  budget: z.enum(["lean", "balanced", "splurge"]),
  focus: z.string().min(1).max(120),
  notes: z.string().max(400).optional(),
  size: sizeSchema.optional(),
})

export const designRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("instant"),
    model: z.string().refine((m) => INSTANT_MODEL_IDS.includes(m)),
    answers: answersSchema,
  }),
  z.object({
    mode: z.literal("embedding"),
    model: z.string().refine((m) => EMBEDDING_MODEL_IDS.includes(m)),
    answers: answersSchema,
  }),
  z.object({
    mode: z.literal("llm"),
    model: z.string().refine((m) => TEXT_MODEL_IDS.includes(m)),
    answers: answersSchema,
  }),
  z.object({
    mode: z.literal("decision"),
    model: z.string().refine((m) => DECISION_MODEL_IDS.includes(m)),
    answers: answersSchema,
  }),
])

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)

export const finishSchema = z.object({
  tints: z.record(z.string().max(60), hex).optional(),
  floor: z.enum(FLOOR_TEXTURES).optional(),
  wall: z.enum(WALL_TEXTURES).optional(),
})

export const designSchema = z.object({
  title: z.string(),
  summary: z.string(),
  palette: z.object({
    wall: hex,
    floor: hex,
    wood: hex,
    fabric: hex,
    accent: hex,
    linen: hex,
    trim: hex,
  }),
  lighting: z.enum(LIGHTINGS),
  items: z
    .array(
      z.object({
        productId: z.string(),
        reason: z.string(),
        score: z.number().optional(),
        extra: z.boolean().optional(),
      })
    )
    .max(LIMITS.products),
  engine: z.object({
    mode: z.enum(ENGINE_MODES),
    model: z.string(),
    ms: z.number(),
    guides: z.array(z.string()).optional(),
    usage: z.object({ input: z.number(), output: z.number() }).optional(),
  }),
})

export const layoutSchema = z
  .array(
    z.object({
      key: z.string().max(60),
      productId: z.string().max(60).optional(),
      x: z.number(),
      y: z.number(),
      z: z.number(),
      turn: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
      mount: z.enum(MOUNTS).optional(),
      size: z
        .object({
          w: z.number().positive(),
          d: z.number().positive(),
          h: z.number().positive(),
        })
        .optional(),
      gone: z.boolean().optional(),
    })
  )
  .max(LIMITS.pieces * 2)

const picture = z
  .string()
  .regex(/^data:image\/(png|jpeg|webp);base64,/)
  .max(8_000_000)

export const renderRequestSchema = z.object({
  answers: answersSchema,
  design: designSchema,
  finish: finishSchema.optional(),
  model: z.string().refine((m) => IMAGE_MODEL_IDS.includes(m)),
  view: picture,
  pieces: z
    .array(
      z.object({
        productId: z.string().max(60),
        count: z.number().int().min(1).max(LIMITS.copies),
        where: z.string().max(160),
      })
    )
    .max(40),
  check: z.boolean().default(true),
})

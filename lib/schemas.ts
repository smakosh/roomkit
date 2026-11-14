import { z } from "zod"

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
  ROOM_TYPES,
  STYLES,
  WALL_TEXTURES,
} from "./types"

export const answersSchema = z.object({
  room: z.enum(ROOM_TYPES),
  style: z.enum(STYLES),
  palette: z.string().refine((p) => p in PALETTES),
  lighting: z.enum(LIGHTINGS),
  budget: z.enum(["lean", "balanced", "splurge"]),
  focus: z.string().min(1).max(120),
  notes: z.string().max(400).optional(),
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

export const MAX_ROOM_ITEMS = 14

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
      })
    )
    .max(MAX_ROOM_ITEMS),
  engine: z.object({
    mode: z.enum(ENGINE_MODES),
    model: z.string(),
    ms: z.number(),
    guides: z.array(z.string()).optional(),
    usage: z.object({ input: z.number(), output: z.number() }).optional(),
  }),
})

export const renderRequestSchema = z.object({
  answers: answersSchema,
  design: designSchema,
  finish: finishSchema.optional(),
  model: z.string().refine((m) => IMAGE_MODEL_IDS.includes(m)),
  reference: z
    .string()
    .regex(/^data:image\/(png|jpeg|webp);base64,/)
    .max(8_000_000)
    .optional(),
})

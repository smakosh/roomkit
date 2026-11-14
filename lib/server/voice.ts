import "server-only"

import { z } from "zod"

import { CATALOG } from "@/lib/catalog"
import { ROOM_CATEGORIES } from "@/lib/rules"
import { IKEA } from "@/lib/server/ikea"
import {
  FLOOR_TEXTURES,
  LIGHTINGS,
  WALL_TEXTURES,
  isOutdoorRoom,
  type Product,
  type RoomType,
} from "@/lib/types"
import {
  PAINT_SURFACES,
  VOICE_ACTION_TYPES,
  colorDistance,
  hexOf,
  voiceActionSchema,
  type Scene,
  type VoiceAction,
  type VoiceResponse,
} from "@/lib/voice"

export const VOICE_MODEL = "gemini-3.8-flash"

const baseURL =
  process.env.LLM_GATEWAY_BASE_URL ?? "https://api.llmgateway.io/v1"

const nullable = (type: string, extra: object = {}) => ({
  type: [type, "null"],
  ...extra,
})

const ACTION_FIELDS = {
  type: { type: "string", enum: VOICE_ACTION_TYPES },
  ref: nullable("string"),
  x: nullable("number"),
  z: nullable("number"),
  wall: nullable("string", { enum: ["left", "right", null] }),
  turns: nullable("number"),
  category: nullable("string"),
  query: nullable("string"),
  color: nullable("string"),
  surface: nullable("string"),
  texture: nullable("string"),
  lighting: nullable("string"),
}

const RESPONSE_FORMAT = {
  type: "json_schema",
  json_schema: {
    name: "room_edit",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["transcript", "reply", "actions"],
      properties: {
        transcript: { type: "string" },
        reply: { type: "string" },
        actions: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: Object.keys(ACTION_FIELDS),
            properties: ACTION_FIELDS,
          },
        },
      },
    },
  },
}

const modelOutput = z.object({
  transcript: z.string().default(""),
  reply: z.string().default(""),
  actions: z.array(z.unknown()).default([]),
})

function systemPrompt(scene: Scene) {
  const categories = [
    ...new Set([
      ...ROOM_CATEGORIES[scene.room],
      ...IKEA.map((p) => p.category),
    ]),
  ]
  return `You are the voice of Roomkit, an isometric room studio. The user speaks or types a request to edit the room they are looking at. Turn it into edit actions.

Return JSON with:
- transcript: exactly what the user said, in their language.
- reply: one friendly sentence of at most 14 words saying what you did, in their language.
- actions: the ordered edits. Every action carries every field; fields it does not use are null.

GEOMETRY
The room is ${scene.w} m along x and ${scene.d} m along z. The back corner is x=0, z=0.
The LEFT wall is x=0 and runs along z. The RIGHT wall is z=0 and runs along x.
The viewer looks in from the open front corner (x=${scene.w}, z=${scene.d}).
On screen: "left" means larger z and smaller x; "right" means larger x and smaller z; "back" or "away" means smaller x and z; "forward", "front" or "closer" means larger x and z.
The centre of the room is (${scene.w / 2}, ${scene.d / 2}).
Each item lists the centre of its footprint (x, z) and its footprint size w (along x) and d (along z). "openings" lists the door and windows; keep the floor in front of the door clear.
A piece whose "where" says it stands on another piece moves with that piece: to move a TV to another wall, move the TV and its stand follows.

ACTIONS
- move: ref, x, z are the new footprint centre. To stand a piece against a wall set wall to "left" or "right" and give only the coordinate along that wall (z for left, x for right), or null to keep it. For "next to", "beside" or "in front of" another piece compute a centre that leaves a 0.1 m gap and does not overlap anything. Without a wall, give both x and z.
- rotate: ref, turns (1 is a quarter turn clockwise, 2 turns it around).
- remove: ref.
- add: category (one of: ${categories.join(", ")}), query (a few words describing the product, such as "round oak coffee table"), color (hex, only when the user names a colour for the piece), and optionally x, z, wall as in move.
- replace: ref of the piece to swap out, plus category, query and color as in add.
- tint: ref (or "all" for every piece), color as hex. A null color restores the original colour.
- paint: surface (one of: ${PAINT_SURFACES.join(", ")}) and color as hex. "wall" is the wall paint, "floor" the floor colour, "trim" the baseboards and window frames.
- texture: surface "floor" (one of: ${FLOOR_TEXTURES.join(", ")}) or surface "wall" (one of: ${WALL_TEXTURES.join(", ")}), with texture set to the finish. "plain" removes it. Wood floors are "planks" or "herringbone"; "carpet" is soft; wainscoting is "panelling".
- lighting: lighting is one of ${LIGHTINGS.join(", ")}.
- reset: put every piece back where the designer placed it.
- undo: undo the previous change.

RULES
Use only refs that exist in the scene. "it" or "that" means the piece from the previous turn.
Turn colour names into tasteful interior hex colours, never neon unless asked.
One request can need several actions; emit all of them in order.
Two pieces standing on the floor can never overlap. When the destination is taken by a smaller piece, first move that piece to free floor nearby, then move the requested piece.
If the request is unclear or is not about this room, return no actions and ask a short question in reply.`
}

function matchProduct(
  room: RoomType,
  action: VoiceAction,
  taken: Set<string>
): Product | undefined {
  const outdoor = isOutdoorRoom(room)
  const query = (action.query ?? "").toLowerCase()
  const tokens = query.split(/[^a-z0-9]+/).filter((t) => t.length > 2)
  const color = hexOf(action.color)
  const score = (p: Product) => {
    const head = `${p.name} ${p.type ?? ""}`.toLowerCase()
    const body = `${p.description} ${p.materials.join(" ")}`.toLowerCase()
    const words = tokens.reduce(
      (s, t) => s + (head.includes(t) ? 2 : body.includes(t) ? 1 : 0),
      0
    )
    const tone = color
      ? Math.max(
          0,
          ...(p.colors ?? []).map((c) => 1 - colorDistance(c, color) / 220)
        ) * 3
      : 0
    const rating = p.rating ? (p.rating.value / 5) * 0.5 : 0
    const height = (p.dims?.h ?? 0) / 200
    const stature = /\b(tall|large|big|high)\b/.test(query)
      ? height * 2
      : /\b(small|little|low|short|tiny)\b/.test(query)
        ? -height * 2
        : 0
    return (
      words +
      tone +
      rating +
      stature +
      (p.rooms.includes(room) ? 1.5 : 0) +
      (Boolean(p.outdoor) === outdoor ? 1 : -3)
    )
  }
  const free = (p: Product) => !taken.has(p.id)
  const inCategory = IKEA.filter(
    (p) => p.category === action.category && free(p)
  )
  const pool = inCategory.length
    ? inCategory
    : action.category
      ? CATALOG.filter((p) => p.category === action.category && free(p))
      : []
  const candidates = pool.length
    ? pool
    : tokens.length
      ? IKEA.filter(
          (p) =>
            free(p) &&
            tokens.some((t) =>
              `${p.name} ${p.type ?? ""}`.toLowerCase().includes(t)
            )
        )
      : []
  return candidates
    .map((p) => ({ p, s: score(p) }))
    .sort((a, b) => b.s - a.s)[0]?.p
}

export async function interpret(input: {
  audio?: string
  text?: string
  scene: Scene
  history: { said: string; did: string }[]
}): Promise<VoiceResponse> {
  const started = Date.now()
  const { scene } = input
  const context = `Scene:\n${JSON.stringify(scene)}${
    input.history.length
      ? `\n\nEarlier turns, oldest first:\n${input.history
          .map((h) => `User: ${h.said}\nDone: ${h.did}`)
          .join("\n")}`
      : ""
  }`
  const content = input.audio
    ? [
        {
          type: "text",
          text: `${context}\n\nThe request is in the audio clip.`,
        },
        {
          type: "input_audio",
          input_audio: { data: input.audio, format: "wav" },
        },
      ]
    : `${context}\n\nRequest: ${input.text}`
  const res = await fetch(`${baseURL}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.LLM_GATEWAY_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: VOICE_MODEL,
      temperature: 0.2,
      reasoning_effort: "low",
      response_format: RESPONSE_FORMAT,
      messages: [
        { role: "system", content: systemPrompt(scene) },
        { role: "user", content },
      ],
    }),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok)
    throw new Error(
      body?.error?.message ?? `Voice request failed (${res.status})`
    )
  const raw = String(body?.choices?.[0]?.message?.content ?? "")
  const parsed = modelOutput.safeParse(
    JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1) || "{}")
  )
  if (!parsed.success) throw new Error("The model returned an unreadable edit")
  const actions = parsed.data.actions
    .map((a) => voiceActionSchema.safeParse(a))
    .flatMap((a) => (a.success ? [a.data] : []))
    .slice(0, 12)
  const taken = new Set(scene.items.map((i) => i.productId))
  const products: Product[] = []
  for (const action of actions) {
    if (action.type !== "add" && action.type !== "replace") continue
    const product = matchProduct(scene.room, action, taken)
    if (!product) continue
    taken.add(product.id)
    products.push(product)
    action.productId = product.id
  }
  return {
    transcript: (input.text ?? parsed.data.transcript).trim(),
    reply: parsed.data.reply.trim(),
    actions,
    products,
    model: VOICE_MODEL,
    ms: Date.now() - started,
  }
}

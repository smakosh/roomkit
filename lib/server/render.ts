import "server-only"

import { generateImage, generateText, Output } from "ai"
import { z } from "zod"

import { sizeText } from "@/lib/catalog"
import { roomLabel } from "@/lib/options"
import { photoUrl } from "@/lib/scene/view"
import type { Answers, Design, Finish, Product } from "@/lib/types"
import type { Gateway } from "./gateway"
import { PRODUCTS } from "./ikea"

const CHECKER = "gpt-6.1-terra"
const PER_CHECK = 6
const DEADLINE = 280_000
// A request on the server may make 50 calls. The picture and its checks take up to 14.
const PHOTO_CALLS = 36
const MAX_IMAGES: Record<string, number> = {
  "gpt-image-2.6-sunburst": 16,
  "gpt-image-2.6-flare": 16,
  "gemini-nano-banana-3": 14,
  "gemini-3-pro-image": 14,
  "seedream-5-5": 10,
}

const LIGHT: Record<Design["lighting"], string> = {
  daylight: "bright, soft natural daylight from the window",
  golden: "low golden-hour sun raking across the floor, long warm shadows",
  evening: "dusk outside, the lamps are on and warm",
  night: "night outside, only the lamps light the room",
}
const FLOOR: Record<string, string> = {
  plain: "a plain floor",
  planks: "a wooden plank floor",
  herringbone: "a herringbone parquet floor",
  tiles: "a tiled floor",
  checker: "a chequerboard tiled floor",
  concrete: "a polished concrete floor",
  carpet: "wall-to-wall carpet",
}
const WALLS: Record<string, string> = {
  plain: "matt painted walls",
  stripes: "striped wallpaper",
  brick: "painted brick walls",
  panelling: "panelled walls",
  tiles: "tiled walls",
}

export interface PieceInput {
  productId: string
  count: number
  where: string
}

export interface PieceCheck {
  productId: string
  ok: boolean
  note: string
}

export interface PhotoResult {
  image: string
  prompt: string
  model: string
  ms: number
  passes: number
  checks: PieceCheck[]
  unchecked: string[]
}

const describe = (p: Product) =>
  `${p.name} ${p.type?.toLowerCase() ?? p.category}${p.materials.length ? `, ${p.materials.join(", ")}` : ""}, ${sizeText(p.dims)}`

async function photoOf(p: Product, calls: { left: number }) {
  if (!p.image) return null
  for (const size of ["s4", "s5", "s4"] as const) {
    if (calls.left-- <= 0) break
    const res = await fetch(photoUrl(p.image, size), {
      signal: AbortSignal.timeout(8_000),
    }).catch(() => null)
    if (res?.ok) return Buffer.from(await res.arrayBuffer()).toString("base64")
  }
  return null
}

const mass = (p: Product) => p.dims.w * p.dims.d + p.dims.w * p.dims.h
const good = (list: PieceCheck[]) => list.filter((c) => c.ok).length

export async function renderRoomImage(
  gateway: Gateway,
  o: {
    answers: Answers
    design: Design
    finish?: Finish
    model: string
    view: string
    pieces: PieceInput[]
    check: boolean
  }
): Promise<PhotoResult> {
  const started = Date.now()
  const pieces = o.pieces.flatMap((x) => {
    const p = PRODUCTS.get(x.productId)
    return p ? [{ ...x, p }] : []
  })
  const real = pieces
    .filter(({ p }) => p.maker === "IKEA")
    .sort((a, b) => mass(b.p) - mass(a.p))
  const calls = { left: PHOTO_CALLS }
  const shots = (
    await Promise.all(
      real.map(async (x) => ({ ...x, photo: await photoOf(x.p, calls) }))
    )
  ).filter((x): x is typeof x & { photo: string } => Boolean(x.photo))
  type Shot = (typeof shots)[number]
  const models = shots.slice(0, (MAX_IMAGES[o.model] ?? 10) - 1)
  const view = o.view.replace(/^data:image\/\w+;base64,/, "")
  const shown = new Map(models.map((s, i) => [s.productId, i + 2]))
  const recoloured = (productId: string) => {
    const tint = o.finish?.tints?.[productId]
    return tint
      ? ` The customer recoloured it: its main colour is ${tint}, as in the 3D view, instead of the colour in its product photo.`
      : ""
  }
  const lines = pieces.map(({ p, count, where, productId }) => {
    const n = shown.get(productId)
    return `- ${count > 1 ? `${count} × ` : ""}${describe(p)}. ${where}.${n ? ` Product photo: image ${n}.` : ""}${recoloured(productId)}`
  })
  const outdoor = o.answers.room === "garden" || o.answers.room === "balcony"
  const prompt = [
    `Turn image 1 into a real photograph of this ${roomLabel(o.answers.room).toLowerCase()}.`,
    `Image 1 is an exact 3D view of the room. It is the ground truth for the camera position, the perspective, the walls, windows and doors, and for where every piece stands, how big it is and which way it faces. Keep all of that. Do not add, remove, move, mirror or resize furniture.`,
    models.length
      ? `Images 2 to ${models.length + 1} are the official IKEA product photos. Wherever a piece appears in image 1, it must look like the product in its photo: same shape, same legs and handles, same material, same number of doors, drawers and cushions. It also has the colour of its photo, unless the list below says the customer recoloured it.`
      : "",
    `Pieces in the picture:\n${lines.join("\n")}`,
    outdoor
      ? `Setting: outdoors, ${LIGHT[o.design.lighting]}.`
      : `Surfaces: ${WALLS[o.finish?.wall ?? "plain"]} in ${o.design.palette.wall}, ${FLOOR[o.finish?.floor ?? "planks"]} in ${o.design.palette.floor}, trim in ${o.design.palette.trim}.`,
    outdoor ? "" : `Light: ${LIGHT[o.design.lighting]}.`,
    `Realistic materials, contact shadows and depth, shot for a furniture catalogue on a full-frame camera. No people, no text, no logos, no extra decoration.`,
  ]
    .filter(Boolean)
    .join("\n\n")
  const openai = o.model.startsWith("gpt-image")
  const left = () => DEADLINE - (Date.now() - started)
  const paint = async (text: string, images: string[]) => {
    const { image } = await generateImage({
      model: gateway.image(o.model),
      prompt: { text, images },
      ...(openai
        ? {
            size: "1536x1024" as const,
            providerOptions: { llmgateway: { quality: "high" } },
          }
        : { aspectRatio: "3:2" as const }),
      abortSignal: AbortSignal.timeout(Math.max(20_000, left())),
    })
    return image
  }
  const compare = async (base64: string, type: string, batch: Shot[]) => {
    const { output } = await generateText({
      model: gateway.chat(CHECKER),
      output: Output.object({
        schema: z.object({
          pieces: z.array(
            z.object({ n: z.number(), ok: z.boolean(), note: z.string() })
          ),
        }),
      }),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `The first picture is a generated photo of a room, the second is the 3D view it had to follow, the rest are product photos numbered from 3. For every product photo decide whether the piece in the generated photo is that product (same shape, legs, fronts, colour) and stands where the 3D view shows it. When the line above a product photo says the customer recoloured the piece, the colour named there is the right one: judge its colour against that line and the 3D view, never against the product photo. n is the number of the product photo. note is at most 14 words: what is wrong, or "matches".`,
            },
            { type: "file", data: base64, mediaType: type },
            { type: "file", data: view, mediaType: "image/jpeg" },
            ...batch.flatMap((s, i) => [
              {
                type: "text" as const,
                text: `${i + 3}: ${describe(s.p)}. ${s.where}.${recoloured(s.productId)}`,
              },
              {
                type: "file" as const,
                data: s.photo,
                mediaType: "image/jpeg",
              },
            ]),
          ],
        },
      ],
      abortSignal: AbortSignal.timeout(
        Math.max(5_000, Math.min(50_000, left()))
      ),
    })
    const seen = new Map(output.pieces.map((c) => [c.n, c]))
    return batch.flatMap((s, i): PieceCheck[] => {
      const c = seen.get(i + 3)
      return c ? [{ productId: s.productId, ok: c.ok, note: c.note }] : []
    })
  }
  const judge = async (base64: string, type: string) => {
    const batches: Shot[][] = []
    for (let i = 0; i < shots.length; i += PER_CHECK)
      batches.push(shots.slice(i, i + PER_CHECK))
    const done = await Promise.all(
      batches.map((batch) =>
        compare(base64, type, batch)
          .catch((e) => {
            if (left() < 15_000) throw e
            return compare(base64, type, batch)
          })
          .catch((e): PieceCheck[] => {
            console.error("[render] check", e)
            return []
          })
      )
    )
    return done.flat()
  }

  let image = await paint(prompt, [view, ...models.map((s) => s.photo)])
  let passes = 1
  let checks: PieceCheck[] = []
  if (o.check && shots.length) {
    checks = await judge(image.base64, image.mediaType)
    const wrong = checks.filter((c) => !c.ok)
    if (wrong.length && left() > 110_000) {
      const redo = wrong
        .slice(0, 6)
        .map((c) => shots.find((s) => s.productId === c.productId)!)
      const fixed = await paint(
        [
          "Image 1 is a photo of a room. Image 2 is the exact 3D view it has to follow. Correct only the pieces listed below so they match their product photo and stand where image 2 shows them. A piece the customer recoloured keeps the colour named in its line. Leave everything else, the camera, the light and the room, exactly as it is in image 1.",
          redo
            .map((s, i) => {
              const note = wrong.find((c) => c.productId === s.productId)!.note
              return `- Image ${i + 3}: ${describe(s.p)}. ${s.where}.${recoloured(s.productId)} Problem now: ${note}`
            })
            .join("\n"),
          "No people, no text, no logos.",
        ].join("\n\n"),
        [image.base64, view, ...redo.map((s) => s.photo)]
      ).catch(() => null)
      if (fixed) {
        const again = await judge(fixed.base64, fixed.mediaType)
        if (again.length >= checks.length && good(again) >= good(checks)) {
          image = fixed
          checks = again
          passes = 2
        }
      }
    }
  }
  return {
    image: `data:${image.mediaType ?? "image/png"};base64,${image.base64}`,
    prompt,
    model: o.model,
    ms: Date.now() - started,
    passes,
    checks,
    unchecked: real
      .map((x) => x.productId)
      .filter((id) => !checks.some((c) => c.productId === id)),
  }
}

import "server-only"

import { generateImage } from "ai"

import { PRODUCTS, dimensionsCm } from "@/lib/catalog"
import {
  LIGHTING_OPTIONS,
  PALETTES,
  roomLabel,
  styleLabel,
} from "@/lib/options"
import { describeFinish } from "@/lib/finish"
import type { Answers, Design, Finish } from "@/lib/types"
import { llmgateway } from "./gateway"
import "./ikea"

const LIGHT_PROMPT: Record<Design["lighting"], string> = {
  daylight:
    "bright natural daylight pouring through the window, soft shadows, airy",
  golden: "low golden-hour sun raking across the floor, warm long shadows",
  evening:
    "cozy evening, warm lamps glowing, soft pools of light, dusk outside the window",
  night:
    "moody night scene, dim and dramatic, only the lamps lit, deep shadows",
}

export function buildImagePrompt(
  answers: Answers,
  design: Design,
  withReference: boolean,
  finish?: Finish
) {
  const surfaces = describeFinish(
    finish,
    new Map(
      design.items.flatMap((i) => {
        const p = PRODUCTS.get(i.productId)
        return p ? [[p.id, `${p.name} ${p.type ?? p.category}`] as const] : []
      })
    )
  )
  const items = design.items
    .map((i) => PRODUCTS.get(i.productId))
    .filter((p) => p !== undefined)
    .map((p) => {
      const d = dimensionsCm(p)
      return `- ${p.name}: ${p.description} (${p.materials.join(", ")}; about ${d.w}×${d.d}×${d.h} cm)`
    })
    .join("\n")
  const palette = PALETTES[answers.palette]
  const colors = Object.entries(design.palette)
    .map(([k, v]) => `${k} ${v}`)
    .join(", ")
  const lighting = LIGHTING_OPTIONS.find((l) => l.value === design.lighting)
  return [
    `Photorealistic interior design photograph of a ${styleLabel(answers.style).toLowerCase()} ${roomLabel(answers.room).toLowerCase()} called "${design.title}".`,
    design.summary,
    `The room contains exactly these furniture pieces, clearly visible and faithful to their descriptions:\n${items}`,
    `Color palette${palette ? ` (${palette.label})` : ""}: ${colors}.`,
    surfaces,
    `Lighting: ${lighting?.label ?? design.lighting} — ${LIGHT_PROMPT[design.lighting]}.`,
    `Designed for ${answers.focus}.${answers.notes ? ` ${answers.notes}` : ""}`,
    withReference
      ? "Use the attached isometric sketch as the layout reference: keep the same room shape, two visible walls with the same window and door positions, and the same furniture placement, but render it as a real photographed space from a slightly elevated three-quarter angle."
      : "Wide three-quarter view from a slightly elevated angle showing two walls, the window and the whole furniture arrangement.",
    "Editorial magazine quality, realistic materials and textures, no people, no text, no watermark.",
  ]
    .filter(Boolean)
    .join("\n\n")
}

export async function renderRoomImage(opts: {
  answers: Answers
  design: Design
  model: string
  reference?: string
  finish?: Finish
}) {
  const started = Date.now()
  const { answers, design, model, reference, finish } = opts
  const text = buildImagePrompt(answers, design, Boolean(reference), finish)
  const base64 = reference?.replace(/^data:image\/\w+;base64,/, "")
  const isOpenAI = model.startsWith("gpt-image")
  const { image } = await generateImage({
    model: llmgateway.image(model),
    prompt: base64 ? { text, images: [base64] } : text,
    ...(isOpenAI
      ? { size: "1536x1024" as const }
      : { aspectRatio: "3:2" as const }),
    providerOptions: isOpenAI
      ? { llmgateway: { quality: "medium" } }
      : undefined,
    abortSignal: AbortSignal.timeout(170_000),
  })
  return {
    image: `data:${image.mediaType ?? "image/png"};base64,${image.base64}`,
    prompt: text,
    ms: Date.now() - started,
  }
}

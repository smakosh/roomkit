import type { Answers, Lighting, Palette, RoomType, Style } from "./types"

export const ROOM_OPTIONS: {
  value: RoomType
  label: string
  blurb: string
  icon: string
}[] = [
  {
    value: "living",
    label: "Living room",
    blurb: "Lounge, host, unwind",
    icon: "loungeSofa-z",
  },
  {
    value: "bedroom",
    label: "Bedroom",
    blurb: "Sleep, read, recharge",
    icon: "bedDouble-z",
  },
  {
    value: "kitchen",
    label: "Kitchen",
    blurb: "Cook, gather, sip",
    icon: "kitchenStove-z",
  },
  {
    value: "bathroom",
    label: "Bathroom",
    blurb: "Soak, refresh, reset",
    icon: "bathtub-z",
  },
]

export const STYLE_OPTIONS: { value: Style; label: string; blurb: string }[] = [
  {
    value: "scandinavian",
    label: "Scandinavian",
    blurb: "Pale oak, soft textiles, hygge",
  },
  { value: "japandi", label: "Japandi", blurb: "Low, calm, natural, quiet" },
  {
    value: "modern",
    label: "Modern",
    blurb: "Clean lines, glass, crisp edges",
  },
  {
    value: "industrial",
    label: "Industrial",
    blurb: "Steel, raw wood, loft energy",
  },
  { value: "bohemian", label: "Bohemian", blurb: "Plants, pattern, collected" },
  { value: "classic", label: "Classic", blurb: "Timeless, warm, tailored" },
]

export const PALETTES: Record<
  string,
  { label: string; blurb: string; colors: Palette }
> = {
  oat: {
    label: "Oat & Walnut",
    blurb: "warm neutral creams with walnut wood",
    colors: {
      wall: "#ece4d8",
      floor: "#c9a27e",
      wood: "#a8754f",
      fabric: "#d9c8b0",
      accent: "#b5653f",
      linen: "#f7f3ec",
      trim: "#f4efe6",
    },
  },
  sage: {
    label: "Sage & Oak",
    blurb: "muted sage greens with light oak",
    colors: {
      wall: "#dae1d3",
      floor: "#d6b98f",
      wood: "#c99a68",
      fabric: "#8fa58a",
      accent: "#e0be6e",
      linen: "#f5f3ea",
      trim: "#eef0e8",
    },
  },
  coast: {
    label: "Coastal Blue",
    blurb: "airy whites, sea blues and driftwood",
    colors: {
      wall: "#e1eaef",
      floor: "#e2d2bb",
      wood: "#d6bc96",
      fabric: "#5d7fa3",
      accent: "#e9a77c",
      linen: "#f8f8f4",
      trim: "#f6f8f9",
    },
  },
  terra: {
    label: "Terracotta Sun",
    blurb: "baked clay, rust and deep green accents",
    colors: {
      wall: "#efdccb",
      floor: "#b9805b",
      wood: "#9b6340",
      fabric: "#c8643f",
      accent: "#3f6b5c",
      linen: "#f6eee4",
      trim: "#f3e6d8",
    },
  },
  mono: {
    label: "Graphite",
    blurb: "monochrome greys, black wood and brass",
    colors: {
      wall: "#e4e4e1",
      floor: "#8d8a85",
      wood: "#3d3a37",
      fabric: "#6d6d6b",
      accent: "#c9a15d",
      linen: "#f4f4f2",
      trim: "#f0f0ee",
    },
  },
  jewel: {
    label: "Jewel Box",
    blurb: "deep teal walls, plum velvet and gold",
    colors: {
      wall: "#35514f",
      floor: "#6b4a3a",
      wood: "#7a4d33",
      fabric: "#7b2f4b",
      accent: "#d4a64a",
      linen: "#efe6d8",
      trim: "#e9e2d6",
    },
  },
}

export const LIGHTING_OPTIONS: {
  value: Lighting
  label: string
  blurb: string
}[] = [
  {
    value: "daylight",
    label: "Bright daylight",
    blurb: "Sunny, airy, energizing",
  },
  {
    value: "golden",
    label: "Golden hour",
    blurb: "Low warm sun, long shadows",
  },
  { value: "evening", label: "Cozy evening", blurb: "Lamps on, soft and warm" },
  { value: "night", label: "Moody night", blurb: "Dim, dramatic, intimate" },
]

export const FOCUS_OPTIONS: Record<
  RoomType,
  { value: string; label: string }[]
> = {
  living: [
    { value: "relaxing and lounging", label: "Lounging" },
    { value: "hosting friends and entertaining", label: "Hosting" },
    { value: "movie nights and gaming", label: "Movie nights" },
    { value: "reading, music and plants", label: "Reading nook" },
  ],
  bedroom: [
    { value: "deep restful sleep", label: "Deep sleep" },
    { value: "working from home", label: "Work from home" },
    { value: "a cozy reading corner", label: "Reading corner" },
    { value: "a playful kids room", label: "Kids & play" },
  ],
  kitchen: [
    { value: "serious home cooking", label: "Serious cooking" },
    { value: "hosting long dinners", label: "Dinner parties" },
    { value: "quick breakfasts at a bar", label: "Quick breakfasts" },
    { value: "morning coffee rituals", label: "Coffee ritual" },
  ],
  bathroom: [
    { value: "long spa-like soaks", label: "Spa soaks" },
    { value: "fast efficient mornings", label: "Fast mornings" },
    { value: "lots of hidden storage", label: "Storage" },
    { value: "doing laundry at home", label: "Laundry too" },
  ],
}

export const BUDGET_OPTIONS: {
  value: Answers["budget"]
  label: string
  blurb: string
}[] = [
  { value: "lean", label: "Lean", blurb: "Smart, affordable picks" },
  { value: "balanced", label: "Balanced", blurb: "Invest where it counts" },
  { value: "splurge", label: "Splurge", blurb: "Statement pieces" },
]

export type { EngineMode } from "./types"

export const TEXT_MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5", note: "Flagship" },
  { id: "claude-fable-5-1", label: "Claude Fable 5.1", note: "Flagship" },
  { id: "gpt-5.5", label: "GPT-5.5", note: "Flagship" },
  { id: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro", note: "Flagship" },
  { id: "gpt-6.1-sol", label: "GPT-6.1 Sol", note: "Flagship" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", note: "Fast" },
  { id: "gpt-5.4-mini", label: "GPT-5.4 mini", note: "Fast" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", note: "Cheap" },
  { id: "glm-5.3-flash", label: "GLM-5.3 Flash", note: "Cheap" },
  { id: "deepseek-v4.1-flash", label: "DeepSeek V4.1 Flash", note: "Cheap" },
] as const

export const EMBEDDING_MODELS = [
  { id: "text-embedding-3-small", label: "OpenAI 3 Small", note: "1536d" },
  { id: "text-embedding-3-large", label: "OpenAI 3 Large", note: "3072d" },
  { id: "gemini-embedding-2", label: "Gemini Embedding 2", note: "Google" },
  { id: "qwen3-embedding-8b", label: "Qwen3 Embedding 8B", note: "Open" },
] as const

export const DECISION_MODELS = [
  { id: "gpt-6-luna-decisions", label: "GPT-6 Luna", note: "OpenAI" },
  { id: "microsoft-decision-1", label: "Decision-1", note: "Microsoft" },
  { id: "jev-1.13.0", label: "Jev 1.13", note: "TypeSafe" },
] as const

export const IMAGE_MODELS = [
  {
    id: "gpt-image-2.5-sunburst",
    label: "GPT Image 2.5 Sunburst",
    reference: true,
  },
  { id: "gpt-image-2.5-flare", label: "GPT Image 2.5 Flare", reference: true },
  { id: "gpt-image-2", label: "GPT Image 2", reference: true },
  { id: "gemini-3-pro-image", label: "Gemini 3 Pro Image", reference: true },
  { id: "gemini-nano-banana-2.1", label: "Nano Banana 2.1", reference: true },
  { id: "seedream-5-0-pro", label: "Seedream 5.0 Pro", reference: true },
  { id: "qwen-image-3.0-pro", label: "Qwen Image 3.0 Pro", reference: false },
  { id: "grok-imagine-image-2-0", label: "Grok Imagine 2.0", reference: false },
  { id: "muse-image-1.0", label: "Muse Image 1.0", reference: false },
] as const

export const TEXT_MODEL_IDS = TEXT_MODELS.map((m) => m.id) as string[]
export const EMBEDDING_MODEL_IDS = EMBEDDING_MODELS.map((m) => m.id) as string[]
export const DECISION_MODEL_IDS = DECISION_MODELS.map((m) => m.id) as string[]
export const IMAGE_MODEL_IDS = IMAGE_MODELS.map((m) => m.id) as string[]

export const roomLabel = (room: RoomType) =>
  ROOM_OPTIONS.find((r) => r.value === room)!.label
export const styleLabel = (style: Style) =>
  STYLE_OPTIONS.find((s) => s.value === style)!.label
export const lightingLabel = (l: Lighting) =>
  LIGHTING_OPTIONS.find((o) => o.value === l)!.label

export function briefOf(a: Answers) {
  const palette = PALETTES[a.palette]
  const lighting = LIGHTING_OPTIONS.find((l) => l.value === a.lighting)!
  const style = STYLE_OPTIONS.find((s) => s.value === a.style)!
  return [
    `A ${style.label.toLowerCase()} ${roomLabel(a.room).toLowerCase()} (${style.blurb.toLowerCase()}).`,
    `Palette: ${palette?.label ?? a.palette} — ${palette?.blurb ?? ""}.`,
    `Mood: ${lighting.label.toLowerCase()}, ${lighting.blurb.toLowerCase()}.`,
    `Mostly used for ${a.focus}.`,
    `Budget: ${a.budget}.`,
    a.notes ? `Also: ${a.notes}` : "",
  ]
    .filter(Boolean)
    .join(" ")
}

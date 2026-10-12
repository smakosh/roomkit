export const ROOM_TYPES = ["living", "bedroom", "kitchen", "bathroom"] as const
export type RoomType = (typeof ROOM_TYPES)[number]

export const STYLES = [
  "modern",
  "scandinavian",
  "industrial",
  "bohemian",
  "japandi",
  "classic",
] as const
export type Style = (typeof STYLES)[number]

export const LIGHTINGS = ["daylight", "golden", "evening", "night"] as const
export type Lighting = (typeof LIGHTINGS)[number]

export type Placement =
  "wall" | "corner" | "center" | "ceiling" | "surface" | "wallMount" | "front"

export type Category =
  | "sofa"
  | "armchair"
  | "ottoman"
  | "coffee-table"
  | "side-table"
  | "media"
  | "tv"
  | "shelving"
  | "lamp-floor"
  | "lamp-table"
  | "lamp-ceiling"
  | "lamp-wall"
  | "rug"
  | "plant"
  | "decor"
  | "audio"
  | "bed"
  | "nightstand"
  | "wardrobe"
  | "desk"
  | "desk-chair"
  | "computer"
  | "bench"
  | "coat-rack"
  | "fridge"
  | "stove"
  | "sink"
  | "counter"
  | "upper-cabinet"
  | "hood"
  | "appliance"
  | "dining-table"
  | "dining-chair"
  | "bar"
  | "bar-stool"
  | "bathtub"
  | "shower"
  | "toilet"
  | "vanity"
  | "mirror"
  | "bath-storage"
  | "laundry"
  | "bin"

export interface Product {
  id: string
  sprite: string
  name: string
  maker: string
  rooms: RoomType[]
  category: Category
  placement: Placement
  styles: Style[]
  price: number
  materials: string[]
  description: string
  hosts?: Category[]
}

export interface Palette {
  wall: string
  floor: string
  wood: string
  fabric: string
  accent: string
  linen: string
  trim: string
}

export interface Answers {
  room: RoomType
  style: Style
  palette: string
  lighting: Lighting
  budget: "lean" | "balanced" | "splurge"
  focus: string
  notes?: string
}

export interface PickedItem {
  productId: string
  reason: string
  score?: number
}

export const ENGINE_MODES = ["embedding", "llm", "decision"] as const
export type EngineMode = (typeof ENGINE_MODES)[number]

export interface Design {
  title: string
  summary: string
  palette: Palette
  lighting: Lighting
  items: PickedItem[]
  engine: {
    mode: EngineMode
    model: string
    ms: number
    guides?: string[]
    usage?: { input: number; output: number }
  }
}

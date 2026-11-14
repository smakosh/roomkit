export const ROOM_TYPES = [
  "living",
  "bedroom",
  "kitchen",
  "bathroom",
  "dining",
  "office",
  "kids",
  "nursery",
  "entryway",
  "laundry",
  "studio",
  "closet",
  "balcony",
  "garden",
] as const
export type RoomType = (typeof ROOM_TYPES)[number]

export const OUTDOOR_ROOMS: readonly RoomType[] = ["balcony", "garden"]
export const isOutdoorRoom = (room: RoomType) => OUTDOOR_ROOMS.includes(room)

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
  | "sideboard"
  | "dresser"
  | "crib"
  | "shoe-storage"
  | "lounger"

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
  type?: string
  url?: string
  image?: string
  colors?: string[]
  rating?: { value: number; count: number }
  dims?: { w: number; d: number; h: number }
  model?: string
  sprites?: Record<string, SpriteEntry>
  outdoor?: boolean
}

export interface SpriteEntry {
  viewBox: number[]
  size: number[]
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

export const ENGINE_MODES = ["instant", "embedding", "llm", "decision"] as const
export type EngineMode = (typeof ENGINE_MODES)[number]

export interface Design {
  title: string
  summary: string
  palette: Palette
  lighting: Lighting
  items: PickedItem[]
  products?: Product[]
  engine: {
    mode: EngineMode
    model: string
    ms: number
    guides?: string[]
    usage?: { input: number; output: number }
  }
}

export interface PlacedOverride {
  key: string
  symbol: string
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
}

export const FLOOR_TEXTURES = [
  "plain",
  "planks",
  "herringbone",
  "tiles",
  "checker",
  "concrete",
  "carpet",
] as const
export type FloorTexture = (typeof FLOOR_TEXTURES)[number]

export const WALL_TEXTURES = [
  "plain",
  "stripes",
  "brick",
  "panelling",
  "tiles",
] as const
export type WallTexture = (typeof WALL_TEXTURES)[number]

export interface Finish {
  tints?: Record<string, string>
  floor?: FloorTexture
  wall?: WallTexture
}

export interface RoomDesign {
  id: string
  floorId: string
  answers: Answers
  design: Design
  layout?: PlacedOverride[]
  finish?: Finish
  createdAt: string
}

export interface Floor {
  id: string
  name: string
}

export interface HomeData {
  floors: Floor[]
  rooms: RoomDesign[]
}

export interface Home {
  id: string
  title: string
  country: string
  data: HomeData
  public: boolean
  slug: string
  createdAt: string
  updatedAt: string
}

export interface LocalizedProduct {
  available: boolean
  approximate?: boolean
  error?: boolean
  price?: number
  currency?: string
  url?: string
  name?: string
  type?: string
}

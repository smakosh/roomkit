export const TOOLS = [
  "hands",
  "hex-key",
  "phillips",
  "flat",
  "hammer",
  "mallet",
  "spanner",
  "pliers",
  "drill",
  "pencil",
  "level",
  "knife",
] as const
export type Tool = (typeof TOOLS)[number]

export const HARDWARE = [
  "dowel",
  "cam-bolt",
  "cam-lock",
  "confirmat",
  "screw",
  "bolt",
  "barrel-nut",
  "nut",
  "washer",
  "nail",
  "angle",
  "plate",
  "hinge",
  "rail",
  "shelf-pin",
  "plug",
  "glide",
  "foot",
  "caster",
  "knob",
  "handle",
  "strap",
  "wall-plug",
  "hex-key",
  "spanner",
  "spring",
  "clip",
  "other",
] as const
export type HardwareKind = (typeof HARDWARE)[number]

export const POSES = ["upright", "back", "front", "side", "down"] as const
export type Pose = (typeof POSES)[number]

export const FROM = ["top", "bottom", "left", "right", "front", "back"] as const
export type From = (typeof FROM)[number]

export interface Step {
  m: number
  page: number
  no: string
  title: string
  text: string
  parts: string[]
  hw: [code: string, count: number][]
  tool?: Tool
  pose: Pose
  from: From
  two?: boolean
  note?: string
}

export interface Hardware {
  code: string
  kind: HardwareKind
  n: number
}

export interface Manual {
  people: number
  minutes: number
  tools: Tool[]
  hardware: Hardware[]
  steps: Step[]
}

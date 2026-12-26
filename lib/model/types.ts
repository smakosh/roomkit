export type V2 = readonly [number, number]
export type V3 = readonly [number, number, number]

export const KINDS = [
  "wood",
  "paint",
  "gloss",
  "metal",
  "chrome",
  "glass",
  "frosted",
  "mirror",
  "fabric",
  "leather",
  "velvet",
  "fur",
  "weave",
  "plastic",
  "ceramic",
  "stone",
  "paper",
  "leaf",
  "rubber",
  "bulb",
  "screen",
] as const
export type Kind = (typeof KINDS)[number]

export interface Mat {
  c: string
  k: Kind
}

export type Geo =
  | { t: "box"; s: V3; r?: number }
  | { t: "cyl"; r: number; r2?: number; h: number; n?: number }
  | { t: "tube"; path: V3[]; r: number; f?: number; closed?: boolean }
  | { t: "lathe"; pts: V2[]; n?: number }
  | { t: "prism"; pts: V2[]; d: number; smooth?: boolean }
  | { t: "pad"; s: V3; r: number; puff?: number }
  | { t: "ribbon"; pts: V2[]; w: number | number[]; th: number }
  | {
      t: "shell"
      pts: V2[]
      w: number[]
      bend: number[]
      th: number
      soft?: boolean
    }
  | {
      t: "leaves"
      style: LeafStyle
      n: number
      s: V3
      seed: number
    }
  | { t: "foliage"; list: Leaf[] }
  | {
      t: "wrap"
      path: V2[]
      low: number[]
      high: number[]
      th: number
      lean?: number
    }

export const LEAF_SHAPES = [
  "lance",
  "oval",
  "heart",
  "round",
  "strap",
  "split",
  "needle",
] as const
export type LeafShape = (typeof LEAF_SHAPES)[number]

export interface Leaf {
  p: V3
  yaw: number
  pitch: number
  droop: number
  l: number
  w: number
  s: LeafShape
}

export type LeafStyle =
  "tree" | "palm" | "blade" | "bush" | "trail" | "round" | "fern" | "petal"

export type Joint =
  | { t: "hinge"; axis: "x" | "y"; pivot: V3; angle: number }
  | { t: "slide"; by: V3 }

export interface Part {
  id: string
  label: string
  geo: Geo
  mat: string
  at: V3
  rot?: V3
  group?: string
}

export interface Model {
  size: V3
  parts: Part[]
  mats: Record<string, Mat>
  joints: Record<string, Joint>
  main: string
  light?: { at: V3; spread: "all" | "down" | "up"; power: number }[]
  surface?: { y: number; w: number; d: number; z: number }
  seat?: { y: number; w: number; d: number; z: number }
}

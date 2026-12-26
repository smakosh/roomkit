import type { RoomSize, RoomType } from "../types"

export const WALL = 250
export const WALL_T = 12
export const DOOR = { w: 85, h: 208 }

export type Side = "back" | "left" | "front" | "right"

export interface Opening {
  side: Side
  kind: "window" | "door" | "glass" | "gate"
  at: number
  w: number
  h: number
  sill: number
}

export interface RoomSpec {
  w: number
  d: number
  openings: Opening[]
  outdoor?: "balcony" | "garden"
}

export const ROOM_SIZES: Record<RoomType, RoomSize> = {
  living: { w: 540, d: 440 },
  bedroom: { w: 440, d: 400 },
  kitchen: { w: 440, d: 380 },
  bathroom: { w: 320, d: 260 },
  dining: { w: 440, d: 400 },
  office: { w: 380, d: 340 },
  kids: { w: 400, d: 360 },
  nursery: { w: 360, d: 330 },
  entryway: { w: 380, d: 240 },
  laundry: { w: 340, d: 250 },
  studio: { w: 700, d: 500 },
  closet: { w: 380, d: 300 },
  balcony: { w: 420, d: 210 },
  garden: { w: 720, d: 560 },
}

const limits = (
  w0: number,
  d0: number,
  w1: number,
  d1: number
): [RoomSize, RoomSize] => [
  { w: w0, d: d0 },
  { w: w1, d: d1 },
]

export const SIZE_LIMITS: Record<RoomType, [min: RoomSize, max: RoomSize]> = {
  living: limits(320, 300, 900, 800),
  bedroom: limits(260, 260, 700, 650),
  kitchen: limits(240, 220, 700, 650),
  bathroom: limits(190, 180, 600, 500),
  dining: limits(280, 280, 750, 700),
  office: limits(230, 220, 650, 600),
  kids: limits(250, 250, 650, 600),
  nursery: limits(240, 230, 600, 550),
  entryway: limits(200, 160, 650, 450),
  laundry: limits(190, 170, 600, 450),
  studio: limits(440, 360, 1000, 800),
  closet: limits(210, 190, 650, 500),
  balcony: limits(200, 130, 800, 400),
  garden: limits(360, 300, 1200, 1000),
}

const pane = (at: number, w: number, h = 130, sill = 90): Opening => ({
  side: "back",
  kind: "window",
  at: Math.round(at),
  w: Math.round(w),
  h,
  sill,
})

const onLeft = (o: Opening): Opening => ({ ...o, side: "left" })

function windowsOf(room: RoomType, w: number, d: number): Opening[] {
  switch (room) {
    case "living":
      return w > 640
        ? [pane(w * 0.28, 150), pane(w * 0.72, 150)]
        : [pane(w * 0.6, Math.min(190, w * 0.38))]
    case "bedroom":
      return w >= 380
        ? [onLeft(pane(d * 0.52, Math.min(140, d * 0.38)))]
        : [pane(w * 0.74, Math.min(110, w * 0.32))]
    case "kitchen":
      return [pane(w * 0.5, Math.min(120, w * 0.28), 100, 112)]
    case "bathroom":
      return [pane(w * 0.8, 60, 55, 160)]
    case "dining":
      return [pane(w * 0.5, Math.min(180, w * 0.42))]
    case "office":
      return [pane(w * 0.6, Math.min(150, w * 0.42))]
    case "kids":
      return [pane(w * 0.68, Math.min(130, w * 0.34))]
    case "nursery":
      return [pane(w * 0.7, Math.min(120, w * 0.34))]
    case "laundry":
      return [pane(w * 0.74, 80, 70, 150)]
    case "studio":
      return [pane(w * 0.24, 140), pane(w * 0.72, 160)]
    case "balcony":
      return [pane(w * 0.3, Math.min(130, w * 0.34))]
    default:
      return []
  }
}

export const clampSize = (room: RoomType, size: RoomSize): RoomSize => {
  const [lo, hi] = SIZE_LIMITS[room]
  const fit = (v: number, a: number, b: number) =>
    Math.round(Math.min(b, Math.max(a, v)) / 10) * 10
  return { w: fit(size.w, lo.w, hi.w), d: fit(size.d, lo.d, hi.d) }
}

export function roomSpec(room: RoomType, size?: RoomSize): RoomSpec {
  const { w, d } = size ?? ROOM_SIZES[room]
  const openings = windowsOf(room, w, d)
  if (room === "balcony")
    openings.push({
      side: "back",
      kind: "glass",
      at: Math.round(w * 0.76),
      w: 90,
      h: 212,
      sill: 0,
    })
  else if (room === "garden")
    openings.push({
      side: "front",
      kind: "gate",
      at: w - 100,
      w: 110,
      h: 100,
      sill: 0,
    })
  else
    openings.push({
      side: "front",
      kind: "door",
      at: w - 72,
      w: DOOR.w,
      h: DOOR.h,
      sill: 0,
    })
  return {
    w,
    d,
    openings,
    ...(room === "balcony" || room === "garden" ? { outdoor: room } : {}),
  }
}

export const lengthOf = (spec: RoomSpec, side: Side) =>
  side === "back" || side === "front" ? spec.w : spec.d

export const isEntry = (o: Opening) => o.kind !== "window"

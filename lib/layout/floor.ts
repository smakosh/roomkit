import type { Turn } from "../types"
import { WALL_T, type RoomSpec } from "./room"

export interface FloorRoom {
  id: string
  spec: RoomSpec
}

export interface FloorSpot {
  id: string
  x: number
  z: number
  turn: Turn
  w: number
  d: number
}

export interface FloorPlan {
  spots: FloorSpot[]
  hall: {
    x0: number
    x1: number
    z0: number
    z1: number
    north: [number, number][]
    south: [number, number][]
  } | null
  w: number
  d: number
}

const HALL = 130
const GAP = WALL_T * 2

const gaps = (
  taken: [number, number][],
  from: number,
  to: number
): [number, number][] => {
  const out: [number, number][] = []
  let at = from
  for (const [a, b] of [...taken].sort((p, q) => p[0] - q[0])) {
    if (a - at > 1) out.push([at, a])
    at = Math.max(at, b)
  }
  if (to - at > 1) out.push([at, to])
  return out
}

// Rooms sit on both sides of a hallway with their doors opening into it.
export function planFloor(rooms: FloorRoom[]): FloorPlan {
  if (rooms.length === 1) {
    const [{ id, spec }] = rooms
    return {
      spots: [{ id, x: 0, z: 0, turn: 0, w: spec.w, d: spec.d }],
      hall: null,
      w: spec.w,
      d: spec.d,
    }
  }
  const north: FloorRoom[] = []
  const south: FloorRoom[] = []
  const wide = (list: FloorRoom[]) =>
    list.reduce((s, r) => s + r.spec.w + GAP, 0)
  const outside = rooms.filter((r) => r.spec.outdoor)
  const inside = rooms
    .filter((r) => !r.spec.outdoor)
    .sort((a, b) => b.spec.w - a.spec.w)
  for (const r of inside) (wide(north) <= wide(south) ? north : south).push(r)
  for (const r of outside) (wide(south) <= wide(north) ? south : north).push(r)
  const order = new Map(rooms.map((r, i) => [r.id, i]))
  const sort = (list: FloorRoom[]) =>
    list.sort((a, b) => order.get(a.id)! - order.get(b.id)!)
  sort(north)
  sort(south)
  const spots: FloorSpot[] = []
  const nd = Math.max(...north.map((r) => r.spec.d), 0)
  const z0 = nd + WALL_T
  const z1 = z0 + HALL
  const place = (list: FloorRoom[], up: boolean) => {
    let x = 0
    const taken: [number, number][] = []
    for (const { id, spec } of list) {
      const doorBack = spec.openings.some(
        (o) => o.side === "back" && o.kind !== "window"
      )
      const flipped = up === doorBack
      spots.push({
        id,
        x,
        z: up ? z0 - WALL_T - spec.d : z1 + WALL_T,
        turn: flipped ? 2 : 0,
        w: spec.w,
        d: spec.d,
      })
      taken.push([x - WALL_T, x + spec.w + WALL_T])
      x += spec.w + GAP
    }
    return { taken, end: x - GAP }
  }
  const a = place(north, true)
  const b = place(south, false)
  const end = Math.max(a.end, b.end)
  return {
    spots,
    hall: {
      x0: 0,
      x1: end,
      z0,
      z1,
      north: gaps(a.taken, 0, end),
      south: gaps(b.taken, 0, end),
    },
    w: end,
    d: z1 + WALL_T + Math.max(...south.map((r) => r.spec.d), 0),
  }
}

"use client"

import * as React from "react"

import type { Composition, Opening } from "@/lib/layout"
import { planFloor, type FloorSpot } from "@/lib/layout/floor"
import { planOf } from "@/lib/scene"
import type { Finish, Palette } from "@/lib/types"
import { cn } from "@/lib/utils"

export interface PlanRoom {
  id: string
  name: string
  composition: Composition
  palette: Palette
  finish?: Finish
}

const T = 12

function wallGap(o: Opening, w: number, d: number) {
  const [a, b] = [o.at - o.w / 2, o.at + o.w / 2]
  if (o.side === "back") return { x: a, y: -T, w: b - a, h: T }
  if (o.side === "front") return { x: a, y: d, w: b - a, h: T }
  if (o.side === "left") return { x: -T, y: a, w: T, h: b - a }
  return { x: w, y: a, w: T, h: b - a }
}

function Room({
  room,
  spot,
  on,
  onOpen,
}: {
  room: PlanRoom
  spot: FloorSpot
  on: boolean
  onOpen: () => void
}) {
  const { spec, placed } = room.composition
  const { w, d } = spec
  const flip =
    spot.turn === 2 ? `rotate(180 ${spot.x + w / 2} ${spot.z + d / 2}) ` : ""
  const order = [...placed]
    .filter((p) => p.mount !== "ceiling")
    .sort(
      (a, b) =>
        (a.mount === "rug" ? -1 : a.y + a.h) -
        (b.mount === "rug" ? -1 : b.y + b.h)
    )
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`Open ${room.name}`}
      onClick={onOpen}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
      className="group cursor-pointer outline-none"
    >
      <g transform={`${flip}translate(${spot.x} ${spot.z})`}>
        <rect
          x={-T}
          y={-T}
          width={w + T * 2}
          height={d + T * 2}
          fill="var(--line)"
        />
        <rect
          width={w}
          height={d}
          fill={spec.outdoor === "garden" ? "#a9c27f" : room.palette.floor}
        />
        <rect
          width={w}
          height={d}
          fill="#fff"
          className={cn(
            "transition-opacity",
            on ? "opacity-15" : "opacity-45 group-hover:opacity-25"
          )}
        />
        {spec.openings.map((o, i) => {
          const g = wallGap(o, w, d)
          return (
            <rect
              key={i}
              x={g.x}
              y={g.y}
              width={g.w}
              height={g.h}
              fill={o.kind === "window" ? "#bfe0f4" : "var(--background)"}
              stroke="var(--line)"
              strokeWidth="1.5"
            />
          )
        })}
        {order.map((p) => (
          <g
            key={p.key}
            transform={`translate(${(p.x + p.w / 2).toFixed(1)} ${(p.z + p.d / 2).toFixed(1)}) rotate(${p.turn * -90})`}
            stroke="#111"
            strokeWidth="1.1"
            strokeLinejoin="round"
            opacity={p.mount === "wall" && p.y > 60 ? 0.5 : 1}
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: planOf(p, room.finish) }}
          />
        ))}
      </g>
      <g
        transform={`translate(${spot.x + w / 2} ${spot.z + d / 2})`}
        pointerEvents="none"
      >
        <rect
          x={-(room.name.length * 7.4 + 20)}
          y={-19}
          width={room.name.length * 14.8 + 40}
          height={38}
          rx={19}
          fill={on ? "#ffdb00" : "#fff"}
          stroke="#111"
          strokeWidth="2.4"
        />
        <text
          textAnchor="middle"
          y={8}
          fontSize="22"
          fontWeight="800"
          fill="#111"
          letterSpacing="-.6"
        >
          {room.name}
        </text>
      </g>
    </g>
  )
}

export function PlanDrawing({
  rooms,
  active,
  onOpen,
  className,
}: {
  rooms: PlanRoom[]
  active?: string | null
  onOpen: (id: string) => void
  className?: string
}) {
  const plan = React.useMemo(
    () => planFloor(rooms.map((r) => ({ id: r.id, spec: r.composition.spec }))),
    [rooms]
  )
  const pad = 40
  return (
    <svg
      viewBox={`${-pad} ${-pad} ${plan.w + pad * 2} ${plan.d + pad * 2}`}
      aria-label="Floor plan"
      className={cn("block h-full w-full", className)}
    >
      {plan.hall && (
        <rect
          x={plan.hall.x0 - T}
          y={plan.hall.z0 - T}
          width={plan.hall.x1 - plan.hall.x0 + T * 2}
          height={plan.hall.z1 - plan.hall.z0 + T * 2}
          fill="var(--muted)"
          stroke="var(--line)"
          strokeWidth={T}
        />
      )}
      {plan.spots.map((s) => {
        const room = rooms.find((r) => r.id === s.id)!
        return (
          <Room
            key={s.id}
            room={room}
            spot={s}
            on={active === s.id}
            onOpen={() => onOpen(s.id)}
          />
        )
      })}
    </svg>
  )
}

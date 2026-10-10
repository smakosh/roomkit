"use client"

import * as React from "react"

import { SPRITES } from "@/lib/catalog"
import { iso, paletteStyle, pts } from "@/lib/iso"
import {
  depthSort,
  FLOOR_Y,
  WALL_H,
  type Composition,
  type Placed,
} from "@/lib/layout"
import type { Lighting, Palette } from "@/lib/types"
import { cn } from "@/lib/utils"

const AMBIENT: Record<Lighting, { color: string; opacity: number }> = {
  daylight: { color: "#fffaf0", opacity: 0 },
  golden: { color: "#f6c890", opacity: 0.32 },
  evening: { color: "#b98f72", opacity: 0.42 },
  night: { color: "#28324c", opacity: 0.62 },
}

const LAMP_STRENGTH: Record<Lighting, number> = {
  daylight: 0.25,
  golden: 0.5,
  evening: 0.95,
  night: 1,
}
const SUN: Record<
  Lighting,
  { opacity: number; reach: number; skew: number; glow: string } | null
> = {
  daylight: { opacity: 0.55, reach: 1.1, skew: 0.35, glow: "day" },
  golden: { opacity: 0.75, reach: 1.8, skew: 0.8, glow: "warm" },
  evening: null,
  night: null,
}

function SpriteUse({ item }: { item: Placed }) {
  const vb = SPRITES[item.symbol]?.viewBox
  if (!vb) return null
  const [ox, oy] = iso(item.x, item.y, item.z)
  return (
    <use
      href={`#${item.symbol}`}
      x={ox + vb[0]}
      y={oy + vb[1]}
      width={vb[2]}
      height={vb[3]}
    />
  )
}

interface RoomSceneProps {
  composition: Composition
  palette: Palette
  lighting: Lighting
  numbering?: Map<string, number>
  activeId?: string | null
  onHover?: (id: string | null) => void
  onSelect?: (id: string) => void
  animate?: boolean
  className?: string
  showMarkers?: boolean
}

export const RoomScene = React.forwardRef<SVGSVGElement, RoomSceneProps>(
  function RoomScene(
    {
      composition,
      palette,
      lighting,
      numbering,
      activeId,
      onHover,
      onSelect,
      animate = true,
      className,
      showMarkers = true,
    },
    ref
  ) {
    const { spec, placed } = composition
    const W = spec.w
    const D = spec.d
    const H = FLOOR_Y + WALL_H

    const floors = placed.filter((p) => p.layer === "floor")
    const walls = placed.filter((p) => p.layer === "wall")
    const rugs = placed.filter((p) => p.layer === "rug")
    const items = depthSort(placed.filter((p) => p.layer === "item"))

    const thickness = walls.find((w) => w.key.startsWith("wallR"))?.d ?? 0.05

    const corners: [number, number][] = [
      iso(-thickness, H, -thickness),
      iso(W, H, -thickness),
      iso(-thickness, H, D),
      iso(W, 0, D),
      iso(W, 0, 0),
      iso(0, 0, D),
    ]
    const xs = corners.map((c) => c[0])
    const ys = corners.map((c) => c[1])
    const pad = 28
    const minX = Math.min(...xs) - pad
    const minY = Math.min(...ys) - pad
    const viewBox = [
      minX,
      minY,
      Math.max(...xs) - minX + pad,
      Math.max(...ys) - minY + pad + 24,
    ]

    const silhouette = pts([
      iso(-thickness, 0, D),
      iso(-thickness, H, D),
      iso(-thickness, H, -thickness),
      iso(W, H, -thickness),
      iso(W, 0, -thickness),
      iso(W, 0, D),
    ])
    const shadowFloor = pts([
      iso(0, 0, 0),
      iso(W, 0, 0),
      iso(W, 0, D),
      iso(0, 0, D),
    ])
    const cornerCap = pts([
      iso(-thickness, H, -thickness),
      iso(0, H, -thickness),
      iso(0, H, 0),
      iso(-thickness, H, 0),
    ])

    const ambient = AMBIENT[lighting]
    const sun = SUN[lighting]
    const lampStrength = LAMP_STRENGTH[lighting]
    const glowKind = lighting === "night" ? "candle" : "warm"

    const windowBeams = sun
      ? walls
          .filter((w) => w.light === "window")
          .map((w) => {
            const onR = w.key.startsWith("wallR")
            const a0 = (onR ? w.x : w.z) + 0.26
            const a1 = (onR ? w.x : w.z) + 0.74
            const r = sun.reach
            const s = sun.skew
            const poly = onR
              ? [
                  iso(a0, FLOOR_Y, 0),
                  iso(a1, FLOOR_Y, 0),
                  iso(Math.min(W, a1 + s), FLOOR_Y, Math.min(D, r)),
                  iso(Math.min(W, a0 + s), FLOOR_Y, Math.min(D, r)),
                ]
              : [
                  iso(0, FLOOR_Y, a0),
                  iso(0, FLOOR_Y, a1),
                  iso(Math.min(W, r), FLOOR_Y, Math.min(D, a1 + s)),
                  iso(Math.min(W, r), FLOOR_Y, Math.min(D, a0 + s)),
                ]
            return { key: w.key, poly: pts(poly) }
          })
      : []

    const lights = items
      .filter((i) => i.light)
      .map((i) => {
        const top =
          i.light === "ceiling"
            ? i.y
            : i.y + i.h * (i.light === "floor" ? 0.92 : 0.75)
        const [cx, cy] = iso(i.x + i.w / 2, top, i.z + i.d / 2)
        const [fx, fy] = iso(i.x + i.w / 2, FLOOR_Y, i.z + i.d / 2)
        const radius =
          i.light === "ceiling" ? 140 : i.light === "floor" ? 115 : 80
        return { key: i.key, cx, cy, fx, fy, radius, pool: i.light !== "wall" }
      })

    const markers = items
      .filter((i) => i.productId && numbering?.has(i.productId))
      .reduce<Placed[]>(
        (acc, i) =>
          acc.some((a) => a.productId === i.productId) ? acc : [...acc, i],
        []
      )

    let order = 0
    const delay = () => `${(order++ * 45).toFixed(0)}ms`

    return (
      <svg
        ref={ref}
        viewBox={viewBox.join(" ")}
        className={cn(
          "room-scene select-none",
          animate && "room-scene--animate",
          activeId && "room-scene--focus",
          className
        )}
        style={paletteStyle(palette, lighting)}
        role="img"
        aria-label="Isometric room composed from the furniture sprite"
      >
        <ellipse
          cx={iso(W / 2, 0, D / 2)[0]}
          cy={iso(W, 0, D)[1] + 6}
          rx={(W + D) * 40}
          ry={14}
          fill="#000"
          opacity={0.08}
        />
        <g>
          {floors.map((f) => (
            <SpriteUse key={f.key} item={f} />
          ))}
        </g>
        <polygon points={shadowFloor} fill="#000" opacity={0.04} />
        <g>
          {walls.map((w) => (
            <SpriteUse key={w.key} item={w} />
          ))}
          <polygon
            points={cornerCap}
            style={{ fill: "color-mix(in srgb, var(--trim) 87%, #000)" }}
          />
        </g>
        <g>
          {windowBeams.map((b) => (
            <polygon
              key={b.key}
              points={b.poly}
              fill="url(#g-beam)"
              opacity={sun?.opacity}
              style={{ mixBlendMode: "screen" }}
            />
          ))}
        </g>
        <g>
          {rugs.map((r) => (
            <g
              key={r.key}
              className="room-piece"
              style={{ animationDelay: delay() }}
            >
              <SpriteUse item={r} />
            </g>
          ))}
        </g>
        <g>
          {items.map((i) => (
            <g
              key={i.key}
              className={cn("room-piece", i.productId && "room-piece--product")}
              data-active={
                i.productId && i.productId === activeId ? "" : undefined
              }
              style={{ animationDelay: delay() }}
              onPointerEnter={
                i.productId ? () => onHover?.(i.productId!) : undefined
              }
              onPointerLeave={i.productId ? () => onHover?.(null) : undefined}
              onClick={i.productId ? () => onSelect?.(i.productId!) : undefined}
            >
              {i.light === "ceiling" && (
                <line
                  x1={iso(i.x + i.w / 2, i.y + i.h, i.z + i.d / 2)[0]}
                  y1={iso(i.x + i.w / 2, i.y + i.h, i.z + i.d / 2)[1]}
                  x2={iso(i.x + i.w / 2, H, i.z + i.d / 2)[0]}
                  y2={iso(i.x + i.w / 2, H, i.z + i.d / 2)[1]}
                  stroke="#3a3430"
                  strokeWidth={1.2}
                />
              )}
              <SpriteUse item={i} />
            </g>
          ))}
        </g>
        {ambient.opacity > 0 && (
          <polygon
            points={silhouette}
            fill={ambient.color}
            opacity={ambient.opacity}
            style={{ mixBlendMode: "multiply" }}
            pointerEvents="none"
          />
        )}
        <g pointerEvents="none" style={{ mixBlendMode: "screen" }}>
          {lights.map((l) => (
            <React.Fragment key={l.key}>
              {l.pool && (
                <use
                  href={`#fx-pool-${glowKind}`}
                  x={l.fx - l.radius}
                  y={l.fy - l.radius / 2}
                  width={l.radius * 2}
                  height={l.radius}
                  opacity={lampStrength * 0.75}
                />
              )}
              <use
                href={`#fx-glow-${glowKind}`}
                x={l.cx - l.radius / 2}
                y={l.cy - l.radius / 2}
                width={l.radius}
                height={l.radius}
                opacity={lampStrength}
              />
            </React.Fragment>
          ))}
        </g>
        {showMarkers && (
          <g className="room-markers">
            {markers.map((m) => {
              const n = numbering!.get(m.productId!)!
              const [mx, my] = iso(m.x + m.w / 2, m.y + m.h, m.z + m.d / 2)
              const active = m.productId === activeId
              return (
                <g
                  key={m.key}
                  transform={`translate(${mx.toFixed(1)} ${(my - 16).toFixed(1)})`}
                  className={cn("room-marker", active && "room-marker--active")}
                  onPointerEnter={() => onHover?.(m.productId!)}
                  onPointerLeave={() => onHover?.(null)}
                  onClick={() => onSelect?.(m.productId!)}
                >
                  <line y1={4} y2={14} />
                  <circle r={9} />
                  <text dy="0.35em" textAnchor="middle">
                    {n}
                  </text>
                </g>
              )
            })}
          </g>
        )}
      </svg>
    )
  }
)

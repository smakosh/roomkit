"use client"

import * as React from "react"

import { SPRITES } from "@/lib/catalog"
import { CSS_INKS, finishParts } from "@/lib/finish"
import { iso, paletteStyle, pts, R2, SCALE } from "@/lib/iso"
import {
  carriedBy,
  depthSort,
  FLOOR_Y,
  hostOf,
  WALL_H,
  type Composition,
  type Placed,
} from "@/lib/layout"
import type { Finish, Lighting, Palette } from "@/lib/types"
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

export interface Move {
  key: string
  x: number
  y: number
  z: number
}

interface Drag {
  key: string
  keys: Set<string>
  start: [number, number]
  dx: number
  dz: number
  moved: boolean
}

const SNAP = 0.025
const snap = (v: number) => Math.round(v / SNAP) * SNAP

function constrain(
  item: Placed,
  all: Placed[],
  W: number,
  D: number,
  dx: number,
  dz: number
): [number, number] {
  const host = item.y > FLOOR_Y + 0.01 ? hostOf(item, all) : undefined
  const raised = item.layer === "item" && item.y > FLOOR_Y + 0.01 && !host
  const mountedR = raised && item.light !== "ceiling" && item.z < 0.02
  const mountedL =
    raised && item.light !== "ceiling" && !mountedR && item.x < 0.02
  if (mountedR) dz = 0
  if (mountedL) dx = 0
  const [x0, x1, z0, z1] = host
    ? [host.x, host.x + host.w - item.w, host.z, host.z + host.d - item.d]
    : [0, W - item.w, 0, D - item.d]
  const x = Math.min(Math.max(snap(item.x + dx), x0), Math.max(x0, x1))
  const z = Math.min(Math.max(snap(item.z + dz), z0), Math.max(z0, z1))
  return [x - item.x, z - item.z]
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
  finish?: Finish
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
  onMove?: (moves: Move[]) => void
  onRotate?: (key: string) => void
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
      onMove,
      onRotate,
      finish,
    },
    ref
  ) {
    const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "")
    const svgRef = React.useRef<SVGSVGElement>(null)
    React.useImperativeHandle(ref, () => svgRef.current!, [])
    const [drag, setDrag] = React.useState<Drag | null>(null)
    const [touched, setTouched] = React.useState(false)
    const [hoverKey, setHoverKey] = React.useState<string | null>(null)
    const { spec } = composition
    const base = composition.placed
    const placed = React.useMemo(
      () =>
        drag
          ? base.map((p) =>
              drag.keys.has(p.key)
                ? { ...p, x: p.x + drag.dx, z: p.z + drag.dz }
                : p
            )
          : base,
      [base, drag]
    )

    const toSvg = (e: React.PointerEvent | PointerEvent): [number, number] => {
      const svg = svgRef.current!
      const pt = svg.createSVGPoint()
      pt.x = e.clientX
      pt.y = e.clientY
      const m = svg.getScreenCTM()!.inverse()
      const r = pt.matrixTransform(m)
      return [r.x, r.y]
    }

    const startDrag = (item: Placed) => (e: React.PointerEvent) => {
      if (!onMove || e.button !== 0) return
      e.preventDefault()
      e.stopPropagation()
      ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
      const keys = new Set([
        item.key,
        ...carriedBy(item, base).map((q) => q.key),
      ])
      setDrag({
        key: item.key,
        keys,
        start: toSvg(e),
        dx: 0,
        dz: 0,
        moved: false,
      })
    }

    const moveDrag = (e: React.PointerEvent) => {
      if (!drag) return
      const [sx, sy] = toSvg(e)
      const a = (sx - drag.start[0]) / (R2 * SCALE)
      const b = (sy - drag.start[1]) / (0.5 * R2 * SCALE)
      const item = base.find((p) => p.key === drag.key)!
      const [dx, dz] = constrain(
        item,
        base,
        spec.w,
        spec.d,
        (a + b) / 2,
        (b - a) / 2
      )
      const moved =
        drag.moved || Math.hypot(sx - drag.start[0], sy - drag.start[1]) > 3
      if (moved && !touched) setTouched(true)
      setDrag({ ...drag, dx, dz, moved })
    }

    const endDrag = () => {
      if (!drag) return
      const item = base.find((p) => p.key === drag.key)
      if (drag.moved && (drag.dx || drag.dz))
        onMove?.(
          base
            .filter((p) => drag.keys.has(p.key))
            .map((p) => ({
              key: p.key,
              x: p.x + drag.dx,
              y: p.y,
              z: p.z + drag.dz,
            }))
        )
      else if (!drag.moved && item?.productId) onSelect?.(item.productId)
      setDrag(null)
    }
    const W = spec.w
    const D = spec.d
    const outdoor = Boolean(spec.outdoor)
    const wallHeight = outdoor
      ? (base.find((p) => p.layer === "wall")?.h ?? WALL_H)
      : WALL_H
    const H = FLOOR_Y + wallHeight

    const rotatable = (p: Placed) =>
      Boolean(onRotate) &&
      (p.layer === "item" || p.layer === "rug") &&
      !p.fixture &&
      p.light !== "ceiling"
    const enter = (p: Placed) => () => {
      if (drag) return
      setHoverKey(p.key)
      if (p.productId) onHover?.(p.productId)
    }
    const leave = (p: Placed) => () => {
      if (drag) return
      setHoverKey((k) => (k === p.key ? null : k))
      if (p.productId) onHover?.(null)
    }
    React.useEffect(() => {
      if (!onRotate) return
      const onKey = (e: KeyboardEvent) => {
        if (e.key.toLowerCase() !== "r" || e.metaKey || e.ctrlKey) return
        const tag = (e.target as HTMLElement | null)?.tagName
        if (tag === "INPUT" || tag === "TEXTAREA") return
        const p = hoverKey ? base.find((q) => q.key === hoverKey) : undefined
        if (p && rotatable(p)) onRotate(p.key)
      }
      window.addEventListener("keydown", onKey)
      return () => window.removeEventListener("keydown", onKey)
    })
    const hovered =
      hoverKey && !drag ? placed.find((p) => p.key === hoverKey) : undefined
    const rotateHandle =
      hovered && rotatable(hovered)
        ? iso(
            hovered.x + hovered.w / 2,
            hovered.y + hovered.h,
            hovered.z + hovered.d / 2
          )
        : null

    const floors = placed.filter((p) => p.layer === "floor")
    const walls = placed.filter((p) => p.layer === "wall")
    const rugs = placed.filter((p) => p.layer === "rug")
    const items = depthSort(placed.filter((p) => p.layer === "item"))
    const dragged = drag ? placed.find((p) => p.key === drag.key) : undefined
    const footprint =
      dragged && drag?.moved
        ? {
            points: pts([
              iso(dragged.x, FLOOR_Y + 0.002, dragged.z),
              iso(dragged.x + dragged.w, FLOOR_Y + 0.002, dragged.z),
              iso(
                dragged.x + dragged.w,
                FLOOR_Y + 0.002,
                dragged.z + dragged.d
              ),
              iso(dragged.x, FLOOR_Y + 0.002, dragged.z + dragged.d),
            ]),
            clash:
              dragged.layer === "item" &&
              dragged.y <= FLOOR_Y + 0.01 &&
              items.some(
                (q) =>
                  !drag!.keys.has(q.key) &&
                  q.y <= FLOOR_Y + 0.01 &&
                  q.x < dragged.x + dragged.w - 0.01 &&
                  dragged.x < q.x + q.w - 0.01 &&
                  q.z < dragged.z + dragged.d - 0.01 &&
                  dragged.z < q.z + q.d - 0.01
              ),
          }
        : null

    const parts = React.useMemo(
      () => finishParts({ finish, composition, uid, inks: CSS_INKS }),
      [finish, composition, uid]
    )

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
        ref={svgRef}
        viewBox={viewBox.join(" ")}
        className={cn(
          "room-scene select-none",
          animate && !touched && "room-scene--animate",
          activeId && !drag && "room-scene--focus",
          onMove && "room-scene--editable",
          drag?.moved && "room-scene--dragging",
          className
        )}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => setDrag(null)}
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
        <defs dangerouslySetInnerHTML={{ __html: parts.defs }} />
        <g dangerouslySetInnerHTML={{ __html: parts.floor }} />
        <polygon points={shadowFloor} fill="#000" opacity={0.04} />
        <g>
          {walls.map((w) => (
            <SpriteUse key={w.key} item={w} />
          ))}
          <g dangerouslySetInnerHTML={{ __html: parts.walls }} />
          {!outdoor && (
            <polygon
              points={cornerCap}
              style={{ fill: "color-mix(in srgb, var(--trim) 87%, #000)" }}
            />
          )}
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
              className={cn(
                "room-piece",
                r.productId && "room-piece--product",
                onMove && "room-piece--draggable",
                drag?.key === r.key && drag.moved && "room-piece--lifted"
              )}
              data-active={
                r.productId && r.productId === activeId ? "" : undefined
              }
              style={{ animationDelay: delay() }}
              onPointerDown={startDrag(r)}
              onPointerEnter={enter(r)}
              onPointerLeave={leave(r)}
            >
              <g filter={parts.filterOf(r)}>
                <SpriteUse item={r} />
              </g>
            </g>
          ))}
        </g>
        {footprint && (
          <polygon
            points={footprint.points}
            className={cn(
              "room-footprint",
              footprint.clash && "room-footprint--clash"
            )}
            pointerEvents="none"
          />
        )}
        <g>
          {items.map((i) => (
            <g
              key={i.key}
              className={cn(
                "room-piece",
                i.productId && "room-piece--product",
                onMove && "room-piece--draggable",
                drag?.keys.has(i.key) && drag.moved && "room-piece--lifted"
              )}
              data-active={
                i.productId && i.productId === activeId ? "" : undefined
              }
              style={{ animationDelay: delay() }}
              onPointerDown={startDrag(i)}
              onPointerEnter={enter(i)}
              onPointerLeave={leave(i)}
              onClick={
                i.productId && !onMove
                  ? () => onSelect?.(i.productId!)
                  : undefined
              }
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
              <g filter={parts.filterOf(i)}>
                <SpriteUse item={i} />
              </g>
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
        {rotateHandle && hovered && (
          <g
            className="room-rotate"
            transform={`translate(${(rotateHandle[0] + 22).toFixed(1)} ${(rotateHandle[1] - 14).toFixed(1)})`}
            onPointerDown={(e) => {
              e.stopPropagation()
              e.preventDefault()
            }}
            onPointerEnter={() => setHoverKey(hovered.key)}
            onClick={(e) => {
              e.stopPropagation()
              onRotate?.(hovered.key)
            }}
          >
            <title>Rotate (R)</title>
            <circle r={11} />
            <path
              transform="translate(-6 -6) scale(0.5)"
              d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5"
            />
          </g>
        )}
        {showMarkers && !drag?.moved && (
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

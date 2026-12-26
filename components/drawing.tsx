"use client"

import * as React from "react"

import { pieceName } from "@/lib/edit"
import { movePiece, type Composition, type Placed } from "@/lib/layout"
import {
  glows,
  iso,
  pieceSvg,
  pts,
  sceneOf,
  shadow,
  unproject,
  unturn,
  washFilter,
  viewFrom,
  WASH,
  type Piece,
  type Point,
  type Quarter,
} from "@/lib/scene"
import type { Finish, Lighting, Palette } from "@/lib/types"
import { cn } from "@/lib/utils"

type At = Pick<PointerEvent, "clientX" | "clientY">

export interface DrawingProps {
  composition: Composition
  palette: Palette
  lighting?: Lighting
  finish?: Finish
  quarter?: Quarter
  className?: string
  label?: string
  animate?: boolean
}

const html = (__html: string) => ({ __html })

function halo(p: Placed): string {
  const [x0, x1, z0, z1] = [p.x - 2, p.x + p.w + 2, p.z - 2, p.z + p.d + 2]
  const top = p.y + p.h
  const line = (list: Point[]) => `<polyline points="${pts(list)}"/>`
  const y = p.mount === "rug" ? 0.5 : p.y
  if (p.mount === "rug")
    return line([
      iso(x0, y, z0),
      iso(x1, y, z0),
      iso(x1, y, z1),
      iso(x0, y, z1),
      iso(x0, y, z0),
    ])
  return [
    line([
      iso(x0, top, z0),
      iso(x1, top, z0),
      iso(x1, top, z1),
      iso(x0, top, z1),
      iso(x0, top, z0),
    ]),
    line([iso(x1, top, z0), iso(x1, y, z0), iso(x1, y, z1), iso(x1, top, z1)]),
    line([iso(x1, y, z1), iso(x0, y, z1), iso(x0, top, z1)]),
  ].join("")
}

export function Drawing({
  composition,
  palette,
  lighting = "daylight",
  finish,
  quarter = 0,
  className,
  label,
  animate = false,
  selected,
  onSelect,
  onMove,
  onKey,
}: DrawingProps & {
  selected?: string | null
  onSelect?: (key: string | null) => void
  onMove?: (next: Composition, done: boolean) => void
  onKey?: (key: string, e: React.KeyboardEvent) => void
}) {
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, "")
  const uid = `d${id}`
  const own = React.useRef<SVGSVGElement | null>(null)
  const drag = React.useRef<{
    key: string
    start: Point
    centre: Point
    moved: boolean
    last: Composition | null
  } | null>(null)
  const [bad, setBad] = React.useState(false)
  const scene = React.useMemo(
    () => sceneOf(composition, { palette, uid, lighting, finish, quarter }),
    [composition, palette, uid, lighting, finish, quarter]
  )
  const light = React.useMemo(
    () => glows(scene, lighting, uid),
    [scene, lighting, uid]
  )
  const { x, y, w, h } = scene.frame
  const wash = WASH[lighting]
  const active = Boolean(onSelect)

  const point = (e: At): Point => {
    const svg = own.current!
    const m = svg.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return [p.x, p.y]
  }
  const floorAt = (e: At, height: number): Point =>
    unturn(composition.spec, quarter, unproject(...point(e), height))

  const hand = React.useRef<{ slide: (e: At) => void; drop: () => void }>(null)
  const follow = () => {
    const move = (e: PointerEvent) =>
      e.buttons ? hand.current?.slide(e) : release()
    const release = () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", release)
      window.removeEventListener("pointercancel", release)
      hand.current?.drop()
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", release)
    window.addEventListener("pointercancel", release)
  }
  const press = (e: React.PointerEvent, key: string) => {
    if (e.button > 0) return
    e.stopPropagation()
    onSelect?.(key)
    if (!onMove) return
    const p = composition.placed.find((q) => q.key === key)!
    follow()
    drag.current = {
      key,
      start: floorAt(e, p.y),
      centre: [p.x + p.w / 2, p.z + p.d / 2],
      moved: false,
      last: null,
    }
  }
  const slide = (e: At) => {
    const d = drag.current
    if (!d || !own.current) return
    const p = composition.placed.find((q) => q.key === d.key)
    if (!p) return
    const at = floorAt(e, p.y)
    const [dx, dz] = [at[0] - d.start[0], at[1] - d.start[1]]
    if (!d.moved && Math.hypot(dx, dz) < 5) return
    d.moved = true
    const next = movePiece(
      composition,
      d.key,
      d.centre[0] + dx,
      d.centre[1] + dz
    )
    if (!next) return
    setBad(!next.ok)
    d.last = next.composition
    onMove?.(next.composition, false)
  }
  const drop = () => {
    const d = drag.current
    drag.current = null
    setBad(false)
    if (!d?.moved || !d.last) return
    const p = d.last.placed.find((q) => q.key === d.key)!
    const settled = movePiece(d.last, d.key, p.x + p.w / 2, p.z + p.d / 2, {
      settle: true,
    })
    onMove?.(settled?.composition ?? d.last, true)
  }

  React.useEffect(() => {
    hand.current = { slide, drop }
  })

  const piece = (item: Piece, i: number) => {
    const { placed: p } = item
    const on = selected === p.key
    const markup = `${p.mount === "surface" ? shadow(p, uid) : ""}${pieceSvg(item, uid)}`
    if (!active)
      return (
        <g
          key={p.key}
          suppressHydrationWarning
          className={animate ? "drop-in" : undefined}
          style={animate ? { animationDelay: `${120 + i * 55}ms` } : undefined}
          dangerouslySetInnerHTML={html(markup)}
        />
      )
    return (
      <g
        key={p.key}
        role="button"
        tabIndex={0}
        aria-label={pieceName(p.productId)}
        aria-pressed={on}
        data-on={on}
        data-piece={p.key}
        className={cn("piece", animate && "drop-in")}
        style={animate ? { animationDelay: `${120 + i * 55}ms` } : undefined}
        onPointerDown={(e) => press(e, p.key)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            onSelect?.(p.key)
          } else onKey?.(p.key, e)
        }}
      >
        <g suppressHydrationWarning dangerouslySetInnerHTML={html(markup)} />
        <g
          suppressHydrationWarning
          className="halo"
          fill="none"
          stroke={on && bad ? "#d1000d" : "#0058a3"}
          strokeWidth="1.6"
          strokeLinejoin="round"
          pointerEvents="none"
          dangerouslySetInnerHTML={html(halo(p))}
        />
      </g>
    )
  }

  return (
    <svg
      ref={own}
      viewBox={[x, y, w, h].map((v) => Math.round(v * 10) / 10).join(" ")}
      role={active ? "group" : "img"}
      aria-label={label ?? "Room drawn to scale"}
      className={cn("block h-auto w-full select-none", className)}
      onPointerDown={() => onSelect?.(null)}
    >
      <defs
        suppressHydrationWarning
        dangerouslySetInnerHTML={html(
          scene.shell.defs +
            light.defs +
            washFilter(lighting, uid) +
            [...scene.symbols.values()].join("")
        )}
      />
      <g {...(wash ? { filter: `url(#${uid}-wash)` } : {})}>
        <g
          suppressHydrationWarning
          dangerouslySetInnerHTML={html(scene.shell.back)}
        />
        {scene.rugs.map(piece)}
        <g
          suppressHydrationWarning
          dangerouslySetInnerHTML={html(scene.shell.front)}
        />
        <g
          suppressHydrationWarning
          pointerEvents="none"
          dangerouslySetInnerHTML={html(
            scene.items
              .filter((p) => p.placed.mount === "floor")
              .map((p) => shadow(p.placed, uid))
              .join("")
          )}
        />
        {scene.items.map((item, i) => piece(item, i + scene.rugs.length))}
      </g>
      {wash && (
        <g
          suppressHydrationWarning
          style={{ mixBlendMode: "screen" }}
          pointerEvents="none"
          dangerouslySetInnerHTML={html(light.body)}
        />
      )}
    </svg>
  )
}

export function bestQuarter(c: Composition): Quarter {
  const score = (q: Quarter) =>
    viewFrom(c, q).placed.reduce((s, p) => {
      const mass = Math.min(4, (Math.max(p.w, p.d) * p.h) / 9000)
      if (p.mount === "rug" || p.mount === "ceiling") return s
      const front = p.turn === 0 || p.turn === 1 ? 1 : -0.7
      const tall = p.h > 110 && front < 0 ? -1.4 : 0
      return s + mass * (front + tall)
    }, 0)
  let best: Quarter = 0
  let top = score(0) + 1.2
  for (const q of [1, 2, 3] as Quarter[]) {
    const v = score(q)
    if (v > top) {
      top = v
      best = q
    }
  }
  return best
}

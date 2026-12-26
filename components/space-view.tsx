"use client"

import * as React from "react"
import {
  FootprintsIcon,
  Loader2Icon,
  MousePointerClickIcon,
  XIcon,
} from "lucide-react"

import { Price } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { PRODUCTS } from "@/lib/catalog"
import type { Composition } from "@/lib/layout"
import { planFloor, type FloorPlan } from "@/lib/layout/floor"
import type { Quarter } from "@/lib/scene"
import type {
  Angle,
  Look,
  Picture,
  Space,
  SpaceMode,
  SpaceRoom,
} from "@/lib/three/space"
import type { Finish, Lighting, Palette } from "@/lib/types"
import { cn, scrollPast } from "@/lib/utils"

export interface SpaceInput {
  id: string
  name: string
  composition: Composition
  palette: Palette
  finish?: Finish
  quarter?: Quarter
}

export interface SpaceHandle {
  capture: (w?: number, h?: number) => Picture | null
  visit: (roomId?: string) => void
}

export interface Viewfinder {
  angle: Angle
  at: number
}

const VERB = {
  open: "Open",
  close: "Close",
  on: "Turn on",
  off: "Turn off",
} as const

function Stick({ onChange }: { onChange: (x: number, y: number) => void }) {
  const [at, setAt] = React.useState<[number, number] | null>(null)
  const thumb = React.useRef<number | null>(null)
  const read = (e: React.PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect()
    const r = b.width / 2
    let [x, y] = [(e.clientX - b.left - r) / r, (e.clientY - b.top - r) / r]
    const l = Math.hypot(x, y)
    if (l > 1) [x, y] = [x / l, y / l]
    setAt([x, y])
    onChange(x, y)
  }
  const end = (e: React.PointerEvent) => {
    if (e.pointerId !== thumb.current) return
    thumb.current = null
    setAt(null)
    onChange(0, 0)
  }
  return (
    <div
      role="application"
      aria-label="Walk"
      className="relative size-32 touch-none rounded-full border-[1.5px] border-white/80 bg-black/25 pointer-fine:hidden"
      onPointerDown={(e) => {
        if (thumb.current !== null) return
        thumb.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        read(e)
      }}
      onPointerMove={(e) => e.pointerId === thumb.current && read(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span
        className="absolute top-1/2 left-1/2 size-12 -translate-1/2 rounded-full border-[1.5px] border-[#111] bg-sun"
        style={{
          transform: `translate(calc(-50% + ${(at?.[0] ?? 0) * 38}px), calc(-50% + ${(at?.[1] ?? 0) * 38}px))`,
        }}
      />
    </div>
  )
}

function MiniMap({
  plan,
  rooms,
  here,
}: {
  plan: FloorPlan
  rooms: SpaceInput[]
  here: string | null
}) {
  const names = new Map(rooms.map((r) => [r.id, r.name]))
  const k = 150 / Math.max(plan.w, plan.d)
  return (
    <svg
      width={plan.w * k + 8}
      height={plan.d * k + 8}
      viewBox={`-4 -4 ${plan.w * k + 8} ${plan.d * k + 8}`}
      aria-hidden
      className="rounded-xl border-[1.5px] border-[#111] bg-white p-1"
    >
      {plan.hall && (
        <rect
          x={plan.hall.x0 * k}
          y={plan.hall.z0 * k}
          width={(plan.hall.x1 - plan.hall.x0) * k}
          height={(plan.hall.z1 - plan.hall.z0) * k}
          fill="#efefec"
        />
      )}
      {plan.spots.map((s) => (
        <g key={s.id}>
          <rect
            x={s.x * k}
            y={s.z * k}
            width={s.w * k}
            height={s.d * k}
            fill={here === s.id ? "#ffdb00" : "#fff"}
            stroke="#111"
            strokeWidth="1.4"
          />
          <text
            x={(s.x + s.w / 2) * k}
            y={(s.z + s.d / 2) * k + 3}
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="700"
            fill="#111"
          >
            {(names.get(s.id) ?? "").split(" ")[0]}
          </text>
        </g>
      ))}
    </svg>
  )
}

export function SpaceView({
  rooms,
  mode,
  lighting,
  focus,
  selected,
  onSelect,
  onMove,
  onMoveEnd,
  onExitWalk,
  onRoom,
  handle,
  className,
  controls = true,
  photo = null,
  inPage = false,
}: {
  rooms: SpaceInput[]
  mode: SpaceMode
  lighting: Lighting
  focus?: string
  selected?: { roomId: string; key: string } | null
  onSelect?: (roomId: string, key: string | null) => void
  onMove?: (roomId: string, key: string, x: number, z: number) => void
  onMoveEnd?: () => void
  onExitWalk?: () => void
  onRoom?: (roomId: string | null) => void
  handle?: React.Ref<SpaceHandle>
  className?: string
  controls?: boolean
  photo?: Viewfinder | null
  inPage?: boolean
}) {
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const [space, setSpace] = React.useState<Space | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [look, setLook] = React.useState<Look | null>(null)
  const [here, setHere] = React.useState<string | null>(null)
  const [locked, setLocked] = React.useState(false)
  const events = React.useRef({ onSelect, onMove, onMoveEnd, onRoom })
  React.useEffect(() => {
    events.current = { onSelect, onMove, onMoveEnd, onRoom }
  })

  const plan = React.useMemo(
    () => planFloor(rooms.map((r) => ({ id: r.id, spec: r.composition.spec }))),
    [rooms]
  )
  const list = React.useMemo<SpaceRoom[]>(() => {
    const at = new Map(plan.spots.map((s) => [s.id, s]))
    return rooms.map((r) => {
      const s = at.get(r.id)!
      return { ...r, x: s.x, z: s.z, turn: s.turn }
    })
  }, [rooms, plan])

  React.useEffect(() => {
    let live: Space | null = null
    let gone = false
    import("@/lib/three/space")
      .then(({ Space }) => {
        if (gone || !canvas.current) return
        live = new Space(canvas.current, {
          inPage,
          onSelect: (room, key) => events.current.onSelect?.(room, key),
          onMove: (room, key, x, z) => events.current.onMove?.(room, key, x, z),
          onMoveEnd: () => events.current.onMoveEnd?.(),
          onLook: setLook,
          onRoom: (id) => {
            setHere(id)
            events.current.onRoom?.(id)
          },
          onLock: setLocked,
        })
        setSpace(live)
      })
      .catch(() => setFailed(true))
    return () => {
      gone = true
      live?.dispose()
      setSpace(null)
    }
  }, [inPage])

  const framed = React.useRef("")
  const aim = React.useRef<Viewfinder | null>(null)
  React.useEffect(() => {
    aim.current = photo
  }, [photo])
  React.useEffect(() => {
    if (!space) return
    space.setRooms(list, plan.hall, focus)
    const key = list
      .map((r) => `${r.id}:${r.composition.spec.w}x${r.composition.spec.d}`)
      .join()
    if (framed.current !== key) {
      const first = !framed.current
      framed.current = key
      if (space.mode === "orbit") {
        if (aim.current) space.angle(aim.current.angle, first)
        else space.frameAll(first)
      }
    }
  }, [space, list, plan, focus])
  const shown = React.useRef(0)
  React.useEffect(() => {
    if (!space || !photo || mode !== "orbit" || shown.current === photo.at)
      return
    shown.current = photo.at
    space.angle(photo.angle)
  }, [space, photo, mode])
  React.useEffect(() => space?.setLighting(lighting), [space, lighting])
  const opened = React.useRef<Space | null>(null)
  React.useEffect(() => {
    if (!space || !list.length) return
    space.setMode(mode, focus, opened.current !== space)
    opened.current = space
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [space, mode])
  React.useEffect(() => {
    space?.select(selected?.roomId ?? null, selected?.key ?? null)
  }, [space, selected?.roomId, selected?.key])
  React.useImperativeHandle(
    handle,
    () => ({
      capture: (w, h) => space?.capture(w, h) ?? null,
      visit: (id) => space?.visit(id),
    }),
    [space]
  )
  React.useEffect(() => {
    if (mode !== "walk") return
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.pointerLockElement) onExitWalk?.()
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [mode, onExitWalk])

  const product = look ? PRODUCTS.get(look.productId) : null
  const walking = mode === "walk"
  const inside = here && rooms.find((r) => r.id === here)?.name

  return (
    <div
      className={cn(
        "@container-size relative h-full w-full overflow-hidden",
        className
      )}
      data-space={mode}
      onWheelCapture={inPage ? scrollPast : undefined}
    >
      <canvas
        ref={canvas}
        data-ready={Boolean(space)}
        aria-label={
          walking ? `Walking through: ${inside || "hallway"}` : "Room in 3D"
        }
        className="absolute inset-0 h-full w-full touch-none outline-none"
      />
      {photo && space && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden"
        >
          <div className="relative aspect-3/2 max-h-full w-full max-w-[150cqh] shadow-[0_0_0_100vmax_rgb(0_0_0/0.34)]">
            {[
              "top-3 left-3 border-t-2 border-l-2",
              "top-3 right-3 border-t-2 border-r-2",
              "bottom-3 left-3 border-b-2 border-l-2",
              "right-3 bottom-3 border-r-2 border-b-2",
            ].map((c) => (
              <span
                key={c}
                className={cn(
                  "absolute size-7 border-white mix-blend-difference",
                  c
                )}
              />
            ))}
          </div>
        </div>
      )}
      {!space && !failed && (
        <div className="absolute inset-0 grid place-items-center">
          <span className="flex items-center gap-2 text-sm font-bold">
            <Loader2Icon className="size-4 animate-spin" />
            Unpacking the room
          </span>
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 grid place-items-center p-8 text-center">
          <p className="max-w-sm font-bold">
            This browser can’t open the 3D view. The drawing still works.
          </p>
        </div>
      )}
      {walking && space && (
        <>
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-1/2 left-1/2 size-3 -translate-1/2 rounded-full border-2 border-white mix-blend-difference transition-transform",
              product && "scale-150"
            )}
          />
          {product && (
            <div className="rise-in pointer-events-none absolute top-3 left-3 w-max max-w-[62%] rounded-lg border-[1.5px] border-[#111] bg-white px-3.5 py-2 text-[#111] sm:top-[calc(50%+2.2rem)] sm:left-1/2 sm:max-w-[80vw] sm:-translate-x-1/2">
              <div className="flex items-end gap-5">
                <div>
                  <p className="caps leading-tight">{product.name}</p>
                  <p className="text-xs text-[#595955]">{product.type}</p>
                </div>
                {product.price > 0 && (
                  <Price value={product.price} className="text-xl" />
                )}
              </div>
              {look?.action && (
                <p className="mt-1.5 border-t border-[#dcdcd8] pt-1.5 text-xs font-bold">
                  <kbd className="mr-1.5 rounded border-[1.5px] border-[#111] px-1.5 pointer-coarse:hidden">
                    E
                  </kbd>
                  {VERB[look.action]}
                </p>
              )}
            </div>
          )}
          {controls && (
            <>
              <div className="absolute top-4 right-4 flex flex-col items-end gap-2">
                <Button size="sm" variant="ink" onClick={onExitWalk}>
                  <XIcon />
                  Leave
                </Button>
                {plan.hall && <MiniMap plan={plan} rooms={rooms} here={here} />}
              </div>
              <div className="absolute bottom-20 left-4 sm:bottom-24 sm:left-5">
                <Stick onChange={(x, y) => space.setStick(x, y)} />
              </div>
              {!locked && (
                <button
                  type="button"
                  onClick={() => space.lock()}
                  className="absolute bottom-24 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full border-[1.5px] border-[#111] bg-white px-4 py-2 text-xs font-bold whitespace-nowrap text-[#111] pointer-coarse:hidden"
                >
                  <FootprintsIcon className="size-4" />
                  WASD to walk
                  <span className="h-4 w-px bg-[#111]/30" />
                  <MousePointerClickIcon className="size-4" />
                  Drag to look
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

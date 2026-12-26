"use client"

import * as React from "react"
import { BoxIcon, FootprintsIcon, PencilRulerIcon } from "lucide-react"

import { Drawing } from "@/components/drawing"
import { SpaceView } from "@/components/space-view"
import { useMounted } from "@/hooks/use-mounted"
import { registerProducts } from "@/lib/catalog"
import { composeDesign } from "@/lib/home"
import { LIGHTING_OPTIONS, roomLabel } from "@/lib/options"
import { bestQuarter } from "@/lib/scene"
import type { Lighting, RoomDesign } from "@/lib/types"
import { cn } from "@/lib/utils"

type Mode = "drawing" | "orbit" | "walk"

const MODES = [
  ["drawing", "Drawing", PencilRulerIcon],
  ["orbit", "3D", BoxIcon],
  ["walk", "Walk", FootprintsIcon],
] as const

export function useFlat(rooms: RoomDesign[]) {
  return React.useMemo(() => {
    for (const r of rooms) registerProducts(r.design.products ?? [])
    return rooms.map((r) => {
      const { composition } = composeDesign(r)
      return {
        id: r.id,
        name: roomLabel(r.answers.room),
        composition,
        palette: r.design.palette,
        quarter: bestQuarter(composition),
        ...(r.finish ? { finish: r.finish } : {}),
      }
    })
  }, [rooms])
}

export function HeroRoom({ room }: { room: RoomDesign }) {
  const [flat] = useFlat(React.useMemo(() => [room], [room]))
  const mounted = useMounted()
  const { composition } = flat
  return (
    <Drawing
      composition={mounted ? composition : { ...composition, placed: [] }}
      palette={flat.palette}
      {...(room.finish ? { finish: room.finish } : {})}
      animate
      label="A living room with real IKEA furniture, drawn to scale"
    />
  )
}

export function FlatTour({ rooms }: { rooms: RoomDesign[] }) {
  const flat = useFlat(rooms)
  const [mode, setMode] = React.useState<Mode>("orbit")
  const [seen, setSeen] = React.useState(false)
  const [lighting, setLighting] = React.useState<Lighting>("daylight")
  const box = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && setSeen(true),
      { rootMargin: "300px" }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div
      ref={box}
      className="frame squared relative h-[min(46rem,82svh)] overflow-hidden bg-bench"
    >
      {mode === "drawing" ? (
        <div className="no-bar grid h-full auto-cols-[minmax(17rem,1fr)] grid-flow-col items-center gap-2 overflow-x-auto p-6 pb-24">
          {flat.map((r) => (
            <figure key={r.id}>
              <Drawing {...r} lighting={lighting} />
              <figcaption className="mt-2 text-center text-sm font-bold">
                {r.name}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        seen && (
          <SpaceView
            inPage
            rooms={flat}
            mode={mode}
            lighting={lighting}
            focus={flat[0].id}
            onExitWalk={() => setMode("orbit")}
          />
        )
      )}
      <div
        className={cn(
          "absolute inset-x-3 bottom-4 flex flex-wrap items-center justify-center gap-2",
          mode === "walk" && "bottom-3"
        )}
      >
        <div
          role="group"
          aria-label="View"
          className="flex rounded-full border-[1.5px] border-foreground bg-background p-1"
        >
          {MODES.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
              className="flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition-colors hover:bg-muted aria-pressed:bg-foreground aria-pressed:text-background"
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>
        <div
          role="group"
          aria-label="Light"
          className="hidden rounded-full border-[1.5px] border-foreground bg-background p-1 sm:flex"
        >
          {LIGHTING_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={lighting === o.value}
              onClick={() => setLighting(o.value)}
              className="h-10 rounded-full px-3.5 text-sm font-bold transition-colors hover:bg-muted aria-pressed:bg-sun aria-pressed:text-[#111]"
            >
              {o.label
                .replace("Bright ", "")
                .replace("Cozy ", "")
                .replace("Moody ", "")}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

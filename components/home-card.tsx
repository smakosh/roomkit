"use client"

import * as React from "react"
import Link from "next/link"

import { Price } from "@/components/brand"
import { Drawing } from "@/components/drawing"
import { registerProducts } from "@/lib/catalog"
import { countryOf } from "@/lib/countries"
import { composeDesign, homeTotal } from "@/lib/home"
import type { Home } from "@/lib/types"

const subscribe = () => () => {}

export function HomeCard({ home, href }: { home: Home; href: string }) {
  const box = React.useRef<HTMLDivElement>(null)
  const [seen, setSeen] = React.useState(false)
  const ready = React.useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
  const [first] = home.data.rooms
  const count = home.data.rooms.length
  const view = React.useMemo(() => {
    for (const r of home.data.rooms) registerProducts(r.design.products ?? [])
    return {
      composition: first ? composeDesign(first).composition : null,
      total: Math.round(homeTotal(home.data)),
    }
  }, [home, first])
  React.useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && setSeen(true),
      { rootMargin: "400px" }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-2xl border-[1.5px] border-border bg-card transition-colors hover:border-foreground"
    >
      <div
        ref={box}
        className="squared grid aspect-[4/3] place-items-center bg-bench p-5"
      >
        {!first ? (
          <span className="text-sm font-bold text-muted-foreground">
            No rooms yet
          </span>
        ) : (
          ready &&
          seen &&
          view.composition && (
            <Drawing
              composition={view.composition}
              palette={first.design.palette}
              lighting={first.design.lighting}
              {...(first.finish ? { finish: first.finish } : {})}
              label={home.title}
              className="rise-in max-h-full transition-transform duration-500 group-hover:scale-[1.03]"
            />
          )
        )}
      </div>
      <div className="flex items-end justify-between gap-4 border-t-[1.5px] border-inherit p-4">
        <div className="min-w-0">
          <h3 className="truncate text-xl">{home.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {count} {count === 1 ? "room" : "rooms"},{" "}
            {countryOf(home.country).label}
          </p>
        </div>
        {count > 0 && <Price value={view.total} className="text-2xl" />}
      </div>
    </Link>
  )
}

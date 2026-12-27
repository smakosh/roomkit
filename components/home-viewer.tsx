"use client"

import * as React from "react"
import Link from "next/link"
import {
  BoxIcon,
  FootprintsIcon,
  HammerIcon,
  Link2Icon,
  PencilRulerIcon,
  ShoppingBasketIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Price, Sprite } from "@/components/brand"
import { Drawing } from "@/components/drawing"
import { useFlat } from "@/components/landing/flat"
import { ManualView, minutesText } from "@/components/manual-view"
import { SpaceView, type SpaceHandle } from "@/components/space-view"
import { ShoppingList } from "@/components/studio/shopping-list"
import type { RoomState } from "@/components/studio/state"
import { Button } from "@/components/ui/button"
import { useLocalized } from "@/hooks/use-localized"
import { PRODUCTS, registerProducts, sizeText } from "@/lib/catalog"
import { countryOf } from "@/lib/countries"
import { composeDesign, linesOf, roomName, sumOf } from "@/lib/home"
import type { Home, Product, RoomDesign } from "@/lib/types"
import { copied } from "@/lib/utils"

type Mode = "drawing" | "orbit" | "walk"
const MODES = [
  ["orbit", "3D", BoxIcon],
  ["walk", "Walk", FootprintsIcon],
  ["drawing", "Drawing", PencilRulerIcon],
] as const

export function HomeViewer({ home, owner }: { home: Home; owner: boolean }) {
  const [floorId, setFloorId] = React.useState(
    home.data.rooms[0]?.floorId ?? home.data.floors[0]?.id
  )
  const [mode, setMode] = React.useState<Mode>("orbit")
  const [focus, setFocus] = React.useState<string | null>(null)
  const [lit, setLit] = React.useState<string | null>(null)
  const space = React.useRef<SpaceHandle>(null)
  const sheet = React.useRef<HTMLDivElement>(null)
  const [building, setBuilding] = React.useState<Product | null>(null)
  const [list, setList] = React.useState(false)
  const [country, setCountry] = React.useState(home.country)
  const rooms = React.useMemo(
    () => home.data.rooms.filter((r) => r.floorId === floorId),
    [home, floorId]
  )
  const flat = useFlat(rooms)
  const states = React.useMemo(
    () =>
      home.data.rooms.map((r) => {
        registerProducts(r.design.products ?? [])
        const { layout, ...rest } = r
        return { ...rest, ...composeDesign(r), quarter: 0, photos: [] }
      }) as RoomState[],
    [home]
  )
  const { get: local } = useLocalized(
    country,
    React.useMemo(
      () => [
        ...new Set(
          home.data.rooms.flatMap((r) => r.design.items.map((i) => i.productId))
        ),
      ],
      [home]
    )
  )
  const nameOf = (r: RoomDesign) => roomName(r, home.data.rooms)
  const open = rooms.find((r) => r.id === focus) ?? rooms[0]
  const lines = open
    ? linesOf(open.design, composeDesign(open).composition)
    : []
  const total = sumOf(
    states.flatMap((r) => linesOf(r.design, r.composition)),
    local
  )
  const lighting =
    (rooms.find((r) => r.id === lit) ?? rooms[0])?.design.lighting ?? "daylight"
  const visit = (id: string) => {
    setFocus(id)
    setLit(id)
    space.current?.visit(id)
    sheet.current?.children[rooms.findIndex((r) => r.id === id)].scrollIntoView(
      { behavior: "smooth", block: "nearest", inline: "center" }
    )
  }
  return (
    <div className="shell flex flex-col gap-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-[clamp(2.2rem,5.4vw,4.4rem)] tracking-[-0.05em]">
            {home.title}
          </h1>
          <p className="mt-3 text-muted-foreground">
            {home.data.rooms.length}{" "}
            {home.data.rooms.length === 1 ? "room" : "rooms"} of IKEA furniture,{" "}
            {countryOf(country).label}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Price
            value={Math.round(total.value)}
            currency={total.currency}
            className="mr-3 text-4xl"
          />
          <Button variant="outline" onClick={() => setList(true)}>
            <ShoppingBasketIcon />
            Shopping list
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Copy the link"
            onClick={async () => {
              if (await copied(window.location.href))
                toast.success("Link copied")
              else
                toast.error(
                  "This browser didn’t copy it. Take it from the address bar."
                )
            }}
          >
            <Link2Icon />
          </Button>
          {owner && (
            <Button asChild>
              <Link href={`/studio?home=${home.id}`}>Edit</Link>
            </Button>
          )}
        </div>
      </div>

      {home.data.floors.length > 1 && (
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Floors"
        >
          {home.data.floors.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={f.id === floorId}
              onClick={() => {
                setFloorId(f.id)
                setFocus(null)
                setLit(null)
              }}
              className="rounded-full border-[1.5px] border-foreground px-4 py-2 text-sm font-bold aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {f.name}
            </button>
          ))}
        </div>
      )}

      <div className="frame squared relative h-[min(48rem,80svh)] overflow-hidden bg-bench">
        {!flat.length ? (
          <p className="grid h-full place-items-center font-bold">
            Nothing on this floor yet
          </p>
        ) : mode === "drawing" ? (
          <div
            ref={sheet}
            className="no-bar grid h-full auto-cols-[minmax(19rem,1fr)] grid-flow-col items-center gap-2 overflow-x-auto p-6 pb-24"
          >
            {flat.map((r) => (
              <Drawing key={r.id} {...r} lighting={lighting} label={r.name} />
            ))}
          </div>
        ) : (
          <SpaceView
            inPage
            rooms={flat}
            mode={mode}
            lighting={lighting}
            {...(open ? { focus: open.id } : {})}
            onExitWalk={() => setMode("orbit")}
            onRoom={(id) => id && setFocus(id)}
            handle={space}
          />
        )}
        <div
          role="group"
          aria-label="View"
          className="absolute bottom-4 left-1/2 flex -translate-x-1/2 rounded-full border-[1.5px] border-foreground bg-background p-1"
        >
          {MODES.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => {
                if (id === "orbit" && mode === id) space.current?.visit()
                setMode(id)
              }}
              className="flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition-colors hover:bg-muted aria-pressed:bg-foreground aria-pressed:text-background"
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {open && (
        <section>
          <div className="mb-5 flex flex-wrap items-center gap-1.5">
            {rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={r.id === open.id}
                onClick={() => visit(r.id)}
                className="rounded-full border-[1.5px] border-border px-4 py-2 text-sm font-bold transition-colors hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-sun aria-pressed:text-[#111]"
              >
                {nameOf(r)}
              </button>
            ))}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {lines.map((l) => {
              const p = PRODUCTS.get(l.productId)!
              return (
                <li
                  key={p.id}
                  className="flex flex-col rounded-2xl border-[1.5px] border-border p-4"
                >
                  <Sprite
                    id={p.id}
                    alt={`${p.name} ${p.type}`}
                    className="h-32 w-full"
                  />
                  <div className="mt-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="caps truncate text-base">{p.name}</h3>
                      <p className="line-clamp-1 text-sm text-muted-foreground">
                        {p.type}
                      </p>
                      <p className="num text-xs text-muted-foreground">
                        {sizeText(p.dims)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Price
                        value={local(p.id)?.price ?? p.price}
                        currency={
                          local(p.id)?.price
                            ? (local(p.id)?.currency ?? "USD")
                            : "USD"
                        }
                        className="text-2xl"
                      />
                      {l.count > 1 && (
                        <span className="num text-sm font-extrabold">
                          {l.count}×
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                    {p.manual && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setBuilding(p)}
                      >
                        <HammerIcon />
                        Build, {minutesText(p.manual.minutes)}
                      </Button>
                    )}
                    {p.url && (
                      <Button asChild size="sm" variant="ghost">
                        <a
                          href={local(p.id)?.url ?? p.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          At IKEA
                        </a>
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <ShoppingList
        rooms={states}
        nameOf={(r) => nameOf(r as unknown as RoomDesign)}
        local={local}
        country={country}
        onCountry={setCountry}
        open={list}
        onOpenChange={setList}
      />
      {building && (
        <ManualView
          key={building.id}
          product={building}
          onClose={() => setBuilding(null)}
        />
      )}
    </div>
  )
}

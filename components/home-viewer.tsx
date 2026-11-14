"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowUpRightIcon,
  HammerIcon,
  LayersIcon,
  PencilIcon,
} from "lucide-react"

import { RoomAssembly } from "@/components/assembly/room-assembly"
import { ProductCard } from "@/components/product-card"
import { RoomScene } from "@/components/room-scene"
import { useSpriteReady } from "@/components/sprite-sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useLocalized } from "@/hooks/use-localized"
import { PRODUCTS, registerProducts } from "@/lib/catalog"
import { countryOf, formatMoney } from "@/lib/countries"
import {
  composeDesign,
  homeTotal,
  roomName,
  roomTotal,
  roomsOnFloor,
} from "@/lib/home"
import { PALETTES } from "@/lib/options"
import { loadProductSprites } from "@/lib/product-sprites"
import type { Home, RoomDesign } from "@/lib/types"

export function HomeViewer({ home, owner }: { home: Home; owner: boolean }) {
  const spriteReady = useSpriteReady()
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => {
    const products = home.data.rooms.flatMap((r) => r.design.products ?? [])
    registerProducts(products)
    loadProductSprites(products).finally(() => setReady(true))
  }, [home])
  const market = countryOf(home.country)
  const rooms = home.data.rooms
  return (
    <div className="flex flex-col gap-12">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="rise-in flex flex-col gap-3">
          <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
            {home.data.floors.length}{" "}
            {home.data.floors.length === 1 ? "floor" : "floors"} ·{" "}
            {rooms.length} {rooms.length === 1 ? "room" : "rooms"} · IKEA{" "}
            {market.flag} {market.label}
          </p>
          <h1 className="font-heading text-5xl leading-[0.95] text-balance sm:text-7xl">
            {home.title}
          </h1>
          <p className="max-w-2xl text-pretty text-muted-foreground">
            A whole home composed from{" "}
            {rooms.reduce((s, r) => s + r.design.items.length, 0)} real IKEA
            pieces, drawn to scale. Every card links to the product page.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 lg:justify-end">
          <Badge variant="outline">
            {formatMoney(homeTotal(home.data), "USD")} total
          </Badge>
          {owner && (
            <Button asChild size="sm">
              <Link href={`/studio?home=${home.id}`}>
                <PencilIcon data-icon="inline-start" />
                Open in studio
              </Link>
            </Button>
          )}
          {!owner && (
            <Button asChild size="sm" variant="outline">
              <Link href="/signup">
                Make your own
                <ArrowUpRightIcon data-icon="inline-end" />
              </Link>
            </Button>
          )}
        </div>
      </div>
      {home.data.floors.map((floor) => {
        const list = roomsOnFloor(home.data, floor.id)
        if (!list.length) return null
        return (
          <section key={floor.id} className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <LayersIcon className="size-4 text-muted-foreground" />
              <h2 className="font-heading text-3xl">{floor.name}</h2>
            </div>
            {list.map((room) => (
              <RoomView
                key={room.id}
                room={room}
                name={roomName(room, rooms)}
                country={home.country}
                ready={spriteReady && ready}
              />
            ))}
          </section>
        )
      })}
    </div>
  )
}

function RoomView({
  room,
  name,
  country,
  ready,
}: {
  room: RoomDesign
  name: string
  country: string
  ready: boolean
}) {
  const [hovered, setHovered] = React.useState<string | null>(null)
  const [assemble, setAssemble] = React.useState<string | null>(null)
  const composition = React.useMemo(() => {
    registerProducts(room.design.products ?? [])
    return composeDesign(room).composition
  }, [room])
  const picks = room.design.items.filter((i) => PRODUCTS.has(i.productId))
  const { get: local, retry: retryLocal } = useLocalized(
    country,
    picks.map((p) => p.productId)
  )
  const numbering = new Map(picks.map((p, i) => [p.productId, i + 1]))
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2 px-5 pt-5">
            <h3 className="font-heading text-2xl leading-none">{name}</h3>
            <span className="text-sm text-muted-foreground">
              · {room.design.title}
            </span>
            <span className="ml-auto font-mono text-xs text-muted-foreground">
              {room.answers.style} · {PALETTES[room.answers.palette]?.label} ·{" "}
              {formatMoney(roomTotal(room), "USD")}
            </span>
            <Button size="xs" variant="outline" onClick={() => setAssemble("")}>
              <HammerIcon data-icon="inline-start" />
              Assembly guide
            </Button>
          </div>
          {ready ? (
            <RoomScene
              composition={composition}
              palette={room.design.palette}
              lighting={room.design.lighting}
              finish={room.finish}
              numbering={numbering}
              activeId={hovered}
              onHover={setHovered}
              animate={false}
              className="aspect-[5/4] w-full"
            />
          ) : (
            <Skeleton className="m-5 aspect-[5/4]" />
          )}
        </div>
        <div className="flex flex-col gap-3 border-t p-5 lg:border-t-0 lg:border-l">
          <p className="text-sm text-muted-foreground">{room.design.summary}</p>
          <div className="flex flex-col gap-3">
            {picks.map((pick, i) => (
              <ProductCard
                key={pick.productId}
                product={PRODUCTS.get(pick.productId)!}
                pick={pick}
                index={i + 1}
                active={hovered === pick.productId}
                palette={room.design.palette}
                onHover={setHovered}
                country={country}
                local={local(pick.productId)}
                onRetry={retryLocal}
                onAssemble={() => setAssemble(pick.productId)}
              />
            ))}
          </div>
        </div>
      </div>
      {assemble !== null && (
        <RoomAssembly
          open
          onOpenChange={(open) => !open && setAssemble(null)}
          products={picks.map((p) => PRODUCTS.get(p.productId)!)}
          roomName={name}
          palette={room.design.palette}
          initialProductId={assemble}
        />
      )}
    </Card>
  )
}

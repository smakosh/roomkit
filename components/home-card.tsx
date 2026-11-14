"use client"

import * as React from "react"
import Link from "next/link"
import { GlobeIcon, LockIcon } from "lucide-react"

import { RoomScene } from "@/components/room-scene"
import { useSpriteReady } from "@/components/sprite-sheet"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { registerProducts } from "@/lib/catalog"
import { countryOf, formatMoney } from "@/lib/countries"
import { composeDesign, homeTotal } from "@/lib/home"
import { loadProductSprites } from "@/lib/product-sprites"
import type { Home } from "@/lib/types"

export function HomeCard({
  home,
  href,
  index = 0,
  owner = false,
}: {
  home: Home
  href: string
  index?: number
  owner?: boolean
}) {
  const spriteReady = useSpriteReady()
  const first = home.data.rooms[0]
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => {
    if (!first) return
    registerProducts(first.design.products ?? [])
    loadProductSprites(first.design.products ?? []).finally(() =>
      setReady(true)
    )
  }, [first])
  const scene = React.useMemo(() => {
    if (!first) return null
    registerProducts(first.design.products ?? [])
    return composeDesign(first).composition
  }, [first])
  const market = countryOf(home.country)
  return (
    <Link
      href={href}
      className="rise-in block"
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <Card className="gap-0 overflow-hidden p-0 transition-shadow hover:shadow-lg">
        {scene && first ? (
          spriteReady && ready ? (
            <RoomScene
              composition={scene}
              palette={first.design.palette}
              lighting={first.design.lighting}
              finish={first.finish}
              showMarkers={false}
              animate={false}
              className="aspect-[5/4] w-full"
            />
          ) : (
            <Skeleton className="aspect-[5/4] w-full" />
          )
        ) : (
          <div className="flex aspect-[5/4] items-center justify-center text-sm text-muted-foreground">
            Empty home
          </div>
        )}
        <div className="flex items-center gap-3 border-t px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-heading text-xl leading-none">
              {home.title}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {home.data.floors.length}{" "}
              {home.data.floors.length === 1 ? "floor" : "floors"} ·{" "}
              {home.data.rooms.length}{" "}
              {home.data.rooms.length === 1 ? "room" : "rooms"} · {market.flag}{" "}
              {formatMoney(homeTotal(home.data), "USD")}
            </p>
          </div>
          {owner && (
            <Badge
              variant="outline"
              className="ml-auto gap-1 text-muted-foreground"
            >
              {home.public ? <GlobeIcon /> : <LockIcon />}
              {home.public ? "Public" : "Private"}
            </Badge>
          )}
        </div>
      </Card>
    </Link>
  )
}

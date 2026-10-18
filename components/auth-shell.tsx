import Link from "next/link"
import { BoxesIcon } from "lucide-react"

import { RoomScene } from "@/components/room-scene"
import { SpriteSheet } from "@/components/sprite-sheet"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { composeRoom } from "@/lib/layout"
import { PALETTES } from "@/lib/options"

const PREVIEW = [
  "loungeSofa",
  "tableCoffee",
  "rugRectangle",
  "lampRoundFloor",
  "bookcaseOpen",
  "pottedPlant",
]

export function AuthShell({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  const composition = composeRoom(
    "living",
    PREVIEW.map((productId) => ({ productId, reason: "" }))
  )
  return (
    <main className="paper grid min-h-svh lg:grid-cols-2">
      <section className="flex items-center justify-center p-6 sm:p-12">
        <Card className="rise-in w-full max-w-sm">
          <CardHeader>
            <Link href="/" className="mb-2 flex items-center gap-2">
              <BoxesIcon className="size-5" />
              <span className="font-heading text-2xl leading-none">
                Roomkit
              </span>
            </Link>
            <CardTitle className="font-heading text-3xl font-normal">
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>
      </section>
      <aside className="hidden items-center justify-center bg-accent/40 p-12 lg:flex">
        <SpriteSheet>
          <div className="w-full max-w-xl">
            <RoomScene
              composition={composition}
              palette={PALETTES.sage.colors}
              lighting="golden"
              showMarkers={false}
              className="w-full"
            />
            <p className="mt-6 text-center font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
              3,000 IKEA pieces · 14 room types · whole homes, floor by floor
            </p>
          </div>
        </SpriteSheet>
      </aside>
    </main>
  )
}

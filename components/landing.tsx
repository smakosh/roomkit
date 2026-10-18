import Link from "next/link"
import {
  ArrowRightIcon,
  GlobeIcon,
  LayersIcon,
  Link2Icon,
  MoveIcon,
  RotateCwIcon,
  SparklesIcon,
} from "lucide-react"

import { HomeCard } from "@/components/home-card"
import { RoomScene } from "@/components/room-scene"
import { SiteHeader, type HeaderUser } from "@/components/site-header"
import { SpriteSheet } from "@/components/sprite-sheet"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { COUNTRIES } from "@/lib/countries"
import stats from "@/lib/ikea-stats.json"
import { composeRoom } from "@/lib/layout"
import { PALETTES, ROOM_OPTIONS } from "@/lib/options"
import type { Home } from "@/lib/types"

const HERO_ROOMS = [
  {
    room: "living" as const,
    palette: "sage",
    lighting: "golden" as const,
    picks: [
      "loungeSofa",
      "tableCoffee",
      "rugRectangle",
      "lampRoundFloor",
      "bookcaseOpen",
      "pottedPlant",
    ],
  },
  {
    room: "bedroom" as const,
    palette: "terra",
    lighting: "evening" as const,
    picks: [
      "bedDouble",
      "cabinetBedDrawer",
      "lampRoundTable",
      "bookcaseClosedDoors",
      "rugRounded",
      "pottedPlant",
    ],
  },
  {
    room: "garden" as const,
    palette: "coast",
    lighting: "daylight" as const,
    picks: [
      "loungeSofa",
      "tableCoffee",
      "loungeChairRelax",
      "tableRound",
      "chairCushion",
      "pottedPlant",
    ],
  },
]

const STEPS = [
  {
    title: "Answer five questions per room",
    body: "Room, style, palette, mood, what you'll do in it. Thirty seconds, no sign-up wall before you see something.",
  },
  {
    title: "Get real pieces, drawn to scale",
    body: `Roomkit picks from ${stats.products.toLocaleString("en-US")} IKEA products and draws each one as an isometric sprite at its true size and colour.`,
  },
  {
    title: "Build the whole place",
    body: "Add the kitchen, the kids' room, the balcony and the garden. Stack floors. Drag and rotate anything. Share one link.",
  },
]

const FEATURES = [
  {
    icon: LayersIcon,
    title: "Floors, balconies, gardens",
    body: "14 room types across as many floors as the house has.",
  },
  {
    icon: RotateCwIcon,
    title: "Drag and rotate",
    body: "Every piece turns four ways and slides along its wall. Things on top come along.",
  },
  {
    icon: GlobeIcon,
    title: `${COUNTRIES.length} IKEA countries`,
    body: "Pick your country and get local prices, currency and product pages.",
  },
  {
    icon: SparklesIcon,
    title: "Four picking engines",
    body: "Instant catalog scoring, embeddings, flagship LLMs with buying guides, or decision models.",
  },
  {
    icon: Link2Icon,
    title: "Save and share",
    body: "Each home gets a public link with a preview image of your rooms when you post it.",
  },
  {
    icon: MoveIcon,
    title: "Photo render",
    body: "Turn the sprite layout into a photoreal image with the image model of your choice.",
  },
]

export function Landing({
  user,
  homes,
}: {
  user: HeaderUser | null
  homes: Home[]
}) {
  const cta = user ? "/studio" : "/signup"
  return (
    <div className="paper min-h-svh">
      <SiteHeader user={user} />
      <SpriteSheet>
        <main className="mx-auto flex max-w-[92rem] flex-col gap-24 px-4 pt-12 pb-20 sm:px-8 sm:pt-20">
          <section className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="rise-in flex flex-col gap-6">
              <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                {stats.products.toLocaleString("en-US")} IKEA pieces ·{" "}
                {ROOM_OPTIONS.length} room types · {COUNTRIES.length} countries
              </p>
              <h1 className="font-heading text-6xl leading-[0.92] text-balance sm:text-8xl">
                Furnish the whole home before you buy a single chair.
              </h1>
              <p className="max-w-xl text-lg text-pretty text-muted-foreground">
                Answer five questions per room. Roomkit picks real IKEA pieces,
                draws them to scale in a little isometric room, and lets you
                drag, rotate and stack floors until the place feels right. Then
                share one link.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link href={cta}>
                    Design my first room
                    <ArrowRightIcon data-icon="inline-end" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/explore">See shared homes</Link>
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Free account. Local prices for your country. Nothing to install.
              </p>
            </div>
            <div className="relative grid gap-4 sm:grid-cols-2">
              {HERO_ROOMS.map((h, i) => (
                <Card
                  key={h.room}
                  className={`rise-in overflow-hidden p-0 ${i === 2 ? "sm:col-span-2 sm:mx-16" : ""}`}
                  style={{ animationDelay: `${150 + i * 120}ms` }}
                >
                  <RoomScene
                    composition={composeRoom(
                      h.room,
                      h.picks.map((productId) => ({ productId, reason: "" }))
                    )}
                    palette={PALETTES[h.palette].colors}
                    lighting={h.lighting}
                    showMarkers={false}
                    className="w-full"
                  />
                </Card>
              ))}
            </div>
          </section>

          <section className="grid gap-8 lg:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="flex flex-col gap-3">
                <span className="font-mono text-xs text-muted-foreground">
                  0{i + 1}
                </span>
                <h2 className="font-heading text-3xl leading-none">
                  {s.title}
                </h2>
                <p className="text-pretty text-muted-foreground">{s.body}</p>
              </div>
            ))}
          </section>

          <section className="flex flex-col gap-8">
            <div className="flex flex-col gap-2">
              <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                What you get
              </p>
              <h2 className="font-heading text-4xl leading-none sm:text-5xl">
                Built for the &ldquo;will it fit?&rdquo; moment
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <Card key={f.title} className="gap-2 p-5">
                  <f.icon className="size-5" />
                  <h3 className="font-heading text-2xl leading-none">
                    {f.title}
                  </h3>
                  <p className="text-sm text-pretty text-muted-foreground">
                    {f.body}
                  </p>
                </Card>
              ))}
            </div>
          </section>

          {homes.length > 0 && (
            <section className="flex flex-col gap-8">
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex flex-col gap-2">
                  <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                    Fresh from the studio
                  </p>
                  <h2 className="font-heading text-4xl leading-none sm:text-5xl">
                    Homes people shared
                  </h2>
                </div>
                <Button asChild variant="ghost" className="ml-auto">
                  <Link href="/explore">
                    All shared homes
                    <ArrowRightIcon data-icon="inline-end" />
                  </Link>
                </Button>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {homes.map((h, i) => (
                  <HomeCard
                    key={h.id}
                    home={h}
                    href={`/h/${h.slug}`}
                    index={i}
                  />
                ))}
              </div>
            </section>
          )}

          <section className="flex flex-col items-start gap-5 rounded-3xl bg-foreground px-8 py-12 text-background sm:px-12">
            <h2 className="font-heading text-4xl leading-none text-balance sm:text-6xl">
              Your next apartment, one room at a time.
            </h2>
            <p className="max-w-xl text-pretty text-background/70">
              Start with the room you spend the most time in. Add the rest when
              you&apos;re ready. Every piece links straight to IKEA in your
              country.
            </p>
            <Button asChild size="lg" variant="secondary">
              <Link href={cta}>
                Open the studio
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
            </Button>
          </section>
        </main>
      </SpriteSheet>
      <footer className="mx-auto flex max-w-[92rem] flex-wrap gap-x-6 gap-y-2 px-4 pb-10 font-mono text-[10px] tracking-wider text-muted-foreground uppercase sm:px-8">
        <span>Roomkit</span>
        <Link href="/changelog" className="hover:text-foreground">
          Changelog
        </Link>
        <Link href="/blog" className="hover:text-foreground">
          Blog
        </Link>
        <Link href="/explore" className="hover:text-foreground">
          Explore
        </Link>
        <span className="ml-auto">
          Sprites from Kenney (CC0) · catalog data from IKEA · not affiliated
          with IKEA
        </span>
      </footer>
    </div>
  )
}

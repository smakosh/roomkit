import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import { Price, Sprite } from "@/components/brand"
import { HomeCard } from "@/components/home-card"
import { FlatTour, HeroRoom } from "@/components/landing/flat"
import { InlineManual } from "@/components/landing/inline-manual"
import { PhotoSlider } from "@/components/landing/photo-slider"
import { Page, type HeaderUser } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { COUNTRIES } from "@/lib/countries"
import stats from "@/lib/ikea-stats.json"
import { SOURCE } from "@/lib/source"
import type { Home, Product, RoomDesign } from "@/lib/types"

const n = (v: number) => v.toLocaleString("en-US")

const STEPS = [
  {
    title: "Answer five questions",
    text: "Which room, what it should feel like, colours and light, what you do in it, how big it is.",
  },
  {
    title: "Get six real pieces",
    text: "Picked from the IKEA catalog to fit your walls, your budget and each other. Finishing touches included.",
  },
  {
    title: "Move things around",
    text: "Drag, turn, swap. Pieces snap to walls, lamps find a table, and nothing blocks the door.",
  },
]

export function Landing({
  user,
  homes,
  flat,
  shelf,
  manual,
}: {
  user: HeaderUser | null
  homes: Home[]
  flat: RoomDesign[]
  shelf: Product[]
  manual: Product
}) {
  return (
    <Page user={user} className="overflow-x-clip">
      <section className="shell grid items-center gap-x-10 gap-y-6 pt-12 pb-10 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:py-8">
        <div className="relative z-10">
          <h1 className="text-[clamp(3rem,7.4vw,6.6rem)] leading-[0.9] tracking-[-0.055em]">
            Your home, flat&#8209;packed
          </h1>
          <p className="mt-6 max-w-md text-lg leading-snug sm:text-xl">
            Real IKEA furniture, placed to the centimetre. Walk through the room
            in 3D before you carry a single box upstairs.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="xl">
              <Link href={user ? "/studio" : "/signup"}>
                Build my room
                <ArrowRightIcon />
              </Link>
            </Button>
            <Button asChild size="xl" variant="outline">
              <a href="#walk">Walk around first</a>
            </Button>
          </div>
          <p className="mt-5 max-w-md text-sm text-muted-foreground">
            Free and{" "}
            <a
              href={SOURCE}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-foreground underline underline-offset-4"
            >
              open source
            </a>
            . You bring your own LLM Gateway key.
          </p>
        </div>
        <HeroRoom room={flat[0]} />
      </section>

      <section
        aria-label="In the box"
        className="border-y-[1.5px] border-foreground"
      >
        <dl className="shell grid grid-cols-2 gap-y-6 py-8 md:grid-cols-4">
          {[
            [n(stats.products), "IKEA products, redrawn to size"],
            [n(stats.manuals), "manuals you can play in 3D"],
            ["14", "kinds of room, from hallway to garden"],
            [String(COUNTRIES.length), "countries with their own prices"],
          ].map(([v, label]) => (
            <div key={label} className="pr-6">
              <dd className="num text-[clamp(2rem,4.4vw,3.8rem)] leading-none font-extrabold tracking-[-0.05em]">
                {v}
              </dd>
              <dt className="mt-2 max-w-44 text-sm leading-snug text-muted-foreground">
                {label}
              </dt>
            </div>
          ))}
        </dl>
      </section>

      <section className="shell py-(--section)">
        <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex flex-col">
              <span className="step-no text-[clamp(5rem,10vw,9rem)]">
                {i + 1}
              </span>
              <h2 className="mt-6 text-2xl sm:text-3xl">{s.title}</h2>
              <p className="mt-3 max-w-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-label="From the catalog"
        className="border-y-[1.5px] border-foreground bg-bench"
      >
        <ul className="no-bar flex snap-x gap-3 overflow-x-auto px-(--shell) py-8">
          {shelf.map((p) => (
            <li
              key={p.id}
              className="flex w-56 shrink-0 snap-start flex-col rounded-2xl border-[1.5px] border-foreground bg-background p-4"
            >
              <Sprite
                id={p.id}
                alt={`${p.name} ${p.type}`}
                className="h-40 w-full"
              />
              <span className="caps mt-4 leading-tight">{p.name}</span>
              <span className="line-clamp-1 text-sm text-muted-foreground">
                {p.type}
              </span>
              <Price value={p.price} className="mt-3 text-3xl" />
            </li>
          ))}
        </ul>
      </section>

      <section id="walk" className="shell scroll-mt-20 py-(--section)">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 className="max-w-2xl text-[clamp(2.3rem,5.4vw,4.6rem)] tracking-[-0.05em]">
            Look from above, or step inside
          </h2>
          <p className="max-w-sm text-muted-foreground">
            This flat has five rooms and one hallway. Open the drawers, switch
            the lamps on, walk from the bed to the kitchen.
          </p>
        </div>
        <FlatTour rooms={flat} />
      </section>

      <section className="border-y-[1.5px] border-foreground bg-sun text-[#111]">
        <div className="shell grid items-end gap-6 py-14 md:grid-cols-[1.4fr_1fr]">
          <h2 className="text-[clamp(2.3rem,5.4vw,4.6rem)] tracking-[-0.05em]">
            Every step of the paper manual, in 3D
          </h2>
          <p className="max-w-md text-lg leading-snug">
            Each build follows the IKEA booklet page by page: the same order,
            the same screws, the same way it lies on the floor.
          </p>
        </div>
        <div className="shell pb-14">
          <div className="frame h-[min(44rem,88svh)] overflow-hidden bg-background text-foreground max-lg:h-[42rem]">
            <InlineManual product={manual} />
          </div>
        </div>
      </section>

      <section className="shell grid items-center gap-8 py-(--section) lg:grid-cols-[1fr_1.5fr]">
        <div>
          <h2 className="text-[clamp(2.3rem,4.6vw,4rem)] tracking-[-0.05em]">
            A photo of a room that isn’t there yet
          </h2>
          <p className="mt-5 max-w-md text-muted-foreground">
            Stand anywhere in 3D and take a picture. Every IKEA piece in the
            frame is compared with its product photo and gets a second pass when
            it doesn’t match.
          </p>
        </div>
        <PhotoSlider />
      </section>

      {homes.length > 0 && (
        <section className="shell pb-(--section)">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 className="text-3xl sm:text-4xl">Homes people shared</h2>
            <Button asChild variant="outline" size="sm">
              <Link href="/explore">See them all</Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {homes.map((h) => (
              <HomeCard key={h.id} home={h} href={`/h/${h.slug}`} />
            ))}
          </div>
        </section>
      )}

      <section className="bg-sea text-white dark:bg-[#0058a3]">
        <div className="shell flex flex-col items-start gap-8 py-20 md:flex-row md:items-center md:justify-between">
          <h2 className="max-w-3xl text-[clamp(2.4rem,6vw,5.2rem)] tracking-[-0.05em]">
            No hex key needed to start
          </h2>
          <Button asChild size="xl" variant="sun">
            <Link href={user ? "/studio" : "/signup"}>
              Build my room
              <ArrowRightIcon />
            </Link>
          </Button>
        </div>
      </section>
    </Page>
  )
}

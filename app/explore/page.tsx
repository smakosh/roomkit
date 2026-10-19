import type { Metadata } from "next"

import { HomeCard } from "@/components/home-card"
import { SiteHeader } from "@/components/site-header"
import { SpriteSheet } from "@/components/sprite-sheet"
import { listPublicHomes } from "@/lib/server/homes"
import { headerUser, withProducts } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

export const metadata: Metadata = {
  title: "Explore homes — Roomkit",
  description:
    "Whole homes composed from real IKEA pieces, shared by Roomkit users.",
}

export default async function ExplorePage() {
  const [session, homes] = await Promise.all([
    getSession(),
    listPublicHomes(30),
  ])
  return (
    <div className="paper min-h-svh">
      <SiteHeader user={headerUser(session)} />
      <main className="mx-auto flex max-w-[92rem] flex-col gap-8 px-4 py-10 sm:px-8">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
            Shared by the community
          </p>
          <h1 className="font-heading text-5xl leading-none sm:text-6xl">
            Explore homes
          </h1>
        </div>
        <SpriteSheet>
          {homes.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {homes.map((h, i) => (
                <HomeCard
                  key={h.id}
                  home={withProducts(h)}
                  href={`/h/${h.slug}`}
                  index={i}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed p-12 text-center text-muted-foreground">
              Nobody has shared a home yet. Yours could be first.
            </p>
          )}
        </SpriteSheet>
      </main>
    </div>
  )
}

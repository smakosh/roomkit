import type { Metadata } from "next"

import { HomeCard } from "@/components/home-card"
import { Page } from "@/components/site-header"
import { listPublicHomes } from "@/lib/server/homes"
import { headerUser, withProducts } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "Shared homes, Roomkit",
  description:
    "Homes people furnished with real IKEA pieces. Walk through any of them.",
}

export default async function ExplorePage() {
  const [session, homes] = await Promise.all([
    getSession(),
    listPublicHomes(48),
  ])
  return (
    <Page user={headerUser(session)} className="shell py-10 sm:py-14">
      <h1 className="text-[clamp(2.4rem,6vw,5rem)] tracking-[-0.05em]">
        Shared homes
      </h1>
      <p className="mt-3 mb-8 max-w-lg text-muted-foreground">
        Open one to walk through it, copy its shopping list or build a piece.
      </p>
      {homes.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {homes.map((h) => (
            <HomeCard key={h.id} home={withProducts(h)} href={`/h/${h.slug}`} />
          ))}
        </div>
      ) : (
        <p className="squared rounded-2xl border-[1.5px] border-dashed border-foreground/50 bg-bench px-6 py-24 text-center text-xl font-extrabold tracking-tight">
          Nobody has shared a home yet
        </p>
      )}
    </Page>
  )
}

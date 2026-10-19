import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { PlusIcon } from "lucide-react"

import { HomeCard } from "@/components/home-card"
import { SiteHeader } from "@/components/site-header"
import { SpriteSheet } from "@/components/sprite-sheet"
import { Button } from "@/components/ui/button"
import { listHomes } from "@/lib/server/homes"
import { headerUser, withProducts } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

export const metadata: Metadata = { title: "My homes — Roomkit" }

export default async function HomesPage() {
  const session = await getSession()
  if (!session) redirect("/login?next=/homes")
  const homes = (await listHomes(session.user.id)).map(withProducts)
  return (
    <div className="paper min-h-svh">
      <SiteHeader user={headerUser(session)} />
      <main className="mx-auto flex max-w-[92rem] flex-col gap-8 px-4 py-10 sm:px-8">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-2">
            <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
              {homes.length} {homes.length === 1 ? "home" : "homes"}
            </p>
            <h1 className="font-heading text-5xl leading-none sm:text-6xl">
              My homes
            </h1>
          </div>
          <Button asChild className="ml-auto">
            <Link href="/studio?new=1">
              <PlusIcon data-icon="inline-start" />
              New home
            </Link>
          </Button>
        </div>
        <SpriteSheet>
          {homes.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {homes.map((h, i) => (
                <HomeCard
                  key={h.id}
                  home={h}
                  href={`/studio?home=${h.id}`}
                  index={i}
                  owner
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed p-12 text-center text-muted-foreground">
              No homes yet.{" "}
              <Link
                href="/studio"
                className="text-foreground underline underline-offset-4"
              >
                Start with a room
              </Link>
              .
            </div>
          )}
        </SpriteSheet>
      </main>
    </div>
  )
}

import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { PlusIcon } from "lucide-react"

import { HomeCard } from "@/components/home-card"
import { Page } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { listHomes } from "@/lib/server/homes"
import { headerUser, withProducts } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

export const metadata: Metadata = { title: "My homes, Roomkit" }

export default async function HomesPage() {
  const session = await getSession()
  if (!session) redirect("/login?next=/homes")
  const homes = (await listHomes(session.user.id)).map(withProducts)
  return (
    <Page user={headerUser(session)} className="shell py-10 sm:py-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[clamp(2.4rem,6vw,5rem)] tracking-[-0.05em]">
          My homes
        </h1>
        <Button asChild>
          <Link href="/studio?new=1">
            <PlusIcon />
            New home
          </Link>
        </Button>
      </div>
      {homes.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {homes.map((h) => (
            <HomeCard key={h.id} home={h} href={`/studio?home=${h.id}`} />
          ))}
        </div>
      ) : (
        <div className="squared grid place-items-center rounded-2xl border-[1.5px] border-dashed border-foreground/50 bg-bench px-6 py-24 text-center">
          <p className="mb-5 text-xl font-extrabold tracking-tight">
            Nothing built yet
          </p>
          <Button asChild size="lg">
            <Link href="/studio?new=1">Start with one room</Link>
          </Button>
        </div>
      )}
    </Page>
  )
}

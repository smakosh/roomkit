import type { Metadata } from "next"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

import { Studio } from "@/components/studio"
import { COUNTRY_CODES, COUNTRY_COOKIE, DEFAULT_COUNTRY } from "@/lib/countries"
import { getOwnHome, listHomes } from "@/lib/server/homes"
import { headerUser, withProducts } from "@/lib/server/hydrate"
import { hasKey } from "@/lib/server/key"
import { getSession } from "@/lib/server/session"

export const metadata: Metadata = { title: "Studio, Roomkit" }

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ home?: string; new?: string }>
}) {
  const session = await getSession()
  if (!session) redirect("/login?next=/studio")
  const { home: homeId, new: fresh } = await searchParams
  if (!(await hasKey(session.user.id))) {
    const here = homeId ? `?home=${homeId}` : fresh ? "?new=1" : ""
    redirect(`/key?next=${encodeURIComponent(`/studio${here}`)}`)
  }
  const cookieCountry = (await cookies()).get(COUNTRY_COOKIE)?.value
  const country =
    cookieCountry && COUNTRY_CODES.includes(cookieCountry)
      ? cookieCountry
      : DEFAULT_COUNTRY
  let home = null
  if (!fresh) {
    home = homeId
      ? await getOwnHome(session.user.id, homeId)
      : ((await listHomes(session.user.id))[0] ?? null)
  }
  return (
    <Studio
      home={home ? withProducts(home) : null}
      user={headerUser(session)}
      country={country}
    />
  )
}

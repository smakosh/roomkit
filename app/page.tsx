import { Landing } from "@/components/landing"
import { listPublicHomes } from "@/lib/server/homes"
import { headerUser, withProducts } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

export default async function Page() {
  const [session, homes] = await Promise.all([getSession(), listPublicHomes(6)])
  return <Landing user={headerUser(session)} homes={homes.map(withProducts)} />
}

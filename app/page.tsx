import { Landing } from "@/components/landing"
import { PRODUCTS } from "@/lib/catalog"
import { demoFlat } from "@/lib/server/demo"
import { listPublicHomes } from "@/lib/server/homes"
import { headerUser, withProducts } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"
import type { Product } from "@/lib/types"

const SHELF = [
  "20631663",
  "s59305928",
  "40104294",
  "70540665",
  "30586783",
  "40613173",
  "80213074",
  "20522046",
  "00211088",
  "s29449706",
  "90289172",
  "10576191",
  "20110903",
  "s09574367",
]

export default async function Page() {
  const [session, homes] = await Promise.all([getSession(), listPublicHomes(6)])
  const flat = demoFlat()
  return (
    <Landing
      user={headerUser(session)}
      homes={homes.map(withProducts)}
      flat={flat}
      shelf={SHELF.map((id) => PRODUCTS.get(`ikea-${id}`)).filter(
        (p): p is Product => Boolean(p)
      )}
      manual={PRODUCTS.get("ikea-20631663")!}
    />
  )
}

import { PasswordGate } from "@/components/password-gate"
import { SpriteSheet } from "@/components/sprite-sheet"
import { Studio } from "@/components/studio"
import { hasAccess } from "@/lib/server/access"

export default async function Page() {
  if (!(await hasAccess())) return <PasswordGate />
  return (
    <SpriteSheet>
      <Studio />
    </SpriteSheet>
  )
}

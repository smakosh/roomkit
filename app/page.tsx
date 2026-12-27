import { Landing } from "@/components/landing"
import { demoFlat, demoManual, demoShelf } from "@/lib/server/demo"

export const dynamic = "error"

export default function Page() {
  return <Landing flat={demoFlat()} shelf={demoShelf()} manual={demoManual()} />
}

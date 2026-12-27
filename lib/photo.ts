import { pieceName } from "./edit"
import { hostOf, sideName, type Composition } from "./layout"

// What the photo has to show: every product in the frame, how many, and where it stands.
export function describePieces(c: Composition, inView: string[]) {
  const seen = new Map<string, { count: number; where: string }>()
  for (const p of c.placed) {
    if (!inView.includes(p.key)) continue
    const had = seen.get(p.productId)
    if (had) {
      had.count++
      continue
    }
    const host = hostOf(p, c.placed)
    const side = sideName(p, c)
    seen.set(p.productId, {
      count: 1,
      where: host
        ? `Stands on the ${pieceName(host.productId)}`
        : p.mount === "ceiling"
          ? "Hangs from the ceiling"
          : p.mount === "rug"
            ? "Lies on the floor"
            : p.mount === "wall"
              ? `Mounted on the ${side ?? "back"} wall`
              : side
                ? `Stands against the ${side} wall`
                : "Stands free in the room",
    })
  }
  return [...seen].map(([productId, v]) => ({ productId, ...v }))
}

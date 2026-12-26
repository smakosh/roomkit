import "server-only"

import { PRODUCTS } from "@/lib/catalog"
import { compose } from "@/lib/layout"
import type { Answers, Design, PickedItem } from "@/lib/types"
import { similar } from "./ikea"

const ROUNDS = 5
const footprint = (id: string) => {
  const { w, d } = PRODUCTS.get(id)!.dims
  return w * d
}

export function fitted(answers: Answers, design: Design): Design {
  let { items } = design
  for (let round = 1; round <= ROUNDS; round++) {
    const { missing } = compose(answers.room, items, answers.size)
    if (!missing.length) break
    const used = new Set(items.map((i) => i.productId))
    items = items.flatMap((item): PickedItem[] => {
      const old = PRODUCTS.get(item.productId)
      if (!old || !missing.includes(old.id)) return [item]
      const smaller =
        round < ROUNDS &&
        similar(old.id, answers.room, answers.size, 200).find(
          (p) => !used.has(p.id) && footprint(p.id) < footprint(old.id) * 0.7
        )
      if (!smaller) return []
      used.add(smaller.id)
      return [
        {
          productId: smaller.id,
          reason: `Close to the ${old.name}, which was too big for this room.`,
        },
      ]
    })
  }
  return { ...design, items }
}

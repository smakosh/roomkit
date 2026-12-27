"use client"

import * as React from "react"

import { ManualView } from "@/components/manual-view"
import { useSeen } from "@/hooks/use-seen"
import { registerProducts } from "@/lib/catalog"
import type { Product } from "@/lib/types"

export function InlineManual({ product }: { product: Product }) {
  const [box, seen] = useSeen<HTMLDivElement>("250px")
  React.useEffect(() => registerProducts([product]), [product])
  return (
    <div ref={box} className="h-full">
      {seen && <ManualView product={product} inline />}
    </div>
  )
}

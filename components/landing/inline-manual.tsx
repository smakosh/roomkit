"use client"

import * as React from "react"

import { ManualView } from "@/components/manual-view"
import { registerProducts } from "@/lib/catalog"
import type { Product } from "@/lib/types"

export function InlineManual({ product }: { product: Product }) {
  const box = React.useRef<HTMLDivElement>(null)
  const [seen, setSeen] = React.useState(false)
  React.useEffect(() => {
    registerProducts([product])
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && setSeen(true),
      { rootMargin: "250px" }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [product])
  return (
    <div ref={box} className="h-full">
      {seen && <ManualView product={product} inline />}
    </div>
  )
}

"use client"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { SpriteIcon } from "@/components/sprite-icon"
import { dimensionsCm } from "@/lib/catalog"
import { paletteStyle } from "@/lib/iso"
import type { Palette, PickedItem, Product } from "@/lib/types"
import { cn } from "@/lib/utils"

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

export function ProductCard({
  product,
  pick,
  index,
  active,
  inScene = true,
  palette,
  onHover,
  className,
  style,
}: {
  product: Product
  pick: PickedItem
  index: number
  active: boolean
  inScene?: boolean
  palette?: Palette
  onHover: (id: string | null) => void
  className?: string
  style?: React.CSSProperties
}) {
  const dims = dimensionsCm(product)
  return (
    <Card
      size="sm"
      id={`product-${product.id}`}
      data-active={active || undefined}
      onPointerEnter={() => onHover(product.id)}
      onPointerLeave={() => onHover(null)}
      className={cn(
        "rise-in gap-3 transition-[transform,box-shadow] duration-200 data-active:-translate-y-0.5 data-active:shadow-lg data-active:ring-2 data-active:ring-ring",
        className
      )}
      style={style}
    >
      <CardHeader className="flex items-start gap-3">
        <div className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-muted p-2">
          <SpriteIcon
            symbol={`${product.sprite}-z`}
            className="size-full"
            style={palette ? paletteStyle(palette) : undefined}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-foreground font-mono text-[10px] font-semibold text-background">
              {index}
            </span>
            <span className="truncate font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
              {product.maker}
            </span>
          </div>
          <CardTitle className="font-heading text-xl leading-tight font-normal">
            {product.name}
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            {money.format(product.price)} · {dims.w}×{dims.d}×{dims.h} cm
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <p className="text-pretty text-muted-foreground">{pick.reason}</p>
      </CardContent>
      <CardFooter className="flex flex-wrap gap-1.5">
        {!inScene && <Badge variant="destructive">No room left in scene</Badge>}
        <Badge variant="secondary">{product.category.replace("-", " ")}</Badge>
        {product.materials.slice(0, 2).map((m) => (
          <Badge key={m} variant="outline">
            {m}
          </Badge>
        ))}
      </CardFooter>
    </Card>
  )
}

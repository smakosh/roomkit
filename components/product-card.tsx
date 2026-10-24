"use client"

import Image from "next/image"
import { ArrowUpRightIcon, HammerIcon, StarIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { SpriteIcon } from "@/components/sprite-icon"
import { recipeOf } from "@/lib/assembly"
import { dimensionsCm } from "@/lib/catalog"
import { countryOf, DEFAULT_COUNTRY, formatMoney } from "@/lib/countries"
import { paletteStyle } from "@/lib/iso"
import type {
  LocalizedProduct,
  Palette,
  PickedItem,
  Product,
} from "@/lib/types"
import { cn } from "@/lib/utils"

export function ikeaSearchUrl(country: string, p: Product) {
  const c = countryOf(country)
  return `https://www.ikea.com/${c.code}/${c.lang}/search/?q=${encodeURIComponent(p.name)}`
}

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
  country = DEFAULT_COUNTRY,
  local,
  onRetry,
  onAssemble,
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
  country?: string
  local?: LocalizedProduct
  onRetry?: () => void
  onAssemble?: () => void
}) {
  const dims = dimensionsCm(product)
  const market = countryOf(country)
  const abroad = country !== DEFAULT_COUNTRY && product.maker === "IKEA"
  const price =
    local?.available && local.price != null && local.currency
      ? formatMoney(local.price, local.currency)
      : formatMoney(product.price, "USD")
  const url = !abroad
    ? product.url
    : local?.available && local.url
      ? local.url
      : ikeaSearchUrl(country, product)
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
        <div className="relative flex size-20 shrink-0 items-center justify-center rounded-lg bg-muted p-2">
          <SpriteIcon
            symbol={`${product.sprite}-z`}
            className="size-full"
            style={palette ? paletteStyle(palette) : undefined}
          />
          {product.image && (
            <Image
              src={product.image}
              alt={`${product.name} ${product.type ?? ""}`.trim()}
              width={40}
              height={40}
              unoptimized
              className="absolute -right-2 -bottom-2 size-10 rounded-md bg-white object-contain ring-2 ring-card"
            />
          )}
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
            {product.type && (
              <span className="block font-sans text-sm text-muted-foreground">
                {product.type}
              </span>
            )}
          </CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-x-1.5 font-mono text-xs">
            <span>
              {price} · {dims.w}×{dims.d}×{dims.h} cm
            </span>
            {product.rating && (
              <span className="inline-flex items-center gap-0.5">
                <StarIcon className="size-3 fill-current" />
                {product.rating.value.toFixed(1)}
              </span>
            )}
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <p className="text-pretty text-muted-foreground">{pick.reason}</p>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center gap-1.5">
        {!inScene && <Badge variant="destructive">No room left in scene</Badge>}
        {abroad && local && !local.available && !local.error && (
          <Badge variant="outline" className="text-muted-foreground">
            Not listed in {market.label}
          </Badge>
        )}
        {abroad && local?.error && (
          <Badge variant="outline" className="text-muted-foreground">
            IKEA {market.label} unreachable
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="ml-1 underline underline-offset-2"
              >
                retry
              </button>
            )}
          </Badge>
        )}
        {abroad && local?.approximate && (
          <Badge variant="outline" className="text-muted-foreground">
            Closest match in {market.label}
          </Badge>
        )}
        {abroad && !local && (
          <Badge variant="outline" className="text-muted-foreground">
            Checking IKEA {market.label}…
          </Badge>
        )}
        <Badge variant="secondary">{product.category.replace("-", " ")}</Badge>
        {product.materials.slice(0, 2).map((m) => (
          <Badge key={m} variant="outline">
            {m}
          </Badge>
        ))}
        {onAssemble && recipeOf(product) && (
          <Button
            size="sm"
            variant="link"
            className="ml-auto h-6 px-0"
            onClick={onAssemble}
          >
            <HammerIcon data-icon="inline-start" />
            Assembly
          </Button>
        )}
        {url && (
          <Button
            asChild
            size="sm"
            variant="link"
            className={cn(
              "h-6 px-0",
              !(onAssemble && recipeOf(product)) && "ml-auto"
            )}
          >
            <a href={url} target="_blank" rel="noopener noreferrer">
              {abroad && !local?.available
                ? `Search IKEA ${market.flag}`
                : `View on IKEA${abroad ? ` ${market.flag}` : ""}`}
              <ArrowUpRightIcon data-icon="inline-end" />
            </a>
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}

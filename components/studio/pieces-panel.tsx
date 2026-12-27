"use client"

import * as React from "react"
import {
  CheckIcon,
  CopyPlusIcon,
  ExternalLinkIcon,
  HammerIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCwIcon,
  ShoppingBasketIcon,
  StarIcon,
  Trash2Icon,
} from "lucide-react"

import { Price, Sprite } from "@/components/brand"
import { minutesText } from "@/components/manual-view"
import { Button } from "@/components/ui/button"
import { PRODUCTS, sizeText } from "@/lib/catalog"
import { formatMoney } from "@/lib/countries"
import { linesOf, sumOf } from "@/lib/home"
import { LIMITS } from "@/lib/limits"
import type { LocalizedProduct, PickedItem, Product } from "@/lib/types"
import { cn } from "@/lib/utils"
import type { RoomState } from "./state"

const TINTS = [
  "#f4f2ec",
  "#c9b79c",
  "#a8754f",
  "#3a322b",
  "#8c9a83",
  "#5d7fa3",
  "#b5653f",
  "#d9a441",
  "#7b2f4b",
  "#2f4a48",
]

export interface PieceActions {
  onSelect: (key: string | null) => void
  onRotate: (key: string) => void
  onDuplicate: (key: string) => void
  onRemoveOne: (key: string) => void
  onRemove: (productId: string) => void
  onPlace: (product: Product) => void
  onSwap: (product: Product) => void
  onBuild: (product: Product) => void
  onTint: (productId: string, color: string | null) => void
  onAdd: () => void
  onList: () => void
}

function PieceCard({
  item,
  product,
  count,
  n,
  open,
  selectedKey,
  firstKey,
  tint,
  local,
  actions,
}: {
  item: PickedItem
  product: Product
  count: number
  n?: number
  open: boolean
  selectedKey: string | null
  firstKey?: string
  tint?: string
  local?: LocalizedProduct
  actions: PieceActions
}) {
  const ref = React.useRef<HTMLLIElement>(null)
  React.useEffect(() => {
    if (open)
      ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [open])
  const key = selectedKey ?? firstKey
  const price = local?.price ?? product.price
  const currency = local?.price ? (local.currency ?? "USD") : "USD"
  const url = local?.url ?? product.url
  const missing = local && !local.error && !local.available
  const absent = count === 0
  return (
    <li
      ref={ref}
      data-product={product.id}
      className={cn(
        "rounded-xl border-[1.5px] transition-colors",
        open ? "border-foreground" : "border-border hover:border-foreground"
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => actions.onSelect(open ? null : (firstKey ?? null))}
        className="flex w-full items-stretch gap-3 p-3 text-left"
      >
        <span className="relative grid w-[5.4rem] shrink-0 place-items-center">
          <Sprite id={product.id} className="max-h-20 w-full" />
          {n !== undefined && (
            <span className="num absolute -top-1 -left-1 text-sm font-extrabold">
              {n}
            </span>
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="caps truncate text-[0.95rem] leading-tight">
            {product.name}
          </span>
          <span className="line-clamp-2 text-xs leading-snug text-muted-foreground">
            {product.type}
          </span>
          <span className="num text-xs text-muted-foreground">
            {sizeText(product.dims)}
          </span>
          {missing && (
            <span className="mt-1 text-xs font-bold text-destructive">
              Not sold in this country
            </span>
          )}
          {absent && (
            <span className="mt-1 text-xs font-bold text-destructive">
              No space for it in this room
            </span>
          )}
        </span>
        <span className="flex shrink-0 flex-col items-end justify-between">
          <Price value={price} currency={currency} className="text-[1.35rem]" />
          {count > 1 && (
            <span className="num rounded-full border-[1.5px] border-foreground bg-sun px-2 text-xs font-extrabold text-[#111]">
              {count}×
            </span>
          )}
        </span>
      </button>
      {absent && (
        <div className="flex flex-wrap gap-1.5 px-3 pb-3">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => actions.onPlace(product)}
          >
            <PlusIcon />
            Try again
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => actions.onSwap(product)}
          >
            <RefreshCwIcon />
            Swap
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => actions.onRemove(product.id)}
          >
            <Trash2Icon />
            Remove
          </Button>
        </div>
      )}
      {open && (
        <div className="rise-in flex flex-col gap-3.5 border-t border-border p-3 pt-3.5">
          <p className="text-sm leading-snug">{item.reason}</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {product.materials.length > 0 && (
              <div className="col-span-2">
                <dt className="inline font-bold">Made of </dt>
                <dd className="inline text-muted-foreground">
                  {product.materials.join(", ").toLowerCase()}
                </dd>
              </div>
            )}
            {product.rating && (
              <div className="flex items-center gap-1">
                <StarIcon className="size-3.5 fill-current" />
                <span className="num font-bold">
                  {product.rating.value.toFixed(1)}
                </span>
                <span className="text-muted-foreground">
                  {product.rating.count.toLocaleString("en-US")} reviews
                </span>
              </div>
            )}
            {count > 1 && (
              <div className="text-right">
                <span className="text-muted-foreground">
                  {count} pieces, together{" "}
                </span>
                <span className="font-bold">
                  {formatMoney(price * count, currency)}
                </span>
              </div>
            )}
          </dl>
          {product.manual && (
            <Button
              variant="sun"
              className="w-full justify-between"
              onClick={() => actions.onBuild(product)}
            >
              <span className="flex items-center gap-2">
                <HammerIcon />
                Build it in 3D
              </span>
              <span className="text-xs">
                {product.manual.steps} steps,{" "}
                {minutesText(product.manual.minutes)}
              </span>
            </Button>
          )}
          <div className="grid grid-cols-4 gap-1.5 text-xs font-bold">
            {key &&
              (
                [
                  ["Turn", RotateCwIcon, () => actions.onRotate(key)],
                  ["One more", CopyPlusIcon, () => actions.onDuplicate(key)],
                  ["Swap", RefreshCwIcon, () => actions.onSwap(product)],
                  [
                    "Remove",
                    Trash2Icon,
                    () =>
                      count > 1 && selectedKey
                        ? actions.onRemoveOne(selectedKey)
                        : actions.onRemove(product.id),
                  ],
                ] as const
              ).map(([label, Icon, run]) => (
                <button
                  key={label}
                  type="button"
                  onClick={run}
                  className="flex flex-col items-center gap-1 rounded-lg bg-muted py-2.5 transition-colors hover:bg-foreground hover:text-background"
                >
                  <Icon className="size-4" />
                  {label}
                </button>
              ))}
          </div>
          <div>
            <p className="mb-1.5 text-xs font-bold">Try another colour</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-label="Original colour"
                aria-pressed={!tint}
                onClick={() => actions.onTint(product.id, null)}
                className="grid size-8 place-items-center rounded-full border-[1.5px] border-foreground"
                style={{ background: product.colors?.[0] }}
              >
                {!tint && (
                  <CheckIcon className="size-4 text-white mix-blend-difference" />
                )}
              </button>
              {TINTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Colour ${c}`}
                  aria-pressed={tint === c}
                  onClick={() => actions.onTint(product.id, c)}
                  className="grid size-8 place-items-center rounded-full border-[1.5px] border-border transition-transform hover:scale-110 aria-pressed:border-foreground"
                  style={{ background: c }}
                >
                  {tint === c && (
                    <CheckIcon className="size-4 text-white mix-blend-difference" />
                  )}
                </button>
              ))}
            </div>
          </div>
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-sm font-bold underline decoration-2 underline-offset-4 hover:decoration-sun"
            >
              See it at IKEA
              <ExternalLinkIcon className="size-3.5" />
            </a>
          )}
        </div>
      )}
    </li>
  )
}

export function PiecesPanel({
  room,
  selected,
  local,
  actions,
}: {
  room: RoomState
  selected: string | null
  local: (id: string) => LocalizedProduct | undefined
  actions: PieceActions
}) {
  const lines = new Map(
    linesOf(room.design, room.composition).map((l) => [l.productId, l])
  )
  const chosen = room.composition.placed.find((p) => p.key === selected)
  const main = room.design.items.filter((i) => !i.extra)
  const extra = room.design.items.filter((i) => i.extra)
  const sum = sumOf([...lines.values()], local)
  const full = room.design.items.length >= LIMITS.products
  const card = (item: PickedItem, n?: number) => {
    const product = PRODUCTS.get(item.productId)
    if (!product) return null
    const first = room.composition.placed.find(
      (p) => p.productId === item.productId
    )
    const open = chosen?.productId === item.productId
    return (
      <PieceCard
        key={item.productId}
        item={item}
        product={product}
        count={lines.get(item.productId)?.count ?? 0}
        {...(n === undefined ? {} : { n })}
        open={open}
        selectedKey={open ? selected : null}
        {...(first ? { firstKey: first.key } : {})}
        {...(room.finish?.tints?.[product.id]
          ? { tint: room.finish.tints[product.id] }
          : {})}
        {...(local(product.id) ? { local: local(product.id) } : {})}
        actions={actions}
      />
    )
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto p-4">
        <p className="mb-4 text-sm leading-snug text-muted-foreground">
          {room.design.summary}
        </p>
        <ol className="flex flex-col gap-2.5">
          {main.map((item, i) => card(item, i + 1))}
        </ol>
        {extra.length > 0 && (
          <>
            <h3 className="mt-7 mb-3 text-lg">Finishing touches</h3>
            <ul className="flex flex-col gap-2.5">
              {extra.map((item) => card(item))}
            </ul>
          </>
        )}
        <Button
          variant="outline"
          className="mt-4 w-full"
          disabled={full}
          onClick={actions.onAdd}
        >
          <PlusIcon />
          Add a piece
        </Button>
        {full && (
          <p className="mt-2 text-center text-xs text-muted-foreground">
            A room holds {LIMITS.products} different products. Swap one, or take
            one out first.
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 border-t-[1.5px] border-foreground p-4">
        <div>
          <p className="text-xs font-bold text-muted-foreground">This room</p>
          <Price {...sum} className="text-[1.9rem]" />
        </div>
        <Button onClick={actions.onList}>
          <ShoppingBasketIcon />
          Shopping list
        </Button>
      </div>
    </div>
  )
}

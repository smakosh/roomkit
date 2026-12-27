"use client"

import * as React from "react"
import { Loader2Icon, SearchIcon, StarIcon } from "lucide-react"

import { Price, Sprite } from "@/components/brand"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { registerProducts, sizeText } from "@/lib/catalog"
import { ROOM_CATEGORIES } from "@/lib/rules"
import type { Category, Product, RoomSize, RoomType } from "@/lib/types"
import { cn } from "@/lib/utils"

export const categoryName = (c: string) => {
  const names: Record<string, string> = {
    "lamp-floor": "Floor lamps",
    "lamp-table": "Table lamps",
    "lamp-ceiling": "Ceiling lamps",
    "lamp-wall": "Wall lamps",
    media: "TV units",
    "wall-art": "Pictures",
    decor: "Decoration",
    laundry: "Laundry",
    bench: "Benches",
    shelving: "Shelves",
    "bath-storage": "Bathroom storage",
    "shoe-storage": "Shoe storage",
    "coat-rack": "Coat racks",
    pantry: "High cabinets",
    counter: "Base cabinets",
    "upper-cabinet": "Wall cabinets",
    vanity: "Vanities",
    stove: "Cookers and hobs",
    play: "Play",
    audio: "Speakers",
  }
  const plain = c.replace("-", " ")
  return names[c] ?? `${plain[0].toUpperCase()}${plain.slice(1)}s`
}

export function CatalogDialog({
  room,
  size,
  swap,
  open,
  onOpenChange,
  onPick,
}: {
  room: RoomType
  size?: RoomSize
  swap?: Product | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (product: Product) => void
}) {
  const [query, setQuery] = React.useState("")
  const [category, setCategory] = React.useState<Category | null>(null)
  const [list, setList] = React.useState<Product[] | null>(null)
  const swapId = swap?.id
  const wanted = swap ? swap.category : category

  React.useEffect(() => {
    if (!open) return
    const abort = new AbortController()
    const timer = setTimeout(
      async () => {
        const params = new URLSearchParams({ room, q: query })
        if (swapId) params.set("like", swapId)
        if (wanted) params.set("category", wanted)
        if (size) {
          params.set("w", String(size.w))
          params.set("d", String(size.d))
        }
        try {
          const res = await fetch(`/api/products?${params}`, {
            signal: abort.signal,
          })
          const data = (await res.json()) as { products?: Product[] }
          registerProducts(data.products ?? [])
          setList(data.products ?? [])
        } catch {
          if (!abort.signal.aborted) setList([])
        }
      },
      query ? 220 : 0
    )
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [open, query, room, size, swapId, wanted])

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setQuery("")
          setCategory(null)
          setList(null)
        }
        onOpenChange(v)
      }}
    >
      <DialogContent className="flex h-[min(52rem,92svh)] max-w-[min(68rem,calc(100%-1.5rem))]! flex-col gap-4 p-4 sm:p-6">
        <div className="pr-10">
          <DialogTitle className="text-2xl font-extrabold tracking-tight">
            {swap ? `Swap ${swap.name}` : "Add a piece"}
          </DialogTitle>
          <DialogDescription className="mt-1">
            {swap
              ? "Closest in shape and colour first. Every one of them fits this room."
              : "Everything here fits this room. It lands where it belongs."}
          </DialogDescription>
        </div>
        <label className="relative">
          <span className="sr-only">Search</span>
          <SearchIcon className="absolute top-1/2 left-4 size-4.5 -translate-y-1/2" />
          <input
            autoFocus
            value={query}
            maxLength={80}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              swap
                ? "Search by name, material, colour"
                : "KALLAX, oak, reading chair"
            }
            className="h-12 w-full rounded-full border-[1.5px] border-foreground bg-background pr-4 pl-11 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/30"
          />
        </label>
        {!swap && (
          <div className="no-bar -mx-1 flex shrink-0 gap-1.5 overflow-x-auto px-1 py-0.5">
            {[null, ...ROOM_CATEGORIES[room]].map((c) => (
              <button
                key={c ?? "all"}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className="shrink-0 rounded-full border-[1.5px] border-border px-3.5 py-1.5 text-sm font-bold transition-colors hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
              >
                {c ? categoryName(c) : "Everything"}
              </button>
            ))}
          </div>
        )}
        <div className="scroll-slim -mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1">
          {!list ? (
            <p className="grid h-40 place-items-center">
              <Loader2Icon className="size-5 animate-spin" />
              <span className="sr-only">Loading</span>
            </p>
          ) : list.length === 0 ? (
            <p className="py-16 text-center font-bold">
              Nothing by that name fits this room.
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {list.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onPick(p)}
                    className={cn(
                      "group flex h-full w-full flex-col rounded-xl border-[1.5px] border-border p-3 text-left transition-colors hover:border-foreground"
                    )}
                  >
                    <Sprite
                      id={p.id}
                      className="aspect-[4/3] w-full transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="caps mt-3 text-sm leading-tight">
                      {p.name}
                    </span>
                    <span className="line-clamp-2 text-xs text-muted-foreground">
                      {p.type}
                    </span>
                    <span className="num mt-0.5 text-xs text-muted-foreground">
                      {sizeText(p.dims)}
                    </span>
                    <span className="mt-auto flex items-end justify-between pt-2.5">
                      <Price value={p.price} className="text-xl" />
                      {p.rating && (
                        <span className="num flex items-center gap-1 text-xs font-bold">
                          <StarIcon className="size-3 fill-current" />
                          {p.rating.value.toFixed(1)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

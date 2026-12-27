"use client"

import * as React from "react"
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  PrinterIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Price, Sprite } from "@/components/brand"
import { CountryPicker } from "@/components/country-picker"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { PRODUCTS, sizeText } from "@/lib/catalog"
import { linesOf } from "@/lib/home"
import type { LocalizedProduct } from "@/lib/types"
import { copied } from "@/lib/utils"
import type { RoomState } from "./state"

export function ShoppingList({
  rooms,
  nameOf,
  local,
  country,
  onCountry,
  open,
  onOpenChange,
}: {
  rooms: RoomState[]
  nameOf: (r: RoomState) => string
  local: (id: string) => LocalizedProduct | undefined
  country: string
  onCountry: (code: string) => void
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [done, setDone] = React.useState(false)
  const groups = open
    ? rooms.map((r) => ({
        id: r.id,
        name: nameOf(r),
        lines: linesOf(r.design, r.composition).map((l) => {
          const product = PRODUCTS.get(l.productId)!
          const here = local(l.productId)
          return {
            ...l,
            product,
            each: here?.price ?? l.each,
            currency: here?.price ? (here.currency ?? "USD") : "USD",
            url: here?.url ?? product.url,
          }
        }),
      }))
    : []
  const totals = new Map<string, number>()
  for (const g of groups)
    for (const l of g.lines)
      totals.set(l.currency, (totals.get(l.currency) ?? 0) + l.each * l.count)
  const pieces = groups.reduce(
    (s, g) => s + g.lines.reduce((t, l) => t + l.count, 0),
    0
  )
  const copy = async () => {
    const text = groups
      .map(
        (g) =>
          `${g.name}\n${g.lines
            .map(
              (l) =>
                `${l.count} × ${l.product.name} ${l.product.type}, ${l.currency} ${l.each}${l.url ? `, ${l.url}` : ""}`
            )
            .join("\n")}`
      )
      .join("\n\n")
    if (!(await copied(text)))
      return void toast.error("This browser didn’t copy the list")
    setDone(true)
    setTimeout(() => setDone(false), 1800)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92svh] max-w-[min(44rem,calc(100%-1.5rem))]! flex-col gap-4 p-0">
        <div className="px-5 pt-6 sm:px-7">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pr-10">
            <DialogTitle className="text-3xl font-extrabold tracking-tight">
              Shopping list
            </DialogTitle>
            <CountryPicker value={country} onChange={onCountry} />
          </div>
          <DialogDescription className="mt-1">
            {pieces} {pieces === 1 ? "piece" : "pieces"} for {groups.length}{" "}
            {groups.length === 1 ? "room" : "rooms"}. Prices from ikea.com,
            before delivery.
          </DialogDescription>
        </div>
        <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-5 sm:px-7">
          {groups.map((g) => (
            <section key={g.id} className="border-t border-border py-4">
              <h3 className="mb-2 text-lg">{g.name}</h3>
              <ul className="flex flex-col">
                {g.lines.map((l) => (
                  <li
                    key={l.productId}
                    className="flex items-center gap-3 py-2"
                  >
                    <Sprite id={l.productId} className="h-11 w-14 shrink-0" />
                    <span className="num w-9 shrink-0 text-right text-lg font-extrabold">
                      {l.count}×
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="caps block truncate text-sm leading-tight">
                        {l.product.name}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {l.product.type}, {sizeText(l.product.dims)}
                      </span>
                    </span>
                    <Price
                      value={Math.round(l.each * l.count * 100) / 100}
                      currency={l.currency}
                      className="text-lg"
                    />
                    {l.url && (
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${l.product.name} at IKEA`}
                        className="grid size-9 place-items-center rounded-full hover:bg-muted"
                      >
                        <ExternalLinkIcon className="size-4" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-[1.5px] border-foreground px-5 py-4 sm:px-7">
          <div className="flex items-baseline gap-4">
            {[...totals].map(([currency, value]) => (
              <Price
                key={currency}
                value={Math.round(value * 100) / 100}
                currency={currency}
                className="text-3xl"
              />
            ))}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => window.print()}>
              <PrinterIcon />
              Print
            </Button>
            <Button onClick={copy}>
              {done ? <CheckIcon /> : <CopyIcon />}
              {done ? "Copied" : "Copy list"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

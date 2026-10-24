"use client"

import * as React from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  DrillIcon,
  HammerIcon,
  HandIcon,
  PackageOpenIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  UsersIcon,
  WrenchIcon,
} from "lucide-react"

import { AssemblyStage } from "@/components/assembly/assembly-stage"
import { SpriteIcon } from "@/components/sprite-icon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { assemblyOf, type Assembly, type Tool } from "@/lib/assembly"
import { dimensionsCm } from "@/lib/catalog"
import { paletteStyle } from "@/lib/iso"
import type { Palette, Product } from "@/lib/types"
import { cn } from "@/lib/utils"

const TOOLS: Record<Tool, { label: string; icon: typeof HandIcon }> = {
  hands: { label: "By hand", icon: HandIcon },
  "hex key": { label: "Hex key", icon: WrenchIcon },
  screwdriver: { label: "Screwdriver", icon: DrillIcon },
  hammer: { label: "Hammer", icon: HammerIcon },
}

interface Entry {
  product: Product
  number: number
  assembly: Assembly | null
}

export function RoomAssembly({
  products,
  roomName,
  palette,
  open,
  onOpenChange,
  initialProductId,
}: {
  products: Product[]
  roomName: string
  palette?: Palette
  open: boolean
  onOpenChange: (open: boolean) => void
  initialProductId?: string | null
}) {
  const entries = React.useMemo<Entry[]>(
    () =>
      products.map((product, i) => ({
        product,
        number: i + 1,
        assembly: assemblyOf(product, dimensionsCm(product)),
      })),
    [products]
  )
  const buildable = entries.filter((e) => e.assembly)
  const ready = entries.filter((e) => !e.assembly)
  const [index, setIndex] = React.useState(() =>
    Math.max(
      0,
      buildable.findIndex((e) => e.product.id === initialProductId)
    )
  )
  const [step, setStep] = React.useState(0)
  const [playing, setPlaying] = React.useState(true)
  const [tour, setTour] = React.useState(true)
  const listRef = React.useRef<HTMLOListElement>(null)

  const entry = buildable[Math.min(index, buildable.length - 1)]
  const assembly = entry?.assembly ?? null
  const steps = assembly?.steps ?? []
  const done = step >= steps.length

  React.useEffect(() => {
    const list = listRef.current
    const item = list?.querySelector<HTMLElement>("[aria-current]")
    if (!list || !item || list.scrollHeight <= list.clientHeight) return
    list.scrollTo({
      top: item.offsetTop - list.clientHeight / 3,
      behavior: "smooth",
    })
  }, [step, index])

  const pick = (i: number) => {
    setIndex(i)
    setStep(0)
  }
  const go = (next: number) => {
    setStep(Math.max(0, Math.min(steps.length, next)))
  }
  const onDone = () => {
    if (tour && index < buildable.length - 1) pick(index + 1)
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") go(step + 1)
    else if (e.key === "ArrowLeft") go(step - 1)
    else if (e.key === " " && e.target === e.currentTarget) {
      e.preventDefault()
      setPlaying((p) => !p)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onKeyDown={onKeyDown}
        className="flex h-[min(940px,94svh)] w-[min(1560px,97vw)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
        data-testid="assembly-guide"
      >
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2 border-b px-6 pt-5 pb-4">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
              Assembly guide · {roomName} · {buildable.length} of{" "}
              {entries.length} pieces need building
            </p>
            <DialogTitle className="font-heading text-3xl leading-none font-normal sm:text-4xl">
              {entry ? (
                <>
                  {entry.product.name}{" "}
                  <span className="text-muted-foreground italic">
                    {entry.product.type?.toLowerCase()}
                  </span>
                </>
              ) : (
                "Nothing to build"
              )}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Each piece in this room assembled step by step in 3D.
            </DialogDescription>
          </div>
          {assembly && (
            <div className="mr-10 ml-auto flex flex-wrap gap-1.5">
              <Badge variant="outline">
                <ClockIcon data-icon="inline-start" />
                About {assembly.minutes} min
              </Badge>
              <Badge variant="outline">
                <UsersIcon data-icon="inline-start" />
                {assembly.people === 2 ? "Two people" : "One person"}
              </Badge>
              <Badge variant="outline">
                <PackageOpenIcon data-icon="inline-start" />
                {assembly.parts.filter((p) => !p.hardware).length} parts ·{" "}
                {assembly.parts.filter((p) => p.hardware).length} fittings
              </Badge>
            </div>
          )}
        </div>
        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[15.5rem_minmax(0,1fr)_21rem] lg:overflow-hidden">
          <nav
            aria-label="Pieces in this room"
            className="flex gap-1.5 overflow-x-auto border-b p-3 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0"
          >
            {buildable.map((e, i) => (
              <button
                key={e.product.id}
                type="button"
                onClick={() => pick(i)}
                data-active={i === index || undefined}
                className="flex shrink-0 items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-accent/60 data-active:bg-accent"
              >
                <span className="relative flex size-12 shrink-0 items-center justify-center rounded-md bg-muted p-1">
                  <SpriteIcon
                    symbol={`${e.product.sprite}-z`}
                    className="size-full"
                    style={palette ? paletteStyle(palette) : undefined}
                  />
                  <span className="absolute -top-1.5 -left-1.5 flex size-5 items-center justify-center rounded-full bg-foreground font-mono text-[10px] font-semibold text-background">
                    {e.number}
                  </span>
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-heading text-lg leading-tight">
                    {e.product.name}
                  </span>
                  <span className="truncate font-mono text-[10.5px] text-muted-foreground">
                    {e.assembly!.steps.length} steps · {e.assembly!.minutes} min
                  </span>
                </span>
              </button>
            ))}
            {ready.length > 0 && (
              <div className="hidden flex-col gap-1.5 border-t pt-3 lg:mt-2 lg:flex">
                <p className="px-2 font-mono text-[10.5px] tracking-wider text-muted-foreground uppercase">
                  Arrives ready to use
                </p>
                {ready.map((e) => (
                  <p
                    key={e.product.id}
                    className="truncate px-2 text-sm text-muted-foreground"
                  >
                    {e.number}. {e.product.name}
                  </p>
                ))}
              </div>
            )}
          </nav>
          <div className="flex flex-col gap-3 p-4 lg:min-h-0">
            {entry && assembly ? (
              <AssemblyStage
                key={entry.product.id}
                assembly={assembly}
                product={entry.product}
                figure={entry.number}
                step={step}
                playing={playing}
                onAdvance={setStep}
                onDone={onDone}
                className="aspect-[10/9] lg:aspect-auto lg:min-h-0 lg:flex-1"
              />
            ) : (
              <div className="flex flex-1 items-center justify-center text-muted-foreground">
                Every piece in this room arrives ready to use.
              </div>
            )}
            {assembly && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1">
                  <Button
                    size="icon-sm"
                    variant="outline"
                    aria-label="Previous step"
                    onClick={() => go(step - 1)}
                    disabled={step === 0}
                  >
                    <ChevronLeftIcon />
                  </Button>
                  <Button
                    size="icon-sm"
                    aria-label={done ? "Replay" : playing ? "Pause" : "Play"}
                    onClick={() => {
                      if (!done) return setPlaying((p) => !p)
                      go(0)
                      setPlaying(true)
                    }}
                  >
                    {done ? (
                      <RotateCcwIcon />
                    ) : playing ? (
                      <PauseIcon />
                    ) : (
                      <PlayIcon />
                    )}
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="outline"
                    aria-label="Next step"
                    onClick={() => go(step + 1)}
                    disabled={done}
                  >
                    <ChevronRightIcon />
                  </Button>
                </div>
                <div className="flex min-w-40 flex-1 gap-1" aria-hidden>
                  {steps.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      tabIndex={-1}
                      onClick={() => go(i)}
                      className={cn(
                        "h-1.5 flex-1 rounded-full bg-muted transition-colors",
                        i < step && "bg-foreground/70",
                        i === step && "bg-[var(--color-ring)]"
                      )}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    id="assembly-tour"
                    checked={tour}
                    onCheckedChange={setTour}
                  />
                  <Label
                    htmlFor="assembly-tour"
                    className="text-xs text-muted-foreground"
                  >
                    Tour the whole room
                  </Label>
                </div>
              </div>
            )}
          </div>
          <ol
            ref={listRef}
            aria-label="Steps"
            className="relative flex flex-col gap-1 border-t p-3 lg:overflow-y-auto lg:border-t-0 lg:border-l"
          >
            {steps.map((s, i) => {
              const tool = TOOLS[s.tool]
              const current = i === step
              return (
                <li key={i} aria-current={current ? "step" : undefined}>
                  <button
                    type="button"
                    onClick={() => go(i)}
                    className={cn(
                      "flex w-full gap-3 rounded-lg p-2.5 text-left transition-colors hover:bg-accent/50",
                      current && "bg-accent",
                      i > step && "opacity-60"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px]",
                        i < step &&
                          "border-foreground bg-foreground text-background",
                        current && "border-[var(--color-ring)] text-foreground"
                      )}
                    >
                      {i + 1}
                    </span>
                    <span className="flex min-w-0 flex-col gap-1.5">
                      <span className="leading-snug font-medium">
                        {s.title}
                      </span>
                      {current && (
                        <span className="text-sm text-pretty text-muted-foreground">
                          {s.detail}
                        </span>
                      )}
                      <span className="flex flex-wrap gap-1">
                        <Badge
                          variant="secondary"
                          className="font-mono text-[10px]"
                        >
                          <tool.icon data-icon="inline-start" />
                          {tool.label}
                        </Badge>
                        {s.hardware.map((h) => (
                          <Badge
                            key={h.name}
                            variant="outline"
                            className="font-mono text-[10px]"
                          >
                            {h.count}× {h.name.toLowerCase()}
                          </Badge>
                        ))}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
            {assembly && (
              <li aria-current={done ? "step" : undefined}>
                <button
                  type="button"
                  onClick={() => go(steps.length)}
                  className={cn(
                    "flex w-full gap-3 rounded-lg p-2.5 text-left transition-colors hover:bg-accent/50",
                    done ? "bg-accent" : "opacity-60"
                  )}
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px]">
                    ✓
                  </span>
                  <span className="leading-snug font-medium">
                    Done. Turn it around and check every joint.
                  </span>
                </button>
              </li>
            )}
          </ol>
        </div>
      </DialogContent>
    </Dialog>
  )
}

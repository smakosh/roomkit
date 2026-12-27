"use client"

import * as React from "react"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  HammerIcon,
  Loader2Icon,
  XIcon,
} from "lucide-react"

import { Sprite } from "@/components/brand"
import { Drawing } from "@/components/drawing"
import { EnginePicker, type EngineState } from "@/components/engine-picker"
import { Button } from "@/components/ui/button"
import { DialogScreen } from "@/components/ui/dialog"
import { Slider } from "@/components/ui/slider"
import { Textarea } from "@/components/ui/textarea"
import { compose, ROOM_SIZES, SIZE_LIMITS } from "@/lib/layout"
import {
  BUDGET_OPTIONS,
  FOCUS_OPTIONS,
  LIGHTING_OPTIONS,
  PALETTES,
  ROOM_OPTIONS,
  roomLabel,
  STYLE_OPTIONS,
} from "@/lib/options"
import type { Answers, RoomType, Style } from "@/lib/types"
import { cn } from "@/lib/utils"

export type Draft = Partial<Answers>

const STYLE_PIECE: Record<Style, string> = {
  scandinavian: "ikea-s59305928",
  japandi: "ikea-90423887",
  modern: "ikea-s19449636",
  industrial: "ikea-30428326",
  bohemian: "ikea-s39637561",
  classic: "ikea-40613173",
}

const QUESTIONS = [
  "Which room are we furnishing?",
  "What should it feel like?",
  "Which colours, and what light?",
  "What will you do in it most?",
  "How big is it, and what can you spend?",
] as const

const card =
  "rounded-xl border-[1.5px] border-border bg-background text-left transition-[border-color,background-color,transform] duration-150 hover:border-foreground active:scale-[0.985] aria-checked:border-foreground aria-checked:bg-sun aria-checked:text-[#111]"

function Choice({
  on,
  onClick,
  children,
  className,
}: {
  on: boolean
  onClick: () => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(card, className)}
    >
      {children}
    </button>
  )
}

export function Wizard({
  initial,
  engine,
  onEngine,
  onDone,
  onClose,
  busy,
  error,
}: {
  initial?: Draft
  engine: EngineState
  onEngine: (e: EngineState) => void
  onDone: (a: Answers) => void
  onClose?: () => void
  busy: boolean
  error: string | null
}) {
  const [step, setStep] = React.useState(0)
  const [draft, setDraft] = React.useState<Draft>(() => initial ?? {})
  const [more, setMore] = React.useState(false)
  const body = React.useRef<HTMLDivElement>(null)
  const room = draft.room
  const size = draft.size ?? (room ? ROOM_SIZES[room] : ROOM_SIZES.living)
  const set = (patch: Draft) => setDraft((d) => ({ ...d, ...patch }))
  const ready = [
    Boolean(draft.room),
    Boolean(draft.style),
    Boolean(draft.palette && draft.lighting),
    Boolean(draft.focus),
    Boolean(draft.budget),
  ]
  const go = (to: number) => {
    setStep(Math.min(4, Math.max(0, to)))
    body.current?.scrollTo({ top: 0 })
  }
  const choose = (patch: Draft, next = true) => {
    set(patch)
    if (next) setTimeout(() => go(step + 1), 180)
  }
  const finish = () => {
    if (!draft.room || !draft.style || !draft.focus || !draft.budget) return
    onDone({
      room: draft.room,
      style: draft.style,
      palette: draft.palette ?? "oat",
      lighting: draft.lighting ?? "daylight",
      budget: draft.budget,
      focus: draft.focus,
      ...(draft.notes?.trim() ? { notes: draft.notes.trim() } : {}),
      size,
    })
  }

  const palette = (PALETTES[draft.palette ?? "oat"] ?? PALETTES.oat).colors
  const lighting = draft.lighting ?? "daylight"
  const preview = React.useMemo(
    () => compose(room ?? "living", [], size),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [room, size.w, size.d]
  )

  return (
    <DialogScreen
      label="Five questions"
      onClose={onClose}
      className="z-40 grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
    >
      <div className="flex min-h-0 flex-col">
        <header className="flex items-center gap-3 px-5 pt-5 sm:px-10 sm:pt-8">
          <ol className="flex flex-1 gap-1.5" aria-label="Progress">
            {QUESTIONS.map((q, i) => (
              <li key={q} className="flex-1">
                <button
                  type="button"
                  aria-label={`Question ${i + 1}: ${q}`}
                  aria-current={i === step ? "step" : undefined}
                  disabled={i > step && !ready.slice(0, i).every(Boolean)}
                  onClick={() => go(i)}
                  className={cn(
                    "h-2.5 w-full rounded-full border-[1.5px] border-foreground transition-colors",
                    i < step ? "bg-foreground" : i === step ? "bg-sun" : ""
                  )}
                />
              </li>
            ))}
          </ol>
          {onClose && (
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Close"
              onClick={onClose}
            >
              <XIcon />
            </Button>
          )}
        </header>

        <div
          ref={body}
          className="scroll-slim min-h-0 flex-1 overflow-y-auto px-5 py-7 sm:px-10 sm:py-10"
        >
          <div key={step} className="rise-in mx-auto max-w-3xl">
            <div className="flex items-start gap-5 sm:gap-7">
              <span className="step-no text-[clamp(3.6rem,9vw,7rem)]">
                {step + 1}
              </span>
              <h2 className="pt-1 text-[clamp(1.6rem,3.4vw,2.7rem)]">
                {QUESTIONS[step]}
              </h2>
            </div>

            <div className="mt-8">
              {step === 0 && (
                <div
                  role="radiogroup"
                  aria-label={QUESTIONS[0]}
                  className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4"
                >
                  {ROOM_OPTIONS.map((o) => (
                    <Choice
                      key={o.value}
                      on={room === o.value}
                      onClick={() =>
                        choose({
                          room: o.value as RoomType,
                          size: ROOM_SIZES[o.value],
                          focus: undefined,
                        })
                      }
                      className="flex flex-col p-3"
                    >
                      <Sprite id={o.icon} className="h-20 w-full sm:h-24" />
                      <span className="mt-2.5 leading-tight font-bold">
                        {o.label}
                      </span>
                      <span className="text-xs opacity-70">{o.blurb}</span>
                    </Choice>
                  ))}
                </div>
              )}

              {step === 1 && (
                <div
                  role="radiogroup"
                  aria-label={QUESTIONS[1]}
                  className="grid gap-2.5 sm:grid-cols-2"
                >
                  {STYLE_OPTIONS.map((o) => (
                    <Choice
                      key={o.value}
                      on={draft.style === o.value}
                      onClick={() => choose({ style: o.value })}
                      className="flex items-center gap-4 p-3.5"
                    >
                      <Sprite
                        id={STYLE_PIECE[o.value]}
                        className="size-20 shrink-0"
                      />
                      <span>
                        <span className="block text-lg leading-tight font-extrabold tracking-tight">
                          {o.label}
                        </span>
                        <span className="text-sm opacity-70">{o.blurb}</span>
                      </span>
                    </Choice>
                  ))}
                </div>
              )}

              {step === 2 && (
                <div className="flex flex-col gap-7">
                  <div
                    role="radiogroup"
                    aria-label="Colours"
                    className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
                  >
                    {Object.entries(PALETTES).map(([id, p]) => (
                      <Choice
                        key={id}
                        on={draft.palette === id}
                        onClick={() => set({ palette: id })}
                        className="p-3"
                      >
                        <span className="flex h-14 overflow-hidden rounded-lg border border-black/15">
                          {(
                            [
                              "wall",
                              "floor",
                              "wood",
                              "fabric",
                              "accent",
                            ] as const
                          ).map((k) => (
                            <span
                              key={k}
                              className="flex-1"
                              style={{ background: p.colors[k] }}
                            />
                          ))}
                        </span>
                        <span className="mt-2.5 block text-sm leading-tight font-bold">
                          {p.label}
                        </span>
                      </Choice>
                    ))}
                  </div>
                  <div>
                    <h3 className="mb-3 text-lg">Light</h3>
                    <div
                      role="radiogroup"
                      aria-label="Light"
                      className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                    >
                      {LIGHTING_OPTIONS.map((o) => (
                        <Choice
                          key={o.value}
                          on={draft.lighting === o.value}
                          onClick={() => set({ lighting: o.value })}
                          className="p-3 text-sm font-bold"
                        >
                          {o.label}
                        </Choice>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && room && (
                <div className="flex flex-col gap-7">
                  <div
                    role="radiogroup"
                    aria-label={QUESTIONS[3]}
                    className="grid gap-2.5 sm:grid-cols-2"
                  >
                    {FOCUS_OPTIONS[room].map((o) => (
                      <Choice
                        key={o.value}
                        on={draft.focus === o.value}
                        onClick={() => set({ focus: o.value })}
                        className="flex items-center justify-between p-4"
                      >
                        <span>
                          <span className="block font-bold">{o.label}</span>
                          <span className="text-sm opacity-70">
                            For {o.value}
                          </span>
                        </span>
                        {draft.focus === o.value && (
                          <CheckIcon className="size-5" />
                        )}
                      </Choice>
                    ))}
                  </div>
                  <label className="flex flex-col gap-2">
                    <span className="text-lg font-extrabold tracking-tight">
                      Anything else?
                    </span>
                    <Textarea
                      value={draft.notes ?? ""}
                      onChange={(e) => set({ notes: e.target.value })}
                      placeholder="Two cats, a lot of books, no glass tables"
                      maxLength={400}
                      className="min-h-20"
                    />
                  </label>
                </div>
              )}

              {step === 4 && (
                <div className="flex flex-col gap-8">
                  <div className="flex flex-col gap-4">
                    {(["w", "d"] as const).map((axis) => {
                      const [lo, hi] = SIZE_LIMITS[room ?? "living"]
                      return (
                        <label key={axis} className="flex items-center gap-4">
                          <span className="w-16 font-bold">
                            {axis === "w" ? "Width" : "Depth"}
                          </span>
                          <Slider
                            min={lo[axis]}
                            max={hi[axis]}
                            step={10}
                            value={[size[axis]]}
                            onValueChange={([v]) =>
                              set({ size: { ...size, [axis]: v } })
                            }
                            aria-label={
                              axis === "w" ? "Width in cm" : "Depth in cm"
                            }
                          />
                          <span className="num w-20 text-right text-xl font-extrabold">
                            {size[axis]}
                            <span className="ml-1 text-sm">cm</span>
                          </span>
                        </label>
                      )
                    })}
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Budget"
                    className="grid gap-2.5 sm:grid-cols-3"
                  >
                    {BUDGET_OPTIONS.map((o, i) => (
                      <Choice
                        key={o.value}
                        on={draft.budget === o.value}
                        onClick={() => set({ budget: o.value })}
                        className="p-4"
                      >
                        <span className="block text-2xl font-extrabold">
                          {"$".repeat(i + 1)}
                        </span>
                        <span className="mt-1 block font-bold">{o.label}</span>
                        <span className="text-sm opacity-70">{o.blurb}</span>
                      </Choice>
                    ))}
                  </div>
                  <div>
                    <button
                      type="button"
                      aria-expanded={more}
                      onClick={() => setMore((v) => !v)}
                      className="text-sm font-bold underline decoration-2 underline-offset-4 hover:decoration-sun"
                    >
                      Choose who picks the furniture
                    </button>
                    {more && (
                      <div className="rise-in mt-4">
                        <EnginePicker value={engine} onChange={onEngine} />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <footer className="flex items-center gap-3 border-t-[1.5px] border-foreground px-5 py-4 sm:px-10">
          <Button
            variant="ghost"
            onClick={() => go(step - 1)}
            disabled={step === 0 || busy}
          >
            <ArrowLeftIcon />
            Back
          </Button>
          {error && (
            <p role="alert" className="text-sm font-bold text-destructive">
              {error}
            </p>
          )}
          {step < 4 ? (
            <Button
              className="ml-auto"
              size="lg"
              disabled={!ready[step]}
              onClick={() => go(step + 1)}
            >
              Next
              <ArrowRightIcon />
            </Button>
          ) : (
            <Button
              className="ml-auto"
              size="lg"
              disabled={!ready.every(Boolean) || busy}
              onClick={finish}
            >
              {busy ? <Loader2Icon className="animate-spin" /> : <HammerIcon />}
              {busy ? "Picking pieces" : "Build my room"}
            </Button>
          )}
        </footer>
      </div>

      <aside className="squared relative hidden flex-col justify-center overflow-hidden border-l-[1.5px] border-foreground bg-bench p-10 lg:flex">
        <Drawing
          composition={preview}
          palette={palette}
          lighting={lighting}
          label={`Empty ${roomLabel(room ?? "living").toLowerCase()}`}
          className="max-h-[70svh]"
        />
        <p className="num mt-4 text-center text-sm font-bold">
          {room ? roomLabel(room) : "Your room"}, {size.w} × {size.d} cm
        </p>
      </aside>
    </DialogScreen>
  )
}

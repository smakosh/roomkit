"use client"

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  Loader2Icon,
  WandSparklesIcon,
} from "lucide-react"

import { SpriteIcon } from "@/components/sprite-icon"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { paletteStyle } from "@/lib/iso"
import {
  BUDGET_OPTIONS,
  FOCUS_OPTIONS,
  LIGHTING_OPTIONS,
  PALETTES,
  ROOM_OPTIONS,
  STYLE_OPTIONS,
} from "@/lib/options"
import type { Answers, Lighting, RoomType, Style } from "@/lib/types"
import { cn } from "@/lib/utils"

export type Draft = Partial<Answers>

const STYLE_ICON: Record<Style, string> = {
  scandinavian: "loungeChair-z",
  japandi: "loungeDesignChair-z",
  modern: "tableCoffeeGlass-z",
  industrial: "stoolBar-z",
  bohemian: "pottedPlant-z",
  classic: "loungeChairRelax-z",
}

const MOOD_GRADIENT: Record<Lighting, string> = {
  daylight: "linear-gradient(135deg, #fffaf0 0%, #fff1c9 55%, #dbe9f3 100%)",
  golden: "linear-gradient(135deg, #ffe0a3 0%, #f4a96a 60%, #c66f4b 100%)",
  evening: "linear-gradient(135deg, #f2c58b 0%, #a0705a 55%, #4b3b3f 100%)",
  night: "linear-gradient(135deg, #3d4a6b 0%, #222a40 55%, #f2b65a 130%)",
}

const STEPS = ["Room", "Style", "Palette", "Mood", "Priorities"] as const

const choice =
  "h-auto flex-col items-start justify-start gap-1 rounded-xl p-3 text-left whitespace-normal data-[state=on]:bg-accent data-[state=on]:ring-2 data-[state=on]:ring-ring"

export function Wizard({
  step,
  draft,
  onDraft,
  onStep,
  onSubmit,
  busy,
}: {
  step: number
  draft: Draft
  onDraft: (d: Draft) => void
  onStep: (s: number) => void
  onSubmit: () => void
  busy: boolean
}) {
  const set = <K extends keyof Answers>(key: K, value: Answers[K]) =>
    onDraft({ ...draft, [key]: value })
  const pick = <K extends keyof Answers>(key: K, value: Answers[K]) => {
    onDraft({ ...draft, [key]: value })
    if (step < STEPS.length - 1) setTimeout(() => onStep(step + 1), 180)
  }
  const room = draft.room ?? "living"
  const canNext = [
    draft.room,
    draft.style,
    draft.palette,
    draft.lighting,
    draft.focus && draft.budget,
  ][step]

  return (
    <section className="flex flex-col gap-8">
      <div className="flex items-center gap-3">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => i <= step && onStep(i)}
            className={cn(
              "group flex items-center gap-2 font-mono text-[11px] tracking-wider uppercase transition-colors",
              i === step
                ? "text-foreground"
                : i < step
                  ? "text-muted-foreground hover:text-foreground"
                  : "text-muted-foreground/50"
            )}
          >
            <span
              className={cn(
                "h-px w-6 bg-current transition-all",
                i === step && "w-10"
              )}
            />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      <div key={step} className="rise-in flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="font-mono text-xs text-muted-foreground">
            {String(step + 1).padStart(2, "0")} /{" "}
            {String(STEPS.length).padStart(2, "0")}
          </p>
          <h2 className="font-heading text-4xl leading-none text-balance sm:text-5xl">
            {
              [
                "Which room are we dressing?",
                "What style speaks to you?",
                "Pick a palette to live with.",
                "How should it feel when you walk in?",
                "What will you use it for most?",
              ][step]
            }
          </h2>
        </header>

        {step === 0 && (
          <ToggleGroup
            type="single"
            value={draft.room ?? ""}
            onValueChange={(v) => v && pick("room", v as RoomType)}
            className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
            spacing={3}
          >
            {ROOM_OPTIONS.map((r) => (
              <ToggleGroupItem
                key={r.value}
                value={r.value}
                variant="outline"
                className={cn(choice, "w-full")}
              >
                <div className="mb-1 h-16 w-full">
                  <SpriteIcon symbol={r.icon} className="size-full" />
                </div>
                <span className="font-heading text-xl leading-tight">
                  {r.label}
                </span>
                <span className="text-xs text-muted-foreground">{r.blurb}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}

        {step === 1 && (
          <ToggleGroup
            type="single"
            value={draft.style ?? ""}
            onValueChange={(v) => v && pick("style", v as Style)}
            className="grid w-full grid-cols-2 gap-3 md:grid-cols-3"
            spacing={3}
          >
            {STYLE_OPTIONS.map((s) => (
              <ToggleGroupItem
                key={s.value}
                value={s.value}
                variant="outline"
                className={cn(choice, "w-full flex-row items-center gap-3")}
              >
                <SpriteIcon
                  symbol={STYLE_ICON[s.value]}
                  className="size-14 shrink-0"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="font-heading text-2xl leading-none">
                    {s.label}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {s.blurb}
                  </span>
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}

        {step === 2 && (
          <ToggleGroup
            type="single"
            value={draft.palette ?? ""}
            onValueChange={(v) => v && pick("palette", v)}
            className="grid w-full grid-cols-2 gap-3 md:grid-cols-3"
            spacing={3}
          >
            {Object.entries(PALETTES).map(([id, p]) => (
              <ToggleGroupItem
                key={id}
                value={id}
                variant="outline"
                className={cn(choice, "w-full")}
              >
                <div
                  className="relative mb-2 flex h-20 w-full items-end justify-center overflow-hidden rounded-lg"
                  style={{ background: p.colors.wall }}
                >
                  <div
                    className="absolute inset-x-0 bottom-0 h-5"
                    style={{ background: p.colors.floor }}
                  />
                  <div className="relative h-16 w-28">
                    <SpriteIcon
                      symbol={
                        room === "bedroom" ? "bedSingle-z" : "loungeSofa-z"
                      }
                      className="size-full"
                      style={paletteStyle(p.colors)}
                    />
                  </div>
                </div>
                <span className="font-heading text-2xl leading-none">
                  {p.label}
                </span>
                <span className="flex gap-1">
                  {Object.values(p.colors)
                    .slice(0, 5)
                    .map((c, i) => (
                      <span
                        key={i}
                        className="size-3 rounded-full ring-1 ring-foreground/10"
                        style={{ background: c }}
                      />
                    ))}
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}

        {step === 3 && (
          <ToggleGroup
            type="single"
            value={draft.lighting ?? ""}
            onValueChange={(v) => v && pick("lighting", v as Lighting)}
            className="grid w-full grid-cols-2 gap-3 lg:grid-cols-4"
            spacing={3}
          >
            {LIGHTING_OPTIONS.map((l) => (
              <ToggleGroupItem
                key={l.value}
                value={l.value}
                variant="outline"
                className={cn(choice, "w-full")}
              >
                <span
                  className="mb-2 h-20 w-full rounded-lg"
                  style={{ background: MOOD_GRADIENT[l.value] }}
                />
                <span className="font-heading text-2xl leading-none">
                  {l.label}
                </span>
                <span className="text-xs text-muted-foreground">{l.blurb}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}

        {step === 4 && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <Label className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                Main use
              </Label>
              <ToggleGroup
                type="single"
                variant="outline"
                value={draft.focus ?? ""}
                onValueChange={(v) => v && set("focus", v)}
                className="flex flex-wrap"
              >
                {FOCUS_OPTIONS[room].map((f) => (
                  <ToggleGroupItem
                    key={f.value}
                    value={f.value}
                    className="data-[state=on]:bg-accent"
                  >
                    {f.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="flex flex-col gap-2">
              <Label className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                Budget
              </Label>
              <ToggleGroup
                type="single"
                variant="outline"
                value={draft.budget ?? ""}
                onValueChange={(v) =>
                  v && set("budget", v as Answers["budget"])
                }
                className="flex flex-wrap"
              >
                {BUDGET_OPTIONS.map((b) => (
                  <ToggleGroupItem
                    key={b.value}
                    value={b.value}
                    className="data-[state=on]:bg-accent"
                  >
                    {b.label}
                    <span className="text-muted-foreground">· {b.blurb}</span>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="flex max-w-xl flex-col gap-2">
              <Label
                htmlFor="notes"
                className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase"
              >
                Anything else? <span className="normal-case">(optional)</span>
              </Label>
              <Textarea
                id="notes"
                value={draft.notes ?? ""}
                onChange={(e) => set("notes", e.target.value)}
                placeholder="We have a dog, love vinyl records, and want lots of plants…"
                maxLength={400}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          onClick={() => onStep(step - 1)}
          disabled={step === 0}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          Back
        </Button>
        {step < STEPS.length - 1 ? (
          <Button
            variant="outline"
            onClick={() => onStep(step + 1)}
            disabled={!canNext}
          >
            Next
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        ) : (
          <Button size="lg" onClick={onSubmit} disabled={!canNext || busy}>
            {busy ? (
              <Loader2Icon data-icon="inline-start" className="animate-spin" />
            ) : (
              <WandSparklesIcon data-icon="inline-start" />
            )}
            Compose my room
          </Button>
        )}
      </div>
    </section>
  )
}

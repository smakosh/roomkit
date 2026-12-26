"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DECISION_MODELS,
  EMBEDDING_MODELS,
  INSTANT_MODELS,
  TEXT_MODELS,
  type EngineMode,
} from "@/lib/options"
import { cn } from "@/lib/utils"

export interface EngineState {
  mode: EngineMode
  instantModel: string
  textModel: string
  embeddingModel: string
  decisionModel: string
}

export const DEFAULT_ENGINE: EngineState = {
  mode: "instant",
  instantModel: INSTANT_MODELS[0].id,
  textModel: TEXT_MODELS[0].id,
  embeddingModel: EMBEDDING_MODELS[0].id,
  decisionModel: DECISION_MODELS[0].id,
}

const ENGINES = {
  instant: {
    label: "Instant",
    blurb: "Scores the whole catalog in your room's size. Under a second.",
    models: INSTANT_MODELS,
    key: "instantModel",
  },
  llm: {
    label: "Designer",
    blurb: "A language model reads the buying guides, then picks. 15 to 60 s.",
    models: TEXT_MODELS,
    key: "textModel",
  },
  embedding: {
    label: "Closest match",
    blurb: "Compares your brief with every product by meaning. A few seconds.",
    models: EMBEDDING_MODELS,
    key: "embeddingModel",
  },
  decision: {
    label: "Odds",
    blurb: "Asks yes or no per piece and keeps the likeliest. A few seconds.",
    models: DECISION_MODELS,
    key: "decisionModel",
  },
} as const satisfies Record<
  EngineMode,
  {
    label: string
    blurb: string
    models: readonly { id: string; label: string; note: string }[]
    key: keyof Omit<EngineState, "mode">
  }
>

export const engineName = (mode: EngineMode) => ENGINES[mode].label
export const engineModel = (state: EngineState) =>
  state[ENGINES[state.mode].key]

export function EnginePicker({
  value,
  onChange,
}: {
  value: EngineState
  onChange: (next: EngineState) => void
}) {
  const engine = ENGINES[value.mode]
  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label="Who picks the furniture"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {(Object.keys(ENGINES) as EngineMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={mode === value.mode}
            onClick={() => onChange({ ...value, mode })}
            className={cn(
              "rounded-xl border-[1.5px] px-3 py-2.5 text-left text-sm font-bold transition-colors",
              mode === value.mode
                ? "border-foreground bg-sun text-[#111]"
                : "border-border hover:border-foreground"
            )}
          >
            {ENGINES[mode].label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-52 flex-1 text-sm text-muted-foreground">
          {engine.blurb}
        </p>
        {engine.models.length > 1 && (
          <Select
            value={engineModel(value)}
            onValueChange={(model) =>
              onChange({ ...value, [engine.key]: model })
            }
          >
            <SelectTrigger className="w-60" aria-label="Model">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {engine.models.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.label}
                  <span className="ml-auto pl-2 text-xs text-muted-foreground">
                    {m.note}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </div>
  )
}

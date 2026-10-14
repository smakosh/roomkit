"use client"

import {
  BrainCircuitIcon,
  SparklesIcon,
  SplitIcon,
  ZapIcon,
} from "lucide-react"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  EMBEDDING_MODELS,
  INSTANT_MODELS,
  TEXT_MODELS,
  type EngineMode,
  DECISION_MODELS,
} from "@/lib/options"

export interface EngineState {
  mode: EngineMode
  instantModel: string
  textModel: string
  embeddingModel: string
  decisionModel: string
}

const ENGINES = {
  instant: {
    label: "Instant",
    icon: ZapIcon,
    models: INSTANT_MODELS,
    key: "instantModel",
    group: "Local scoring, no model call",
  },
  embedding: {
    label: "Embeddings",
    icon: BrainCircuitIcon,
    models: EMBEDDING_MODELS,
    key: "embeddingModel",
    group: "Embedding models via LLM Gateway",
  },
  llm: {
    label: "Flagship LLM",
    icon: SparklesIcon,
    models: TEXT_MODELS,
    key: "textModel",
    group: "Text models via LLM Gateway",
  },
  decision: {
    label: "Decisions",
    icon: SplitIcon,
    models: DECISION_MODELS,
    key: "decisionModel",
    group: "Decision models via LLM Gateway",
  },
} as const satisfies Record<
  EngineMode,
  {
    label: string
    icon: React.ComponentType
    models: readonly { id: string; label: string; note: string }[]
    key: keyof Omit<EngineState, "mode">
    group: string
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
    <div className="flex flex-wrap items-center gap-2">
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        spacing={0}
        value={value.mode}
        onValueChange={(mode) =>
          mode && onChange({ ...value, mode: mode as EngineMode })
        }
        aria-label="Recommendation engine"
      >
        {(Object.keys(ENGINES) as EngineMode[]).map((mode) => {
          const { label, icon: Icon } = ENGINES[mode]
          return (
            <ToggleGroupItem key={mode} value={mode} aria-label={label}>
              <Icon data-icon="inline-start" />
              {label}
            </ToggleGroupItem>
          )
        })}
      </ToggleGroup>
      <Select
        value={engineModel(value)}
        onValueChange={(model) => onChange({ ...value, [engine.key]: model })}
      >
        <SelectTrigger size="sm" className="w-52" aria-label="Model">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>{engine.group}</SelectLabel>
            {engine.models.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.label}
                <span className="ml-auto pl-2 font-mono text-[10px] text-muted-foreground">
                  {m.note}
                </span>
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}

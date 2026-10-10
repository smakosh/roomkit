"use client"

import { BrainCircuitIcon, SparklesIcon } from "lucide-react"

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
import { EMBEDDING_MODELS, TEXT_MODELS, type EngineMode } from "@/lib/options"

export interface EngineState {
  mode: EngineMode
  textModel: string
  embeddingModel: string
}

export function EnginePicker({
  value,
  onChange,
}: {
  value: EngineState
  onChange: (next: EngineState) => void
}) {
  const models = value.mode === "llm" ? TEXT_MODELS : EMBEDDING_MODELS
  const current = value.mode === "llm" ? value.textModel : value.embeddingModel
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
        <ToggleGroupItem value="embedding" aria-label="Embedding search">
          <BrainCircuitIcon data-icon="inline-start" />
          Embeddings
        </ToggleGroupItem>
        <ToggleGroupItem value="llm" aria-label="Flagship model">
          <SparklesIcon data-icon="inline-start" />
          Flagship LLM
        </ToggleGroupItem>
      </ToggleGroup>
      <Select
        value={current}
        onValueChange={(model) =>
          onChange(
            value.mode === "llm"
              ? { ...value, textModel: model }
              : { ...value, embeddingModel: model }
          )
        }
      >
        <SelectTrigger size="sm" className="w-52" aria-label="Model">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>
              {value.mode === "llm"
                ? "Text models via LLM Gateway"
                : "Embedding models via LLM Gateway"}
            </SelectLabel>
            {models.map((m) => (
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

"use client"

import * as React from "react"
import Image from "next/image"
import { CameraIcon, DownloadIcon, ImageIcon, Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { IMAGE_MODELS } from "@/lib/options"
import { rasterizeScene } from "@/lib/rasterize"
import type { Answers, Design, Finish } from "@/lib/types"

export interface PhotoResult {
  id: string
  model: string
  image: string
  ms: number
  prompt: string
  withReference: boolean
}

export function PhotoPanel({
  answers,
  design,
  finish,
  sceneRef,
  results,
  onResult,
}: {
  answers: Answers
  design: Design
  finish?: Finish
  sceneRef: React.RefObject<SVGSVGElement | null>
  results: PhotoResult[]
  onResult: (r: PhotoResult) => void
}) {
  const [model, setModel] = React.useState<string>(IMAGE_MODELS[0].id)
  const [reference, setReference] = React.useState<"sketch" | "prompt">(
    "sketch"
  )
  const [busy, setBusy] = React.useState(false)
  const [elapsed, setElapsed] = React.useState(0)
  const [selected, setSelected] = React.useState<string | null>(null)
  const meta = IMAGE_MODELS.find((m) => m.id === model)!
  const useReference = reference === "sketch" && meta.reference
  const shown = results.find((r) => r.id === selected) ?? results[0]

  React.useEffect(() => {
    if (!busy) return
    const started = Date.now()
    const t = setInterval(() => setElapsed((Date.now() - started) / 1000), 100)
    return () => clearInterval(t)
  }, [busy])

  async function generate() {
    setBusy(true)
    setElapsed(0)
    try {
      const sketch =
        useReference && sceneRef.current
          ? await rasterizeScene(sceneRef.current)
          : undefined
      const res = await fetch("/api/render", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          answers,
          design,
          finish,
          model,
          reference: sketch,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Image generation failed")
      const result = {
        id: crypto.randomUUID(),
        model,
        image: data.image,
        ms: data.ms,
        prompt: data.prompt,
        withReference: Boolean(sketch),
      }
      onResult(result)
      setSelected(result.id)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Image generation failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="font-heading text-2xl font-normal">
            Photo render
          </CardTitle>
          <CardDescription>
            Turn the composed room into a photograph with an image model. The
            sketch option sends the sprite scene as a layout reference.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
              Image model
            </Label>
            <Select value={model} onValueChange={setModel}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {IMAGE_MODELS.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
              Composition
            </Label>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              spacing={0}
              value={useReference ? "sketch" : "prompt"}
              onValueChange={(v) => v && setReference(v as "sketch" | "prompt")}
            >
              <ToggleGroupItem value="sketch" disabled={!meta.reference}>
                Follow sprite layout
              </ToggleGroupItem>
              <ToggleGroupItem value="prompt">Prompt only</ToggleGroupItem>
            </ToggleGroup>
            {!meta.reference && (
              <p className="text-xs text-muted-foreground">
                This model takes text only.
              </p>
            )}
          </div>
          <Button size="lg" onClick={generate} disabled={busy}>
            {busy ? (
              <Loader2Icon data-icon="inline-start" className="animate-spin" />
            ) : (
              <CameraIcon data-icon="inline-start" />
            )}
            {busy ? `Rendering… ${elapsed.toFixed(1)}s` : "Render photo"}
          </Button>
          {results.length > 0 && (
            <div className="flex flex-col gap-2">
              <Label className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                Renders
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {results.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelected(r.id)}
                    className="overflow-hidden rounded-md ring-1 ring-foreground/10 data-[on=true]:ring-2 data-[on=true]:ring-ring"
                    data-on={shown?.id === r.id}
                    title={r.model}
                  >
                    <Image
                      src={r.image}
                      alt={`Render by ${r.model}`}
                      width={240}
                      height={160}
                      unoptimized
                      className="aspect-[3/2] w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <div className="relative overflow-hidden rounded-2xl bg-muted ring-1 ring-foreground/10">
          {busy ? (
            <Skeleton className="aspect-[3/2] w-full rounded-none" />
          ) : shown ? (
            <Image
              src={shown.image}
              width={1536}
              height={1024}
              unoptimized
              alt={`${design.title} rendered by ${shown.model}`}
              className="aspect-[3/2] w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[3/2] w-full flex-col items-center justify-center gap-2 text-muted-foreground">
              <ImageIcon className="size-8" />
              <p className="text-sm">
                Pick a model and render the room as a photo.
              </p>
            </div>
          )}
        </div>
        {shown && !busy && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              {IMAGE_MODELS.find((m) => m.id === shown.model)?.label ??
                shown.model}
            </Badge>
            <Badge variant="outline">{(shown.ms / 1000).toFixed(1)}s</Badge>
            <Badge variant="outline">
              {shown.withReference ? "Sprite layout reference" : "Prompt only"}
            </Badge>
            <Button variant="ghost" size="sm" className="ml-auto" asChild>
              <a
                href={shown.image}
                download={`${design.title.replace(/\s+/g, "-").toLowerCase()}.png`}
              >
                <DownloadIcon data-icon="inline-start" />
                Download
              </a>
            </Button>
          </div>
        )}
        {shown && !busy && (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer font-mono tracking-wider uppercase">
              Prompt
            </summary>
            <pre className="mt-2 font-mono text-[11px] whitespace-pre-wrap">
              {shown.prompt}
            </pre>
          </details>
        )}
      </div>
    </div>
  )
}

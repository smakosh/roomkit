"use client"

import * as React from "react"
import {
  ArrowUpIcon,
  CheckIcon,
  Loader2Icon,
  MicIcon,
  SquareIcon,
  XIcon,
} from "lucide-react"

import { useRecorder } from "@/hooks/use-recorder"
import { registerProducts } from "@/lib/catalog"
import type { RoomEdit } from "@/lib/edit"
import type { Quarter } from "@/lib/scene"
import { cn } from "@/lib/utils"
import {
  applyVoiceAction,
  describeScene,
  type Outcome,
  type VoiceResponse,
} from "@/lib/voice"

interface Turn {
  said: string
  reply: string
  outcomes: Outcome[]
}

const HINTS = [
  "Move the sofa to the left wall",
  "Paint the walls sage green",
  "Add a tall plant in the corner",
  "Swap the lamp for a paper one",
  "Lay a herringbone floor",
]

export function AskBar({
  read,
  quarter,
  onEdit,
  onUndo,
  className,
}: {
  read: () => RoomEdit | null
  quarter: Quarter
  onEdit: (next: RoomEdit) => void
  onUndo: () => RoomEdit | null
  className?: string
}) {
  const [draft, setDraft] = React.useState("")
  const [thinking, setThinking] = React.useState(false)
  const [turn, setTurn] = React.useState<Turn | null>(null)
  const [hint, setHint] = React.useState(0)
  const history = React.useRef<{ said: string; did: string }[]>([])
  React.useEffect(() => {
    const t = setInterval(() => setHint((h) => (h + 1) % HINTS.length), 4200)
    return () => clearInterval(t)
  }, [])

  const run = async (input: { text?: string; audio?: string }) => {
    const seen = read()
    if (!seen) return
    setThinking(true)
    setTurn(null)
    try {
      const { scene, keys } = describeScene(seen, quarter)
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...input,
          scene,
          history: history.current.slice(-6),
        }),
      })
      const data = (await res.json()) as VoiceResponse & { error?: string }
      if (!res.ok) throw new Error(data.error ?? "That didn’t work. Try again.")
      registerProducts(data.products)
      let from = read()
      if (!from) return
      let next = from
      const outcomes: Outcome[] = []
      for (const action of data.actions) {
        if (action.type === "undo") {
          if (next !== from) {
            next = from
            outcomes.push({ ok: true, text: "Left that out again" })
            continue
          }
          const back = onUndo()
          if (back) from = next = back
          outcomes.push({
            ok: Boolean(back),
            text: back ? "Went one step back" : "There is nothing to undo",
          })
          continue
        }
        const step = applyVoiceAction(next, action, data.products, keys)
        next = step.edit
        outcomes.push(step.outcome)
      }
      if (next !== from && outcomes.some((o) => o.ok)) onEdit(next)
      history.current.push({
        said: data.transcript.slice(0, 400),
        did: outcomes
          .map((o) => o.text)
          .join("; ")
          .slice(0, 1200),
      })
      setTurn({ said: data.transcript, reply: data.reply, outcomes })
    } catch (error) {
      setTurn({
        said: input.text ?? "",
        reply: error instanceof Error ? error.message : "That didn’t work.",
        outcomes: [],
      })
    } finally {
      setThinking(false)
    }
  }

  const recorder = useRecorder({
    onClip: (audio) => void run({ audio }),
    onError: (message) => setTurn({ said: "", reply: message, outcomes: [] }),
  })

  return (
    <div className={cn("flex w-full max-w-xl flex-col gap-2", className)}>
      {turn && (
        <div
          role="status"
          className="rise-in frame relative max-w-full self-start px-4 py-3 text-sm"
        >
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setTurn(null)}
            className="absolute -top-2.5 -right-2.5 grid size-6 place-items-center rounded-full border-[1.5px] border-foreground bg-background"
          >
            <XIcon className="size-3.5" />
          </button>
          <p className="font-bold">{turn.reply}</p>
          {turn.outcomes.length > 0 && (
            <ul className="scroll-slim mt-1.5 flex max-h-32 flex-col gap-0.5 overflow-y-auto text-xs text-muted-foreground">
              {turn.outcomes.map((o, i) => (
                <li key={i} className="flex items-center gap-1.5">
                  {o.ok ? (
                    <CheckIcon className="size-3.5 shrink-0 text-good" />
                  ) : (
                    <XIcon className="size-3.5 shrink-0 text-destructive" />
                  )}
                  {o.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const text = draft.trim()
          if (!text || thinking) return
          setDraft("")
          void run({ text })
        }}
        className="flex items-center gap-1.5 rounded-full border-[1.5px] border-foreground bg-background p-1.5"
      >
        <button
          type="button"
          aria-label={recorder.listening ? "Stop and send" : "Say it"}
          aria-pressed={recorder.listening}
          disabled={thinking}
          onClick={() =>
            recorder.listening ? recorder.stop() : void recorder.start()
          }
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full bg-sun text-[#111] transition-transform active:scale-95 disabled:opacity-60",
            recorder.listening && "pulse-ring"
          )}
        >
          {thinking ? (
            <Loader2Icon className="size-4.5 animate-spin" />
          ) : recorder.listening ? (
            <SquareIcon className="size-4 fill-current" />
          ) : (
            <MicIcon className="size-4.5" />
          )}
        </button>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            recorder.listening
              ? "Listening"
              : thinking
                ? "Moving things around"
                : HINTS[hint]
          }
          aria-label="Ask for a change"
          maxLength={400}
          className="h-10 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          aria-label="Send"
          disabled={!draft.trim() || thinking}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background transition-opacity disabled:opacity-25"
        >
          <ArrowUpIcon className="size-4.5" />
        </button>
      </form>
    </div>
  )
}

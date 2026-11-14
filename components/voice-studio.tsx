"use client"

import * as React from "react"
import {
  ArrowUpIcon,
  CheckIcon,
  Loader2Icon,
  Maximize2Icon,
  MicIcon,
  Minimize2Icon,
  SquareIcon,
  Undo2Icon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react"

import { RoomScene, type Move } from "@/components/room-scene"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useRecorder } from "@/hooks/use-recorder"
import { registerProducts } from "@/lib/catalog"
import { loadProductSprites } from "@/lib/product-sprites"
import {
  applyVoiceAction,
  describeScene,
  type Outcome,
  type RoomEdit,
  type VoiceResponse,
} from "@/lib/voice"
import { cn } from "@/lib/utils"

interface Turn {
  id: number
  said: string
  reply: string
  outcomes: Outcome[]
}

function hintsFor(edit: RoomEdit) {
  const [first, second] = [
    ...new Set(
      describeScene(edit).scene.items.map((i) =>
        i.category.replace(/^lamp-(.+)$/, "$1-lamp").replace("-", " ")
      )
    ),
  ]
  return [
    "Paint the walls sage green",
    first && `Move the ${first} to the left wall`,
    "Add a tall plant in the corner",
    "Make the floor herringbone",
    (second ?? first) && `Turn the ${second ?? first} blue`,
    "Switch to night lighting",
  ].filter((h): h is string => Boolean(h))
}

export function VoiceStudio({
  edit,
  name,
  onEdit,
  onMove,
  onRotate,
  onClose,
}: {
  edit: RoomEdit
  name: string
  onEdit: (next: RoomEdit) => void
  onMove: (moves: Move[]) => void
  onRotate: (key: string) => void
  onClose: () => void
}) {
  const [turns, setTurns] = React.useState<Turn[]>([])
  const [thinking, setThinking] = React.useState(false)
  const [draft, setDraft] = React.useState("")
  const [spoken, setSpoken] = React.useState(true)
  const [full, setFull] = React.useState(false)
  const [undoable, setUndoable] = React.useState(0)
  const history = React.useRef<RoomEdit[]>([])
  const latest = React.useRef(edit)
  const turnId = React.useRef(0)
  const logRef = React.useRef<HTMLOListElement>(null)
  React.useEffect(() => {
    latest.current = edit
  }, [edit])

  const say = React.useCallback(
    (text: string) => {
      if (!spoken || !text || !("speechSynthesis" in window)) return
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text))
    },
    [spoken]
  )

  const undo = React.useCallback(() => {
    const previous = history.current.pop()
    setUndoable(history.current.length)
    if (!previous) return false
    latest.current = previous
    onEdit(previous)
    return true
  }, [onEdit])

  const push = (turn: Omit<Turn, "id">) =>
    setTurns((list) => [...list, { ...turn, id: ++turnId.current }].slice(-30))

  const run = async (input: { audio: string } | { text: string }) => {
    if (thinking) return
    setThinking(true)
    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...input,
          scene: describeScene(latest.current).scene,
          history: turns.slice(-4).map((t) => ({
            said: t.said.slice(0, 400),
            did: t.outcomes
              .map((o) => o.text)
              .join("; ")
              .slice(0, 1200),
          })),
        }),
      })
      const data = (await res.json()) as VoiceResponse & { error?: string }
      if (!res.ok) throw new Error(data.error ?? "Voice edit failed")
      registerProducts(data.products)
      await loadProductSprites(data.products)
      let next = latest.current
      let restore = next
      const steps: RoomEdit[] = []
      const outcomes: Outcome[] = []
      for (const action of data.actions) {
        if (action.type === "undo") {
          const local = steps.pop()
          const previous = local ?? history.current.pop()
          if (previous) {
            if (!local) restore = previous
            next = previous
          }
          outcomes.push({
            ok: Boolean(previous),
            text: previous ? "Undid the last change" : "Nothing to undo",
          })
          continue
        }
        const result = applyVoiceAction(next, action, data.products)
        if (result.edit !== next) steps.push(next)
        next = result.edit
        outcomes.push(result.outcome)
      }
      if (next !== restore) history.current.push(restore)
      history.current = history.current.slice(-30)
      setUndoable(history.current.length)
      if (next !== latest.current) {
        latest.current = next
        onEdit(next)
      }
      const failed = outcomes.filter((o) => !o.ok)
      const reply =
        failed.length && failed.length === outcomes.length
          ? `${failed[0].text}.`
          : data.reply
      push({ said: data.transcript || "…", reply, outcomes })
      say(reply)
    } catch (e) {
      push({
        said: "text" in input ? input.text : "…",
        reply: e instanceof Error ? e.message : "Voice edit failed",
        outcomes: [{ ok: false, text: "Nothing changed" }],
      })
    } finally {
      setThinking(false)
    }
  }
  const runRef = React.useRef(run)
  React.useEffect(() => {
    runRef.current = run
  })

  const { listening, start, stop, levelRef } = useRecorder({
    onClip: (audio) => runRef.current({ audio }),
    onError: (message) =>
      push({
        said: "…",
        reply: message,
        outcomes: [{ ok: false, text: "Nothing changed" }],
      }),
  })

  React.useEffect(() => {
    const { overflow } = document.body.style
    document.body.style.overflow = "hidden"
    const onFull = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener("fullscreenchange", onFull)
    onFull()
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener("fullscreenchange", onFull)
      window.speechSynthesis?.cancel()
      if (document.fullscreenElement) void document.exitFullscreen()
    }
  }, [])

  React.useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON"
    }
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose()
      if (e.code !== "Space" || e.repeat || typing(e)) return
      e.preventDefault()
      if (!thinking) void start()
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space" && !typing(e)) stop()
    }
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
    }
  }, [onClose, start, stop, thinking])

  React.useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [turns])

  const toggleFull = () =>
    document.fullscreenElement
      ? void document.exitFullscreen()
      : void document.documentElement.requestFullscreen?.().catch(() => {})

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return
    setDraft("")
    void run({ text })
  }

  const last = turns.at(-1)
  const status = listening
    ? "Listening…"
    : thinking
      ? "Rearranging…"
      : (last?.reply ?? "Tap the mic or hold Space, then say what to change.")

  return (
    <div
      className="paper fixed inset-0 z-50 flex flex-col bg-background"
      role="dialog"
      aria-modal="true"
      aria-label={`${name} voice studio`}
    >
      <header className="flex items-center gap-2 px-4 pt-4 sm:px-6">
        <div className="min-w-0">
          <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
            Voice studio · {name}
          </p>
          <h2 className="truncate font-heading text-2xl leading-tight sm:text-3xl">
            {edit.design.title}
          </h2>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={undo}
            disabled={!undoable || thinking}
          >
            <Undo2Icon data-icon="inline-start" />
            Undo
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={spoken ? "Mute spoken replies" : "Speak replies"}
            aria-pressed={spoken}
            onClick={() => setSpoken((v) => !v)}
          >
            {spoken ? <Volume2Icon /> : <VolumeXIcon />}
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={full ? "Leave full screen" : "Enter full screen"}
            onClick={toggleFull}
          >
            {full ? <Minimize2Icon /> : <Maximize2Icon />}
          </Button>
          <Button size="sm" onClick={onClose}>
            <XIcon data-icon="inline-start" />
            Done
          </Button>
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <RoomScene
          composition={edit.composition}
          palette={edit.design.palette}
          lighting={edit.design.lighting}
          finish={edit.finish}
          showMarkers={false}
          onMove={onMove}
          onRotate={onRotate}
          className="absolute inset-0 h-full w-full px-4 pb-2"
        />
        {turns.length > 0 && (
          <ol
            ref={logRef}
            aria-label="What changed"
            className="absolute top-4 right-4 hidden max-h-[calc(100%-2rem)] w-72 flex-col gap-2 overflow-y-auto lg:flex"
          >
            {turns.map((t) => (
              <li
                key={t.id}
                className="rise-in rounded-xl bg-card/90 p-3 text-sm shadow-sm ring-1 ring-foreground/10 backdrop-blur"
              >
                <p className="text-pretty">“{t.said}”</p>
                <ul className="mt-2 flex flex-col gap-1">
                  {t.outcomes.map((o, i) => (
                    <li
                      key={i}
                      className={cn(
                        "flex items-start gap-1.5 font-mono text-[11px] leading-snug",
                        o.ok ? "text-muted-foreground" : "text-destructive"
                      )}
                    >
                      {o.ok ? (
                        <CheckIcon className="mt-px size-3 shrink-0" />
                      ) : (
                        <XIcon className="mt-px size-3 shrink-0" />
                      )}
                      {o.text}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>

      <footer className="flex flex-col items-center gap-3 px-4 pb-5 sm:px-6">
        {!turns.length && !listening && !thinking && (
          <ul className="flex max-w-3xl flex-wrap justify-center gap-1.5">
            {hintsFor(edit).map((hint) => (
              <li key={hint}>
                <button
                  type="button"
                  onClick={() => void run({ text: hint })}
                  className="rounded-full bg-card/80 px-3 py-1 text-xs text-muted-foreground ring-1 ring-foreground/10 transition-colors hover:bg-card hover:text-foreground"
                >
                  “{hint}”
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex w-full max-w-2xl flex-wrap items-center gap-x-3 gap-y-2 rounded-[1.75rem] bg-card p-2 shadow-lg ring-1 ring-foreground/10 sm:flex-nowrap sm:rounded-full sm:pr-3">
          <span
            ref={levelRef}
            className={cn("voice-mic", listening && "voice-mic--live")}
          >
            <Button
              size="icon-lg"
              className="size-12 rounded-full"
              aria-label={listening ? "Stop and send" : "Talk to the room"}
              aria-pressed={listening}
              disabled={thinking}
              onClick={() => (listening ? stop() : void start())}
            >
              {thinking ? (
                <Loader2Icon className="size-5 animate-spin" />
              ) : listening ? (
                <SquareIcon className="size-4 fill-current" />
              ) : (
                <MicIcon className="size-5" />
              )}
            </Button>
          </span>
          <div className="min-w-0 flex-1">
            <p
              aria-live="polite"
              className={cn(
                "truncate text-sm",
                !last && !listening && !thinking && "text-muted-foreground"
              )}
            >
              {status}
            </p>
            {last && !listening && !thinking && (
              <p className="truncate font-mono text-[11px] text-muted-foreground">
                You said “{last.said}”
              </p>
            )}
          </div>
          <form
            onSubmit={submit}
            className="flex w-full items-center gap-1.5 sm:w-auto"
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="or type it"
              aria-label="Type a change"
              maxLength={400}
              className="h-9 flex-1 rounded-full sm:w-44 sm:flex-none"
            />
            <Button
              type="submit"
              size="icon-sm"
              variant="outline"
              className="rounded-full"
              aria-label="Send"
              disabled={!draft.trim() || thinking}
            >
              <ArrowUpIcon />
            </Button>
          </form>
        </div>
      </footer>
    </div>
  )
}

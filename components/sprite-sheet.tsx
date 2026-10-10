"use client"

import * as React from "react"
import { RotateCcwIcon, TriangleAlertIcon } from "lucide-react"

import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { SPRITE_VERSION } from "@/lib/sprite-version"

const SpriteContext = React.createContext(false)

export function SpriteSheet({ children }: { children: React.ReactNode }) {
  const [markup, setMarkup] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [attempt, setAttempt] = React.useState(0)

  React.useEffect(() => {
    const controller = new AbortController()
    fetch(`/room-sprite.svg?v=${SPRITE_VERSION}`, {
      signal: controller.signal,
      cache: attempt > 0 ? "no-store" : "default",
    })
      .then((r) => {
        if (!r.ok) throw new Error(`Sprite request failed (${r.status})`)
        return r.text()
      })
      .then((text) => {
        if (!text.includes('id="room-sprite"'))
          throw new Error("Sprite file is not a valid sprite sheet")
        setMarkup(text)
        setError(null)
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return
        setError(
          e instanceof Error ? e.message : "Could not load the furniture sprite"
        )
      })
    return () => controller.abort()
  }, [attempt])

  return (
    <SpriteContext.Provider value={markup !== null}>
      {error && !markup && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-lg"
        >
          <Alert variant="destructive" className="shadow-lg">
            <TriangleAlertIcon />
            <AlertTitle>Furniture sprite didn&apos;t load</AlertTitle>
            <AlertDescription>
              {error}. Room scenes and product thumbnails need it.
            </AlertDescription>
            <AlertAction>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAttempt((n) => n + 1)}
              >
                <RotateCcwIcon data-icon="inline-start" />
                Retry
              </Button>
            </AlertAction>
          </Alert>
        </div>
      )}
      {markup && (
        <div
          aria-hidden
          className="pointer-events-none absolute size-0 overflow-hidden"
          dangerouslySetInnerHTML={{ __html: markup }}
        />
      )}
      {children}
    </SpriteContext.Provider>
  )
}

export const useSpriteReady = () => React.useContext(SpriteContext)

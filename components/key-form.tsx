"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowRightIcon,
  ExternalLinkIcon,
  KeyRoundIcon,
  Loader2Icon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { removeKey, saveKey } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { KeyState } from "@/lib/server/gateway"

export interface LinkedKey {
  tail: string
  check: KeyState
}

const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" })

function Linked({ tail, check }: LinkedKey) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border-[1.5px] border-foreground p-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sun text-[#111]">
        <KeyRoundIcon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold">
          Ends in <span className="font-mono">{tail}</span>
        </p>
        <p
          className={
            check.state === "refused"
              ? "text-sm text-destructive"
              : "text-sm text-muted-foreground"
          }
        >
          {check.state === "ok"
            ? `${money(check.used)} used${check.limit ? ` of ${money(check.limit)}` : ""}`
            : check.state === "refused"
              ? "LLM Gateway no longer accepts it"
              : "LLM Gateway didn’t answer just now"}
        </p>
      </div>
      <form action={removeKey}>
        <Button
          type="submit"
          variant="ghost"
          size="icon-sm"
          aria-label="Remove the key"
          title="Remove the key"
        >
          <Trash2Icon />
        </Button>
      </form>
    </div>
  )
}

export function KeyForm({
  linked,
  next,
}: {
  linked: LinkedKey | null
  next: string
}) {
  const router = useRouter()
  const [error, setError] = React.useState<string | null>(null)
  const [pending, start] = React.useTransition()
  return (
    <div className="flex flex-col gap-6">
      {linked && <Linked {...linked} />}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          setError(null)
          start(async () => {
            const result = await saveKey(String(form.get("key") ?? "")).catch(
              () => ({ error: "That didn’t work. Try again." })
            )
            if (result.error) return setError(result.error)
            toast.success("Key saved")
            router.push(next)
          })
        }}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="key">
            {linked ? "Use another key" : "LLM Gateway key"}
          </Label>
          <Input
            id="key"
            name="key"
            type="password"
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="llmgtwy_…"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "key-error" : undefined}
            className="font-mono"
          />
        </div>
        {error && (
          <p id="key-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={pending}>
          {pending && (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          )}
          {linked ? "Replace the key" : "Save and start building"}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
        {linked ? (
          <Button asChild variant="outline" size="lg">
            <Link href={next}>Keep it and open the studio</Link>
          </Button>
        ) : (
          <Button asChild variant="outline" size="lg">
            <a
              href="https://llmgateway.io/signup"
              target="_blank"
              rel="noreferrer"
            >
              Get a key at llmgateway.io
              <ExternalLinkIcon data-icon="inline-end" />
            </a>
          </Button>
        )}
      </form>
      <ul className="flex flex-col gap-2 border-t border-border pt-5 text-sm text-muted-foreground">
        <li>You pay LLM Gateway for what you use. You can cap it there.</li>
        <li>Your key is stored encrypted and never sent back to a browser.</li>
        <li>Remove it here whenever you like. Your homes stay.</li>
      </ul>
    </div>
  )
}

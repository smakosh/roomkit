"use client"

import { useActionState } from "react"
import { ArrowRightIcon, BoxesIcon, Loader2Icon, LockIcon } from "lucide-react"

import { unlock, type UnlockState } from "@/app/actions"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function PasswordGate() {
  const [state, action, pending] = useActionState<UnlockState, FormData>(
    unlock,
    {}
  )
  return (
    <main className="paper flex min-h-svh items-center justify-center p-4">
      <Card className="rise-in w-full max-w-sm">
        <CardHeader>
          <div className="mb-2 flex items-center gap-2">
            <BoxesIcon className="size-5" />
            <span className="font-heading text-2xl leading-none">Roomkit</span>
          </div>
          <CardTitle className="font-heading text-3xl font-normal">
            Private preview
          </CardTitle>
          <CardDescription>Enter the password to try it out.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={action} className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                autoFocus
                required
                aria-invalid={Boolean(state.error) || undefined}
                aria-describedby={state.error ? "password-error" : undefined}
              />
              {state.error && (
                <p id="password-error" className="text-sm text-destructive">
                  {state.error}
                </p>
              )}
            </div>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <Loader2Icon
                  data-icon="inline-start"
                  className="animate-spin"
                />
              ) : (
                <LockIcon data-icon="inline-start" />
              )}
              Unlock
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}

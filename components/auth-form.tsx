"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile"
import { ArrowRightIcon, Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authClient } from "@/lib/auth-client"
import { safePath } from "@/lib/site"

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

const subscribe = () => () => {}
const useWanted = () =>
  new URLSearchParams(
    React.useSyncExternalStore(
      subscribe,
      () => window.location.search,
      () => ""
    )
  ).get("next")

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter()
  const wanted = useWanted()
  const { data: session } = authClient.useSession()
  const leaving = React.useRef(false)
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [captcha, setCaptcha] = React.useState<string | null>(null)
  const turnstile = React.useRef<TurnstileInstance | null>(null)
  const signup = mode === "signup"

  React.useEffect(() => {
    if (!session || leaving.current) return
    leaving.current = true
    router.replace(safePath(wanted))
  }, [session, router, wanted])

  const resetCaptcha = () => {
    setCaptcha(null)
    turnstile.current?.reset()
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    if (SITE_KEY && !captcha) {
      setError("Complete the bot check first.")
      return
    }
    const form = new FormData(e.currentTarget)
    const email = String(form.get("email") ?? "").trim()
    const password = String(form.get("password") ?? "")
    const name = String(form.get("name") ?? "").trim()
    setPending(true)
    leaving.current = true
    const token = captcha
    const fetchOptions = token
      ? { headers: { "x-captcha-response": token } }
      : undefined
    if (token) setCaptcha(null)
    const result = signup
      ? await authClient.signUp.email({
          email,
          password,
          name: name || email.split("@")[0],
          fetchOptions,
        })
      : await authClient.signIn.email({ email, password, fetchOptions })
    setPending(false)
    if (result.error) {
      leaving.current = false
      if (token) resetCaptcha()
      setError(result.error.message ?? "Something went wrong. Try again.")
      return
    }
    toast.success(signup ? "Welcome to Roomkit" : "Welcome back")
    router.push(safePath(wanted, signup ? "/key" : "/"))
    router.refresh()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {signup && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" autoComplete="name" placeholder="Ada" />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={signup ? "new-password" : "current-password"}
          minLength={signup ? 10 : undefined}
          required
          placeholder={signup ? "At least 10 characters" : "••••••••••"}
        />
      </div>
      {SITE_KEY && (
        <Turnstile
          ref={turnstile}
          siteKey={SITE_KEY}
          onSuccess={setCaptcha}
          onExpire={resetCaptcha}
          onError={() => setCaptcha(null)}
          options={{ size: "flexible", theme: "light" }}
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending} size="lg">
        {pending ? (
          <Loader2Icon data-icon="inline-start" className="animate-spin" />
        ) : null}
        {signup ? "Create account" : "Sign in"}
        <ArrowRightIcon data-icon="inline-end" />
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {signup ? "Already have an account? " : "New to Roomkit? "}
        <Link
          href={`${signup ? "/login" : "/signup"}${wanted ? `?next=${encodeURIComponent(wanted)}` : ""}`}
          className="text-foreground underline underline-offset-4"
        >
          {signup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  )
}

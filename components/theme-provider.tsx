"use client"

import * as React from "react"

export type Theme = "light" | "dark" | "system"

interface ThemeContextValue {
  theme: Theme
  resolvedTheme: "light" | "dark"
  setTheme: (theme: Theme) => void
}

const ThemeContext = React.createContext<ThemeContextValue>({
  theme: "light",
  resolvedTheme: "light",
  setTheme: () => {},
})

export const THEME_COOKIE = "theme"
const MEDIA = "(prefers-color-scheme: dark)"
const isTheme = (v: unknown): v is Theme =>
  v === "light" || v === "dark" || v === "system"

const systemTheme = () =>
  typeof window !== "undefined" && window.matchMedia(MEDIA).matches
    ? "dark"
    : "light"

function apply(resolved: "light" | "dark") {
  const root = document.documentElement
  root.classList.toggle("dark", resolved === "dark")
  root.style.colorScheme = resolved
}

const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  const mq = window.matchMedia(MEDIA)
  mq.addEventListener("change", fn)
  return () => {
    listeners.delete(fn)
    mq.removeEventListener("change", fn)
  }
}
const readCookie = (): Theme | null => {
  const m = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`))
  const v = m ? decodeURIComponent(m[1]) : null
  return isTheme(v) ? v : null
}

function ThemeProvider({
  children,
  defaultTheme = "system",
  enableSystem = true,
  initialTheme = null,
}: {
  children: React.ReactNode
  defaultTheme?: Theme
  enableSystem?: boolean
  initialTheme?: Theme | null
}) {
  const stored = React.useSyncExternalStore(
    subscribe,
    readCookie,
    () => initialTheme
  )
  const system = React.useSyncExternalStore(
    subscribe,
    systemTheme,
    () => "light" as const
  )
  const theme: Theme =
    stored && !(stored === "system" && !enableSystem) ? stored : defaultTheme
  const resolvedTheme =
    theme === "system" ? (enableSystem ? system : "light") : theme

  React.useEffect(() => {
    apply(resolvedTheme)
  }, [resolvedTheme])

  const setTheme = React.useCallback(
    (next: Theme) => {
      const value = next === "system" && !enableSystem ? defaultTheme : next
      document.cookie = `${THEME_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`
      for (const fn of listeners) fn()
    },
    [defaultTheme, enableSystem]
  )

  const value = React.useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme]
  )

  return (
    <ThemeContext.Provider value={value}>
      <ThemeHotkey />
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => React.useContext(ThemeContext)

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  )
}

function ThemeHotkey() {
  const { resolvedTheme, setTheme } = useTheme()

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key.toLowerCase() !== "d") return
      if (isTypingTarget(event.target)) return
      setTheme(resolvedTheme === "dark" ? "light" : "dark")
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [resolvedTheme, setTheme])

  return null
}

export { ThemeProvider }

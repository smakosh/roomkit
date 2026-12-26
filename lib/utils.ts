import type { WheelEvent } from "react"

export { cn } from "cn"

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)

export const scrollPast = (e: WheelEvent) => {
  if (!e.ctrlKey && !e.metaKey) e.stopPropagation()
}

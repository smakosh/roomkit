import type { WheelEvent } from "react"

export { cn } from "cn"

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)

export const scrollPast = (e: WheelEvent) => {
  if (!e.ctrlKey && !e.metaKey) e.stopPropagation()
}

// Safari only copies during the tap itself, so a text that is still on its way goes in as a promise.
export async function copied(text: string | Promise<string>) {
  try {
    if (typeof text === "string") await navigator.clipboard.writeText(text)
    else {
      const blob = text.then((t) => new Blob([t], { type: "text/plain" }))
      const item = new ClipboardItem({ "text/plain": blob })
      await navigator.clipboard.write([item])
    }
    return true
  } catch {
    return false
  }
}

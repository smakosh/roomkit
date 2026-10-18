"use client"

import * as React from "react"

import { DEFAULT_COUNTRY } from "@/lib/countries"
import type { LocalizedProduct } from "@/lib/types"

const cache = new Map<string, LocalizedProduct>()
const listeners = new Set<() => void>()
const inflight = new Set<string>()
let version = 0

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
const notify = () => {
  version++
  for (const fn of listeners) fn()
}

function request(country: string, ids: string[]) {
  const missing = ids.filter(
    (id) => !cache.has(`${country}:${id}`) && !inflight.has(`${country}:${id}`)
  )
  if (!missing.length) return
  for (const id of missing) inflight.add(`${country}:${id}`)
  fetch("/api/localize", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ country, ids: missing }),
  })
    .then((r) => (r.ok ? r.json() : {}))
    .then((data: Record<string, LocalizedProduct>) => {
      for (const [id, v] of Object.entries(data))
        cache.set(`${country}:${id}`, v)
    })
    .catch(() => {})
    .finally(() => {
      for (const id of missing) inflight.delete(`${country}:${id}`)
      notify()
    })
}

export function useLocalized(country: string, ids: string[]) {
  const key = ids.join(",")
  React.useSyncExternalStore(
    subscribe,
    () => version,
    () => version
  )
  React.useEffect(() => {
    if (country === DEFAULT_COUNTRY || !ids.length) return
    request(country, ids)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, key])
  const get = React.useCallback(
    (id: string) =>
      country === DEFAULT_COUNTRY ? undefined : cache.get(`${country}:${id}`),
    [country]
  )
  return { get }
}

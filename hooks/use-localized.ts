"use client"

import * as React from "react"

import { DEFAULT_COUNTRY } from "@/lib/countries"
import { PRICES_AT_ONCE } from "@/lib/limits"
import type { LocalizedProduct } from "@/lib/types"

const RETRY_MS = 30_000
const cache = new Map<string, { data: LocalizedProduct; at: number }>()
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

const FAILED: LocalizedProduct = { available: false, error: true }

const stale = (key: string) => {
  const hit = cache.get(key)
  return !hit || (hit.data.error && Date.now() - hit.at > RETRY_MS)
}

function request(country: string, ids: string[]) {
  const missing = ids.filter(
    (id) => stale(`${country}:${id}`) && !inflight.has(`${country}:${id}`)
  )
  for (let i = 0; i < missing.length; i += PRICES_AT_ONCE)
    load(country, missing.slice(i, i + PRICES_AT_ONCE))
}

function load(country: string, missing: string[]) {
  for (const id of missing) inflight.add(`${country}:${id}`)
  const settle = (data: Record<string, LocalizedProduct>) => {
    const at = Date.now()
    for (const id of missing)
      cache.set(`${country}:${id}`, { data: data[id] ?? FAILED, at })
  }
  fetch("/api/localize", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ country, ids: missing }),
  })
    .then((r) =>
      r.ok ? r.json() : Promise.reject(new Error(String(r.status)))
    )
    .then((data: Record<string, LocalizedProduct>) => settle(data))
    .catch(() => settle({}))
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
      country === DEFAULT_COUNTRY
        ? undefined
        : cache.get(`${country}:${id}`)?.data,
    [country]
  )
  const retry = React.useCallback(() => {
    for (const id of ids) {
      const k = `${country}:${id}`
      if (cache.get(k)?.data.error) cache.delete(k)
    }
    request(country, ids)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, key])
  return { get, retry }
}

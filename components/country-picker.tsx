"use client"

import { GlobeIcon } from "lucide-react"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { COUNTRIES, countryOf } from "@/lib/countries"

export function CountryPicker({
  value,
  onChange,
  size = "sm",
}: {
  value: string
  onChange: (code: string) => void
  size?: "sm" | "default"
}) {
  const current = countryOf(value)
  return (
    <Select value={current.code} onValueChange={onChange}>
      <SelectTrigger
        size={size}
        aria-label="IKEA country"
        className="min-w-0 gap-1.5"
      >
        <GlobeIcon className="size-3.5 text-muted-foreground" />
        <SelectValue>
          <span className="hidden sm:inline">{current.label}</span>
          <span className="sm:hidden">{current.flag}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end" className="max-h-80">
        {COUNTRIES.map((c) => (
          <SelectItem key={c.code} value={c.code}>
            <span className="mr-1.5">{c.flag}</span>
            {c.label}
            <span className="ml-auto pl-3 font-mono text-[10px] text-muted-foreground">
              {c.currency}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

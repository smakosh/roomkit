import type { CSSProperties } from "react"

import type { Lighting, Palette } from "./types"

export const SCALE = 100
export const R2 = Math.SQRT1_2
export const COS30 = Math.cos(Math.PI / 6)

export function iso(x: number, y: number, z: number): [number, number] {
  return [R2 * (x - z) * SCALE, (0.5 * R2 * (x + z) - COS30 * y) * SCALE]
}

export const pts = (list: [number, number][]) =>
  list.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ")

export const LAMP_COLOR: Record<Lighting, string> = {
  daylight: "#fff3cf",
  golden: "#ffe2a6",
  evening: "#ffd27a",
  night: "#ffc768",
}

export function paletteStyle(
  palette: Palette,
  lighting: Lighting = "daylight"
): CSSProperties {
  return {
    "--wall": palette.wall,
    "--floor": palette.floor,
    "--wood": palette.wood,
    "--fabric": palette.fabric,
    "--accent": palette.accent,
    "--linen": palette.linen,
    "--trim": palette.trim,
    "--lamp": LAMP_COLOR[lighting],
  } as CSSProperties
}

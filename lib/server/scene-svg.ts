import "server-only"

import { SPRITES } from "@/lib/catalog"
import { finishParts, paletteInks } from "@/lib/finish"
import { iso, LAMP_COLOR, pts } from "@/lib/iso"
import { depthSort, FLOOR_Y, WALL_H, type Composition } from "@/lib/layout"
import { cloudflareContext } from "@/lib/server/cloudflare"
import type { Finish, Lighting, Palette } from "@/lib/types"

const AMBIENT: Record<Lighting, { color: string; opacity: number }> = {
  daylight: { color: "#fffaf0", opacity: 0 },
  golden: { color: "#f6c890", opacity: 0.32 },
  evening: { color: "#b98f72", opacity: 0.42 },
  night: { color: "#28324c", opacity: 0.62 },
}

const spriteCache = new Map<string, Promise<string>>()

// On Workers a request to our own origin would loop back through the network;
// the static assets binding serves the same files directly.
function fetchAsset(url: string) {
  const assets = cloudflareContext()?.env.ASSETS
  return assets ? assets.fetch(url) : fetch(url, { cache: "force-cache" })
}

async function fetchText(url: string) {
  let job = spriteCache.get(url)
  if (!job) {
    job = fetchAsset(url).then((r) => {
      if (!r.ok) throw new Error(`${url} → ${r.status}`)
      return r.text()
    })
    job.catch(() => spriteCache.delete(url))
    spriteCache.set(url, job)
  }
  return job
}

function symbolsIn(svg: string, ids: Set<string>) {
  const out: string[] = []
  const re = /<symbol id="([^"]+)"[\s\S]*?<\/symbol>/g
  let m: RegExpExecArray | null
  while ((m = re.exec(svg))) if (ids.has(m[1])) out.push(m[0])
  return out
}

function classMap(svg: string) {
  const style = svg.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? ""
  const map = new Map<string, string>()
  const re = /\.([a-z]\w*)\{fill:([^;]+);/g
  let m: RegExpExecArray | null
  while ((m = re.exec(style))) map.set(m[1], m[2])
  return map
}

const hex = (n: number) =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, "0")

function mixBlack(color: string, pct: number) {
  const c = color.replace("#", "")
  const k = pct / 100
  return `#${hex(parseInt(c.slice(0, 2), 16) * k)}${hex(parseInt(c.slice(2, 4), 16) * k)}${hex(parseInt(c.slice(4, 6), 16) * k)}`
}

function flatten(markup: string, vars: Record<string, string>) {
  return markup
    .replace(
      /color-mix\(in srgb,\s*var\((--[a-z]+),\s*(#[0-9a-fA-F]{6})\)\s*(\d+)%,\s*#000\)/g,
      (_, name: string, fallback: string, pct: string) =>
        mixBlack(vars[name] ?? fallback, Number(pct))
    )
    .replace(
      /var\((--[a-z]+),\s*(#[0-9a-fA-F]{6})\)/g,
      (_, name: string, fb: string) => vars[name] ?? fb
    )
}

export async function sceneSvg(opts: {
  origin: string
  composition: Composition
  palette: Palette
  lighting: Lighting
  finish?: Finish
  width: number
  height: number
}) {
  const { composition, palette, lighting } = opts
  const parts = finishParts({
    finish: opts.finish,
    composition,
    uid: "f",
    inks: paletteInks(palette),
  })
  const vars: Record<string, string> = {
    "--wall": palette.wall,
    "--floor": palette.floor,
    "--wood": palette.wood,
    "--fabric": palette.fabric,
    "--accent": palette.accent,
    "--linen": palette.linen,
    "--trim": palette.trim,
    "--lamp": LAMP_COLOR[lighting],
  }
  const ids = new Set(composition.placed.map((p) => p.symbol))
  const roomSprite = await fetchText(`${opts.origin}/room-sprite.svg`)
  const classes = classMap(roomSprite)
  const productFiles = new Set(
    composition.placed
      .map((p) =>
        SPRITES[p.symbol]?.model && p.symbol.startsWith("ikea-")
          ? p.symbol.replace(/-(z|x|nz|nx)$/, "")
          : null
      )
      .filter((s): s is string => Boolean(s))
  )
  const productSvgs = await Promise.all(
    [...productFiles].map((f) =>
      fetchText(`${opts.origin}/ikea/${f}.svg`).catch(() => "")
    )
  )
  const symbols = [
    ...symbolsIn(roomSprite, ids).map((s) =>
      s.replace(/class="([a-z]\w*)"/g, (_, cls: string) => {
        const fill = classes.get(cls)
        return fill ? `fill="${fill}" stroke="${fill}"` : ""
      })
    ),
    ...productSvgs.flatMap((svg) => symbolsIn(svg, ids)),
  ]
    .map((s) => flatten(s, vars))
    .join("")

  const { spec } = composition
  const W = spec.w
  const D = spec.d
  const walls = composition.placed.filter((p) => p.layer === "wall")
  const wallH = spec.outdoor ? (walls[0]?.h ?? WALL_H) : WALL_H
  const H = FLOOR_Y + wallH
  const thickness = walls.find((w) => w.key.startsWith("wallR"))?.d ?? 0.05
  const corners: [number, number][] = [
    iso(-thickness, H, -thickness),
    iso(W, H, -thickness),
    iso(-thickness, H, D),
    iso(W, 0, D),
    iso(W, 0, 0),
    iso(0, 0, D),
  ]
  const xs = corners.map((c) => c[0])
  const ys = corners.map((c) => c[1])
  const pad = 24
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  const vb = [
    minX,
    minY,
    Math.max(...xs) - minX + pad,
    Math.max(...ys) - minY + pad + 16,
  ]

  const use = (p: Composition["placed"][number]) => {
    const v = SPRITES[p.symbol]?.viewBox
    if (!v) return ""
    const [ox, oy] = iso(p.x, p.y, p.z)
    const filter = parts.filterOf(p)
    const piece = `<use href="#${p.symbol}" x="${(ox + v[0]).toFixed(2)}" y="${(oy + v[1]).toFixed(2)}" width="${v[2]}" height="${v[3]}"/>`
    return filter ? `<g filter="${filter}">${piece}</g>` : piece
  }
  const layer = (name: string) =>
    composition.placed.filter((p) => p.layer === name)
  const items = depthSort(layer("item"))
  const ambient = AMBIENT[lighting]
  const silhouette = pts([
    iso(-thickness, 0, D),
    iso(-thickness, H, D),
    iso(-thickness, H, -thickness),
    iso(W, H, -thickness),
    iso(W, 0, -thickness),
    iso(W, 0, D),
  ])
  const cornerCap = spec.outdoor
    ? ""
    : `<polygon points="${pts([
        iso(-thickness, H, -thickness),
        iso(0, H, -thickness),
        iso(0, H, 0),
        iso(-thickness, H, 0),
      ])}" fill="${mixBlack(palette.trim, 87)}"/>`
  const shadow = `<ellipse cx="${iso(W / 2, 0, D / 2)[0].toFixed(1)}" cy="${(iso(W, 0, D)[1] + 6).toFixed(1)}" rx="${(W + D) * 40}" ry="14" fill="#000" opacity="0.08"/>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.width}" height="${opts.height}" viewBox="${vb.map((n) => n.toFixed(1)).join(" ")}" preserveAspectRatio="xMidYMid meet"><defs>${symbols}${parts.defs}</defs>${shadow}${layer("floor").map(use).join("")}${parts.floor}${layer("wall").map(use).join("")}${parts.walls}${cornerCap}${layer("rug").map(use).join("")}${items.map(use).join("")}${ambient.opacity > 0 ? `<polygon points="${silhouette}" fill="${ambient.color}" opacity="${ambient.opacity}" style="mix-blend-mode:multiply"/>` : ""}</svg>`
}

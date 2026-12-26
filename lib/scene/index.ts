import { WALL, type Composition, type Placed } from "../layout"
import type { Finish, Lighting, Palette, Product } from "../types"
import { pieceOf, type Piece } from "./pieces"
import { frameOf, shellSvg, WASH, washFilter, type Shell } from "./shell"
import {
  depthSort,
  fmt,
  iso,
  photoUrl,
  pts,
  viewFrom,
  type Point,
  type Quarter,
} from "./view"

export * from "./pieces"
export * from "./plan"
export * from "./shell"
export * from "./view"

export interface Scene {
  view: Composition
  frame: { x: number; y: number; w: number; h: number }
  shell: Shell
  rugs: Piece[]
  items: Piece[]
  symbols: Map<string, string>
}

export function sceneOf(
  composition: Composition,
  o: {
    palette: Palette
    uid: string
    lighting?: Lighting
    finish?: Finish
    quarter?: Quarter
    px?: number
  }
): Scene {
  const view = viewFrom(composition, o.quarter ?? 0)
  const behind = (p: Placed) => p.mount === "wall" && p.turn > 1
  const pieces = view.placed
    .filter((p) => !behind(p))
    .map((p) => pieceOf(p, o.finish, o.px))
    .filter((p): p is Piece => Boolean(p))
  const rugs = pieces.filter((p) => p.placed.mount === "rug")
  const byPlaced = new Map(pieces.map((p) => [p.placed, p]))
  const items = depthSort(
    pieces.filter((p) => p.placed.mount !== "rug").map((p) => p.placed)
  ).map((p) => byPlaced.get(p)!)
  const symbols = new Map<string, string>()
  for (const p of pieces)
    if (!symbols.has(p.id))
      symbols.set(
        p.id,
        `<g id="${o.uid}-${p.id}" stroke-width=".55" stroke-linejoin="round">${p.drawing.body.replaceAll("<path ", '<path vector-effect="non-scaling-stroke" ')}</g>`
      )
  return {
    view,
    frame: frameOf(view.spec),
    shell: shellSvg(view, o.palette, o),
    rugs,
    items,
    symbols,
  }
}

const matrixTo = (o: Point, u: Point, v: Point) =>
  `matrix(${[u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], o[0], o[1]].map((n) => n.toFixed(3)).join(" ")})`

function photo(
  product: Product,
  corners: [Point, Point, Point],
  uid: string,
  o: { round?: boolean; turned?: boolean; shade?: number }
) {
  const [cx, cy, cw, ch] = product.crop!
  const id = `${uid}-clip-${product.id}`
  const clip = o.round
    ? `<clipPath id="${id}"><circle cx=".5" cy=".5" r=".5"/></clipPath>`
    : `<clipPath id="${id}"><rect width="1" height="1"/></clipPath>`
  const inner = `<image href="${photoUrl(product.image!, "s4")}" x="${-cx / cw}" y="${-cy / ch}" width="${1 / cw}" height="${1 / ch}" preserveAspectRatio="none"/>`
  return `<g transform="${matrixTo(...corners)}">${clip}<g clip-path="url(#${id})"><g${o.turned ? ' transform="matrix(0 1 -1 0 1 0)"' : ""}>${inner}</g>${o.shade ? `<rect width="1" height="1" fill="#000" opacity="${o.shade}"/>` : ""}</g></g>`
}

export const hasPhoto = (p: Product) =>
  Boolean(
    p.crop && p.image && (p.category === "rug" || p.category === "wall-art")
  )

export function rugPhoto(piece: Piece, uid: string) {
  const { placed: p, product } = piece
  if (!hasPhoto(product)) return ""
  const y = p.h
  const [, , cw, ch] = product.crop!
  const tall = ch > cw
  const long = p.w >= p.d
  const s = product.spec
  return photo(
    product,
    [iso(p.x, y, p.z), iso(p.x + p.w, y, p.z), iso(p.x, y, p.z + p.d)],
    uid,
    {
      round: s.family === "rug" && s.shape === "round",
      turned: Math.abs(cw - ch) > 0.04 && tall === long,
    }
  )
}

export function artPhoto(piece: Piece, uid: string) {
  const { placed: p, product } = piece
  if (!hasPhoto(product) || product.spec.family !== "decor") return ""
  if (p.turn > 1) return ""
  const corners: [Point, Point, Point] =
    p.turn === 0
      ? [
          iso(p.x, p.y + p.h, p.z + p.d),
          iso(p.x + p.w, p.y + p.h, p.z + p.d),
          iso(p.x, p.y, p.z + p.d),
        ]
      : [
          iso(p.x + p.w, p.y + p.h, p.z + p.d),
          iso(p.x + p.w, p.y + p.h, p.z),
          iso(p.x + p.w, p.y, p.z + p.d),
        ]
  return photo(product, corners, uid, { shade: p.turn ? 0.07 : 0 })
}

export function shadow(p: Placed, uid: string) {
  if (p.mount === "rug" || p.mount === "ceiling" || p.y > 60) return ""
  const y = p.mount === "surface" ? p.y : 0.4
  const g = p.mount === "surface" ? 1 : 5
  const s = Math.min(16, 4 + p.h * 0.06)
  const quad: Point[] = [
    iso(p.x - 1, y, p.z - 1),
    iso(p.x + p.w + g, y, p.z - 1),
    iso(
      p.x + p.w + g,
      y,
      p.z + p.d + g + (p.mount === "surface" ? 0 : s * 0.4)
    ),
    iso(p.x - 1, y, p.z + p.d + g + (p.mount === "surface" ? 0 : s * 0.4)),
  ]
  return `<polygon points="${pts(quad)}" fill="#1a120a" opacity="${p.mount === "surface" ? 0.12 : 0.2}" filter="url(#${uid}-soft)"/>`
}

export function cord(p: Placed) {
  if (p.mount !== "ceiling" || p.y + p.h > WALL - 3) return ""
  const [x0, y0] = iso(p.x + p.w / 2, p.y + p.h - 1, p.z + p.d / 2)
  const [x1, y1] = iso(p.x + p.w / 2, WALL, p.z + p.d / 2)
  return `<path d="M${fmt(x0)} ${fmt(y0)}L${fmt(x1)} ${fmt(y1)}" stroke="#3a3a3a" stroke-width=".9"/><ellipse cx="${fmt(x1)}" cy="${fmt(y1)}" rx="4" ry="2" fill="#f1f0ec" stroke="#b9b6ae" stroke-width=".5"/>`
}

export function pieceSvg(piece: Piece, uid: string, photos = true) {
  const { placed: p } = piece
  const [x, y] = iso(p.x, p.y, p.z)
  return `${cord(p)}<use href="#${uid}-${piece.id}" transform="translate(${fmt(x)} ${fmt(y)})"/>${!photos ? "" : p.mount === "rug" ? rugPhoto(piece, uid) : artPhoto(piece, uid)}`
}

const POWER: Record<Lighting, number> = {
  daylight: 0,
  golden: 0.35,
  evening: 0.85,
  night: 1,
}

export function glows(scene: Scene, lighting: Lighting, uid: string) {
  const k = POWER[lighting]
  if (!k) return { defs: "", body: "" }
  const list = scene.items.filter((i) => i.placed.light)
  const defs = `<radialGradient id="${uid}-glow"><stop stop-color="#ffdf9e" stop-opacity=".95"/><stop offset=".25" stop-color="#ffcf80" stop-opacity=".5"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>`
  const body = list
    .map(({ placed: p }) => {
      const [x, y] = iso(p.x + p.w / 2, p.y + p.h * 0.8, p.z + p.d / 2)
      const r = p.light === "ceiling" ? 150 : p.light === "floor" ? 120 : 78
      const [fx, fy] = iso(p.x + p.w / 2, Math.max(0, p.y - 60), p.z + p.d / 2)
      return `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${r}" fill="url(#${uid}-glow)" opacity="${k * 0.8}"/>${p.light === "ceiling" ? `<ellipse cx="${fmt(fx)}" cy="${fmt(fy)}" rx="${r}" ry="${r * 0.5}" fill="url(#${uid}-glow)" opacity="${k * 0.5}"/>` : ""}`
    })
    .join("")
  return { defs, body }
}

export function sceneSvg(
  composition: Composition,
  o: {
    palette: Palette
    lighting?: Lighting
    finish?: Finish
    quarter?: Quarter
    uid?: string
    photos?: boolean
    background?: string
    px?: number
  }
) {
  const uid = o.uid ?? "r"
  const lighting = o.lighting ?? "daylight"
  const scene = sceneOf(composition, { ...o, uid, lighting })
  const { x, y, w, h } = scene.frame
  const light = glows(scene, lighting, uid)
  const wash = WASH[lighting]
  const photos = o.photos !== false
  const under = (p: Placed) =>
    o.px ? shadow(p, uid).replace(/ filter="[^"]*"/, "") : shadow(p, uid)
  const body = [
    scene.shell.back,
    ...scene.rugs.map((p) => pieceSvg(p, uid, photos)),
    scene.shell.front,
    ...scene.items
      .filter((p) => p.placed.mount === "floor")
      .map((p) => under(p.placed)),
    ...scene.items.map(
      (p) =>
        `${p.placed.mount === "surface" ? under(p.placed) : ""}${pieceSvg(p, uid, photos)}`
    ),
  ].join("")
  return {
    width: Math.round(w * 2),
    height: Math.round(h * 2),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[x, y, w, h].map(fmt).join(" ")}" width="${Math.round(w * 2)}" height="${Math.round(h * 2)}"><defs>${scene.shell.defs}${light.defs}${washFilter(lighting, uid)}${[...scene.symbols.values()].join("")}</defs>${o.background ? `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" fill="${o.background}"/>` : ""}${wash ? `<g filter="url(#${uid}-wash)">${body}</g><g style="mix-blend-mode:screen">${light.body}</g>` : body}</svg>`,
  }
}

import { COS30, iso, pts, R2, SCALE } from "./iso"
import { FLOOR_Y, type Composition, type Placed } from "./layout"
import type { Finish, FloorTexture, Palette, WallTexture } from "./types"

export interface Inks {
  ink: string
  wallInk: string
  wallLight: string
}

export const CSS_INKS: Inks = {
  ink: "color-mix(in srgb, var(--floor) 72%, #000)",
  wallInk: "color-mix(in srgb, var(--wall) 78%, #000)",
  wallLight: "color-mix(in srgb, var(--wall) 82%, #fff)",
}

function mix(color: string, other: number, pct: number) {
  const k = pct / 100
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(parseInt(color.slice(i, i + 2), 16) * k + other * (1 - k))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`
}

export const paletteInks = (palette: Palette): Inks => ({
  ink: mix(palette.floor, 0, 72),
  wallInk: mix(palette.wall, 0, 78),
  wallLight: mix(palette.wall, 255, 82),
})

type Pattern = { size: [number, number]; body: (inks: Inks) => string }

const HERRINGBONE = [0, 1, 2, 3, 4, 5]
  .flatMap((k) =>
    [-6, 0, 6].flatMap((ox) =>
      [-6, 0, 6].map((oy) => {
        const x = ((k + ox) * 0.1).toFixed(1)
        const y = ((k + oy) * 0.1).toFixed(1)
        const vx = ((k + 3 + ox) * 0.1).toFixed(1)
        return `M${x} ${y}h.3v.1h-.3ZM${vx} ${y}h.1v.3h-.1Z`
      })
    )
  )
  .join("")

const FLOOR_PATTERNS: Record<Exclude<FloorTexture, "plain">, Pattern> = {
  planks: {
    size: [1.2, 0.36],
    body: ({ ink }) =>
      `<path d="M0 0H1.2M0 .18H1.2M.3 0V.18M.9 .18V.36" fill="none" stroke="${ink}" stroke-width=".012"/>`,
  },
  herringbone: {
    size: [0.6, 0.6],
    body: ({ ink }) =>
      `<path d="${HERRINGBONE}" fill="none" stroke="${ink}" stroke-opacity=".7" stroke-width=".008"/>`,
  },
  tiles: {
    size: [0.5, 0.5],
    body: ({ ink }) =>
      `<path d="M0 0H.5M0 0V.5" fill="none" stroke="${ink}" stroke-width=".02"/>`,
  },
  checker: {
    size: [1, 1],
    body: ({ ink }) =>
      `<path d="M0 0H.5V.5H0ZM.5 .5H1V1H.5Z" fill="${ink}" fill-opacity=".6"/>`,
  },
  concrete: {
    size: [1.5, 1.5],
    body: () =>
      `<rect width="1.5" height="1.5" fill="#8d8d8a" fill-opacity=".55"/><path d="M0 0H1.5M0 0V1.5" fill="none" stroke="#55534f" stroke-opacity=".5" stroke-width=".014"/><path d="M.3 .4h.02M.9 .2h.02M1.2 .9h.02M.5 1.1h.02M.75 .7h.02M1.3 1.35h.02M.15 1.3h.02" stroke="#55534f" stroke-opacity=".45" stroke-width=".02"/>`,
  },
  carpet: {
    size: [0.12, 0.12],
    body: ({ ink }) =>
      `<path d="M.02 .03h.03M.08 .09h.03M.07 .02v.03M.02 .08v.03" stroke="${ink}" stroke-opacity=".55" stroke-width=".014" stroke-linecap="round"/>`,
  },
}

const WALL_PATTERNS: Record<Exclude<WallTexture, "plain">, Pattern> = {
  stripes: {
    size: [0.3, 1],
    body: ({ wallInk }) =>
      `<rect width=".15" height="1" fill="${wallInk}" fill-opacity=".35"/>`,
  },
  brick: {
    size: [0.4, 0.2],
    body: ({ wallInk }) =>
      `<rect width=".4" height=".2" fill="${wallInk}" fill-opacity=".22"/><path d="M0 0H.4M0 .1H.4M.1 0V.1M.3 .1V.2" fill="none" stroke="${wallInk}" stroke-opacity=".6" stroke-width=".014"/>`,
  },
  panelling: {
    size: [0.25, 3],
    body: ({ wallInk }) =>
      `<rect width=".25" height=".55" fill="${wallInk}" fill-opacity=".3"/><path d="M0 0V.55M0 .55H.25M0 .5H.25" fill="none" stroke="${wallInk}" stroke-width=".012"/>`,
  },
  tiles: {
    size: [0.2, 0.2],
    body: ({ wallInk }) =>
      `<path d="M0 0H.2M0 0V.2" fill="none" stroke="${wallInk}" stroke-opacity=".8" stroke-width=".012"/>`,
  },
}

const PLANES = {
  floor: [R2 * SCALE, 0.5 * R2 * SCALE, -R2 * SCALE, 0.5 * R2 * SCALE],
  R: [R2 * SCALE, 0.5 * R2 * SCALE, 0, -COS30 * SCALE],
  L: [-R2 * SCALE, 0.5 * R2 * SCALE, 0, -COS30 * SCALE],
}

const pattern = (id: string, p: Pattern, plane: number[], inks: Inks) =>
  `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${p.size[0]}" height="${p.size[1]}" patternTransform="matrix(${plane
    .map((v) => v.toFixed(3))
    .join(
      " "
    )} 0 ${(-COS30 * SCALE * FLOOR_Y).toFixed(3)})">${p.body(inks)}</pattern>`

const surface = (points: [number, number][], fill: string) =>
  `<polygon points="${pts(points)}" fill="url(#${fill})" pointer-events="none" style="mix-blend-mode:multiply"/>`

export function finishParts(opts: {
  finish?: Finish
  composition: Composition
  uid: string
  inks: Inks
}) {
  const { finish, composition, uid, inks } = opts
  const { spec, placed } = composition
  const indoor = !spec.outdoor
  const floor =
    indoor && finish?.floor && finish.floor !== "plain"
      ? FLOOR_PATTERNS[finish.floor]
      : null
  const wall =
    indoor && finish?.wall && finish.wall !== "plain"
      ? WALL_PATTERNS[finish.wall]
      : null
  const tints = finish?.tints ?? {}
  const colors = [
    ...new Set(
      placed.flatMap((p) =>
        p.productId && tints[p.productId] ? [tints[p.productId]] : []
      )
    ),
  ]
  const tintId = (color: string) => `${uid}-tint-${color.slice(1)}`
  const defs = [
    floor ? pattern(`${uid}-floor`, floor, PLANES.floor, inks) : "",
    wall ? pattern(`${uid}-wallR`, wall, PLANES.R, inks) : "",
    wall ? pattern(`${uid}-wallL`, wall, PLANES.L, inks) : "",
    ...colors.map(
      (c) =>
        `<filter id="${tintId(c)}" color-interpolation-filters="sRGB" x="-10%" y="-10%" width="120%" height="120%"><feColorMatrix type="matrix" values=".26 .5 .1 0 .22 .26 .5 .1 0 .22 .26 .5 .1 0 .22 0 0 0 1 0" result="tone"/><feFlood flood-color="${c}" result="paint"/><feBlend in="tone" in2="paint" mode="multiply" result="mix"/><feComposite in="mix" in2="SourceAlpha" operator="in"/></filter>`
    ),
  ].join("")
  return {
    defs,
    floor: floor
      ? surface(
          [
            iso(0, FLOOR_Y, 0),
            iso(spec.w, FLOOR_Y, 0),
            iso(spec.w, FLOOR_Y, spec.d),
            iso(0, FLOOR_Y, spec.d),
          ],
          `${uid}-floor`
        )
      : "",
    walls: wall
      ? placed
          .filter((w) => w.layer === "wall" && /^wall-(z|x)$/.test(w.symbol))
          .map((w) => {
            const right = w.key.startsWith("wallR")
            const [a0, a1] = right ? [w.x, w.x + w.w] : [w.z, w.z + w.d]
            const at = (t: number, y: number) =>
              right ? iso(t, y, 0) : iso(0, y, t)
            return surface(
              [
                at(a0, FLOOR_Y),
                at(a1, FLOOR_Y),
                at(a1, FLOOR_Y + w.h),
                at(a0, FLOOR_Y + w.h),
              ],
              `${uid}-wall${right ? "R" : "L"}`
            )
          })
          .join("")
      : "",
    filterOf: (p: Placed) =>
      p.productId && tints[p.productId]
        ? `url(#${tintId(tints[p.productId])})`
        : undefined,
  }
}

export function describeFinish(
  finish: Finish | undefined,
  names: Map<string, string>
) {
  const lines = [
    finish?.floor && finish.floor !== "plain"
      ? `Floor finish: ${finish.floor}.`
      : "",
    finish?.wall && finish.wall !== "plain"
      ? `Wall finish: ${finish.wall}.`
      : "",
    ...Object.entries(finish?.tints ?? {}).flatMap(([id, color]) =>
      names.has(id) ? [`The ${names.get(id)} is recoloured ${color}.`] : []
    ),
  ].filter(Boolean)
  return lines.join(" ")
}

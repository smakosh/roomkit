import {
  cylinder,
  fitProjection,
  haloOf,
  iso,
  pathOf,
  radialTicks,
  solidSvg,
  type Point3,
  type Projection,
} from "@/lib/anatomy/iso-kit"
import {
  bodyOf,
  boxMesh,
  IDENTITY,
  paintOrder,
  prismMesh,
  rotation,
  solidOfBody,
  type Body,
  type Mesh,
} from "@/lib/anatomy/solid3d"
import {
  poseOf,
  type Assembly,
  type Finish,
  type Part,
  type Shape,
} from "@/lib/assembly"
import type { Product } from "@/lib/types"

export const VIEW_W = 1000
export const VIEW_H = 700
export const BASE_AZIMUTH = 58
export const BASE_ELEVATION = 27

export interface Scene {
  assembly: Assembly
  colors: Record<Finish, string>
  meshes: Map<string, Mesh>
  table: number
  top: number
  scale: number
}

function meshOf(shape: Shape): Mesh {
  if (shape.kind === "box") return boxMesh(shape.w, shape.d, shape.h)
  return prismMesh(
    shape.radius,
    shape.length,
    shape.sides,
    shape.axis,
    shape.taper
  )
}

function legible(hex: string) {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  if (luminance >= 0.22) return hex
  const k = (0.22 - luminance) * 1.6
  const mix = (v: number) => Math.round(v + (205 - v) * k)
  return `rgb(${mix(r)} ${mix(g)} ${mix(b)})`
}

export function finishColors(product: Product): Record<Finish, string> {
  const [first = "#e8dcc4", second] = product.colors ?? []
  const seated = ["dining-chair", "bar-stool", "desk-chair", "bench"].includes(
    product.category
  )
  const lamp = product.category.startsWith("lamp")
  return {
    body: legible(first),
    front: legible(first),
    fabric: legible(seated || lamp ? (second ?? first) : first),
    wood: "#d6b07a",
    metal: "#9a9fa5",
    glass: "#cfe2e6",
    shade: legible(lamp ? (second ?? first) : "#f1ebdd"),
    bulb: "#fff1c4",
  }
}

export function sceneOf(assembly: Assembly, product: Product): Scene {
  const meshes = new Map(assembly.parts.map((p) => [p.id, meshOf(p.shape)]))
  let radius = 0
  let top = 0
  for (const part of assembly.parts) {
    const body = bodyOf(
      meshes.get(part.id)!,
      part.rot ? rotation(part.rot.axis, part.rot.angle) : IDENTITY,
      part.center
    )
    for (const [x, y, z] of body.verts) {
      radius = Math.max(radius, Math.hypot(x, y))
      top = Math.max(top, z)
    }
  }
  const table = radius * 1.06 + 8
  const points: Point3[] = []
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    const [x, y] = [Math.cos(a) * table, Math.sin(a) * table]
    points.push([x, y, -4], [x, y, top * 1.12])
  }
  const fit = fitProjection(points, VIEW_W, VIEW_H, {
    pad: 36,
    azimuth: 45,
    elevation: BASE_ELEVATION + 8,
  })
  return {
    assembly,
    colors: finishColors(product),
    meshes,
    table,
    top,
    scale: fit.scale,
  }
}

export function projectionOf(
  scene: Scene,
  azimuth: number,
  elevation: number
): Projection {
  const projection: Projection = {
    origin: [0, 0],
    scale: scene.scale,
    azimuth,
    elevation: Math.min(70, Math.max(6, elevation)),
  }
  const middle = iso([0, 0, scene.top / 2], projection)
  projection.origin = [VIEW_W / 2 - middle[0], VIEW_H / 2 + 20 - middle[1]]
  return projection
}

export function renderScene(
  scene: Scene,
  projection: Projection,
  step: number,
  time: number
) {
  const { assembly, colors, meshes } = scene
  const out: string[] = []
  const table = cylinder(0, 0, scene.table, -4, 4, projection, 96)
  out.push(
    `<g style="--c:var(--color-muted)">${solidSvg(table, { tone: "lo" })}</g>`
  )
  const ticks = radialTicks(
    0,
    0,
    scene.table - 2,
    72,
    6,
    0,
    [scene.table * 0.025, scene.table * 0.05],
    projection
  )
  out.push(
    `<path class="asm-ticks" d="${ticks.minor}"/><path class="asm-ticks" data-major d="${ticks.major}"/>`
  )
  const [w, d] = assembly.size
  out.push(
    `<path class="iso-halo" d="${haloOf({ x: -w / 2, y: -d / 2, w, d, r: Math.min(w, d) * 0.1 }, 0, 0.1, projection)}"/>`
  )
  const live: { part: Part; body: Body; alpha: number; moving: boolean }[] = []
  for (const part of assembly.parts) {
    const pose = poseOf(part, step, time)
    if (!pose.visible || pose.alpha <= 0.01) continue
    live.push({
      part,
      body: bodyOf(meshes.get(part.id)!, pose.rotate, pose.at),
      alpha: pose.alpha,
      moving: pose.moving,
    })
  }
  const order = paintOrder(
    live.map((l) => l.body),
    projection
  )
  for (const index of order) {
    const { part, body, alpha } = live[index]!
    const solid = solidSvg(solidOfBody(body, projection), {
      lit: part.moves[0]!.step === step,
      crease: "faint",
    })
    out.push(
      `<g data-part="${part.name}" style="--c:${colors[part.finish]}${alpha < 1 ? `;opacity:${alpha.toFixed(2)}` : ""}">${solid}</g>`
    )
  }
  for (const { part, body, moving } of live) {
    if (!moving || part.hardware) continue
    const from = iso(body.center, projection)
    const to = iso(part.center, projection)
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 18) continue
    out.push(
      `<path class="asm-guide" d="${pathOf([from, to])}"/><circle class="asm-guide-end" cx="${to[0].toFixed(1)}" cy="${to[1].toFixed(1)}" r="3.2"/>`
    )
  }
  return out.join("")
}

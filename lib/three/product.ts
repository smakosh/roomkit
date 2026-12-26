import * as THREE from "three"

import { faceNormal, norm, placed, type Face } from "@/lib/model/mesh"
import type { Kind, Model, Part, V3 } from "@/lib/model/types"
import { CM_PER_REPEAT, materialFor } from "./materials"

export const M = 0.01

interface Buffers {
  position: number[]
  normal: number[]
  uv: number[]
  color: number[]
}

const empty = (): Buffers => ({ position: [], normal: [], uv: [], color: [] })

function grainAxis(part: Part): 0 | 1 | 2 {
  if (part.geo.t !== "box" && part.geo.t !== "pad") return 1
  const [w, h, d] = part.geo.s
  return w >= h && w >= d ? 0 : h >= d ? 1 : 2
}

function append(
  out: Buffers,
  part: Part,
  kind: Kind,
  color: THREE.Color,
  origin: V3
) {
  const s = placed(part, "full")
  const flat = s.f.map((f) => faceNormal(s.v, f.i))
  const shared = new Map<number, [number, number, number]>()
  s.f.forEach((f, k) => {
    if (!f.smooth) return
    for (const i of f.i) {
      const n = shared.get(i) ?? [0, 0, 0]
      n[0] += flat[k][0]
      n[1] += flat[k][1]
      n[2] += flat[k][2]
      shared.set(i, n)
    }
  })
  const scale = 1 / CM_PER_REPEAT[kind]
  const axis = grainAxis(part)
  const turned = part.rot ?? [0, 0, 0]
  const offset =
    ((part.at[0] * 7.3 + part.at[1] * 3.1 + part.at[2] * 5.7) % 50) + 50
  s.f.forEach((f: Face, k) => {
    const n = flat[k]
    const [ax, ay, az] = n.map(Math.abs)
    const face = ay >= ax && ay >= az ? 1 : ax >= az ? 0 : 2
    const uvOf = (p: V3): [number, number] => {
      const [x, y, z] = p
      const [a, b] = face === 1 ? [x, z] : face === 0 ? [z, y] : [x, y]
      if (kind !== "wood") return [a * scale, b * scale]
      const along =
        face === 1
          ? axis === 0 || (axis === 1 && Math.abs(turned[2]) > 45)
            ? [b, a]
            : [a, b]
          : axis === 1
            ? [a, b]
            : axis === face
              ? [b, a]
              : face === 0
                ? axis === 2
                  ? [b, a]
                  : [a, b]
                : axis === 0
                  ? [b, a]
                  : [a, b]
      return [
        (along[0] + offset) * scale * 1.6,
        (along[1] + offset) * scale * 0.7,
      ]
    }
    const tris = f.tri
      ? f.tri
      : f.i.slice(2).map((_, j) => [f.i[0], f.i[j + 1], f.i[j + 2]])
    for (const t of tris)
      for (const i of t) {
        const p = s.v[i]
        const m = f.smooth ? norm(shared.get(i)!) : n
        const [u, v] = uvOf(p)
        out.position.push(
          (p[0] - origin[0]) * M,
          (p[1] - origin[1]) * M,
          (p[2] - origin[2]) * M
        )
        out.normal.push(m[0], m[1], m[2])
        out.uv.push(u, v)
        out.color.push(color.r, color.g, color.b)
      }
  })
}

export function geometryOf(b: Buffers) {
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(b.position, 3))
  g.setAttribute("normal", new THREE.Float32BufferAttribute(b.normal, 3))
  g.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2))
  g.setAttribute("color", new THREE.Float32BufferAttribute(b.color, 3))
  return g
}

export interface Moving {
  name: string
  node: THREE.Group
  open: number
  target: number
  apply: (t: number) => void
}

export interface ProductObject {
  root: THREE.Group
  moving: Moving[]
  bulbs: THREE.Mesh[]
}

export function partGeometry(model: Model, part: Part) {
  const mat = model.mats[part.mat] ?? { c: "#cccccc", k: "paint" as Kind }
  const buffers = empty()
  append(buffers, part, mat.k, new THREE.Color(mat.c), [0, 0, 0])
  return { geometry: geometryOf(buffers), kind: mat.k, color: mat.c }
}

const NO_SHADOW: Kind[] = ["glass", "bulb"]

export function productObject(model: Model): ProductObject {
  const root = new THREE.Group()
  const moving: Moving[] = []
  const bulbs: THREE.Mesh[] = []
  const groups = new Map<string, Part[]>()
  for (const part of model.parts) {
    const key = part.group && model.joints[part.group] ? part.group : ""
    groups.set(key, [...(groups.get(key) ?? []), part])
  }
  for (const [name, parts] of groups) {
    const joint = name ? model.joints[name] : null
    const origin: V3 = joint?.t === "hinge" ? joint.pivot : ([0, 0, 0] as const)
    const node = new THREE.Group()
    node.name = name
    node.position.set(origin[0] * M, origin[1] * M, origin[2] * M)
    const byKind = new Map<Kind, Buffers>()
    for (const part of parts) {
      const mat = model.mats[part.mat] ?? { c: "#cccccc", k: "paint" as Kind }
      const buffers = byKind.get(mat.k) ?? empty()
      append(buffers, part, mat.k, new THREE.Color(mat.c), origin)
      byKind.set(mat.k, buffers)
    }
    for (const [kind, buffers] of byKind) {
      const mesh = new THREE.Mesh(geometryOf(buffers), materialFor(kind))
      mesh.castShadow = !NO_SHADOW.includes(kind)
      mesh.receiveShadow = true
      mesh.userData.kind = kind
      if (name) mesh.userData.joint = name
      if (kind === "bulb") bulbs.push(mesh)
      node.add(mesh)
    }
    root.add(node)
    if (joint) {
      const rest = node.position.clone()
      moving.push({
        name,
        node,
        open: 0,
        target: 0,
        apply: (t) => {
          if (joint.t === "slide")
            node.position.set(
              rest.x + joint.by[0] * M * t,
              rest.y + joint.by[1] * M * t,
              rest.z + joint.by[2] * M * t
            )
          else
            node.rotation[joint.axis] = THREE.MathUtils.degToRad(
              joint.angle * t
            )
        },
      })
    }
  }
  return { root, moving, bulbs }
}

export function dispose(object: THREE.Object3D) {
  object.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments)
      o.geometry.dispose()
  })
}

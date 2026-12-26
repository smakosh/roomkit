import * as THREE from "three"
import { Reflector } from "three/examples/jsm/objects/Reflector.js"

import { PRODUCTS } from "@/lib/catalog"
import {
  lengthOf,
  WALL,
  WALL_T,
  type Composition,
  type Opening,
  type Placed,
  type Side,
} from "@/lib/layout"
import { randomFrom } from "@/lib/model/mesh"
import type { Model } from "@/lib/model/types"
import { modelOf, photoUrl, sizeOfPlaced } from "@/lib/scene"
import type { Finish, FloorTexture, Palette, WallTexture } from "@/lib/types"
import { surfaceMap } from "./materials"
import { M, productObject, type ProductObject } from "./product"

export interface RoomInput {
  id: string
  composition: Composition
  palette: Palette
  finish?: Finish
}

export interface PlacedObject extends ProductObject {
  key: string
  productId: string
  placed: Placed
  lamp?: THREE.PointLight
  mirror?: { real: Reflector; still: THREE.Mesh | null }
}

export interface WallObject {
  side: Side
  node: THREE.Group
  inward: THREE.Vector3
  at: THREE.Vector3
}

export interface DoorObject {
  node: THREE.Object3D
  at: THREE.Vector3
  open: number
  swing: number
}

export interface ApronPart {
  node: THREE.Group
  sides: Side[]
}

export interface RoomObject {
  id: string
  root: THREE.Group
  input: RoomInput
  pieces: Map<string, PlacedObject>
  walls: WallObject[]
  doors: DoorObject[]
  ceiling: THREE.Mesh | null
  apron: ApronPart[]
}

const INWARD: Record<Side, [number, number]> = {
  back: [0, 1],
  front: [0, -1],
  left: [1, 0],
  right: [-1, 0],
}

type Draw = (c: CanvasRenderingContext2D, s: number) => void

const plain: Draw = (c, s) => {
  c.fillStyle = "#fff"
  c.fillRect(0, 0, s, s)
}

const FLOORS: Record<FloorTexture, { cm: number; draw: Draw; rough: number }> =
  {
    plain: { cm: 200, draw: plain, rough: 0.62 },
    planks: {
      cm: 192,
      rough: 0.52,
      draw: (c, s) => {
        const rnd = randomFrom(4)
        const rows = 8
        const h = s / rows
        for (let r = 0; r < rows; r++) {
          let x = -rnd() * s * 0.6
          while (x < s) {
            const w = s * (0.5 + rnd() * 0.5)
            const v = 233 + rnd() * 22
            c.fillStyle = `rgb(${v},${v},${v})`
            c.fillRect(x, r * h, w, h)
            for (let i = 0; i < 26; i++) {
              c.fillStyle = `rgba(90,70,50,${0.02 + rnd() * 0.07})`
              c.fillRect(x + rnd() * w, r * h + rnd() * h, 20 + rnd() * 160, 1)
            }
            c.fillStyle = "rgba(40,28,18,.5)"
            c.fillRect(x, r * h, 1.6, h)
            x += w
          }
          c.fillStyle = "rgba(40,28,18,.42)"
          c.fillRect(0, r * h, s, 1.6)
        }
      },
    },
    herringbone: {
      cm: 120,
      rough: 0.5,
      draw: (c, s) => {
        const rnd = randomFrom(8)
        plain(c, s)
        const u = s / 6
        c.strokeStyle = "rgba(50,36,24,.42)"
        c.lineWidth = 1.6
        for (let k = -6; k < 12; k++)
          for (const o of [-6, 0, 6]) {
            const v = 235 + rnd() * 20
            c.fillStyle = `rgb(${v},${v},${v})`
            const [x, y] = [(k + o) * u, k * u]
            c.fillRect(x, y, u * 3, u)
            c.strokeRect(x, y, u * 3, u)
            const q = 230 + rnd() * 20
            c.fillStyle = `rgb(${q},${q},${q})`
            c.fillRect(x + u * 3, y - u * 2, u, u * 3)
            c.strokeRect(x + u * 3, y - u * 2, u, u * 3)
          }
      },
    },
    tiles: {
      cm: 120,
      rough: 0.28,
      draw: (c, s) => {
        const rnd = randomFrom(6)
        const n = 2
        for (let x = 0; x < n; x++)
          for (let y = 0; y < n; y++) {
            const v = 238 + rnd() * 17
            c.fillStyle = `rgb(${v},${v},${v})`
            c.fillRect((x * s) / n, (y * s) / n, s / n, s / n)
          }
        c.strokeStyle = "rgba(70,70,70,.6)"
        c.lineWidth = 4
        for (let x = 0; x <= n; x++) {
          c.strokeRect((x * s) / n, -4, s, s + 8)
          c.strokeRect(-4, (x * s) / n, s + 8, s)
        }
      },
    },
    checker: {
      cm: 80,
      rough: 0.34,
      draw: (c, s) => {
        plain(c, s)
        c.fillStyle = "#8d8d8d"
        c.fillRect(0, 0, s / 2, s / 2)
        c.fillRect(s / 2, s / 2, s / 2, s / 2)
      },
    },
    concrete: {
      cm: 300,
      rough: 0.72,
      draw: (c, s) => {
        c.fillStyle = "#cfcfcd"
        c.fillRect(0, 0, s, s)
        const rnd = randomFrom(3)
        for (let i = 0; i < 900; i++) {
          const v = 170 + rnd() * 80
          c.fillStyle = `rgba(${v},${v},${v},.08)`
          c.beginPath()
          c.arc(rnd() * s, rnd() * s, 4 + rnd() * 40, 0, 7)
          c.fill()
        }
      },
    },
    carpet: {
      cm: 50,
      rough: 1,
      draw: (c, s) => {
        const rnd = randomFrom(12)
        for (let i = 0; i < 22000; i++) {
          const v = 180 + rnd() * 75
          c.fillStyle = `rgb(${v},${v},${v})`
          c.fillRect(rnd() * s, rnd() * s, 3, 3)
        }
      },
    },
  }

const WALLS: Record<WallTexture, { cm: [number, number]; draw: Draw }> = {
  plain: { cm: [250, 250], draw: plain },
  stripes: {
    cm: [40, 250],
    draw: (c, s) => {
      plain(c, s)
      c.fillStyle = "#dcdcdc"
      c.fillRect(0, 0, s / 2, s)
    },
  },
  brick: {
    cm: [100, 100],
    draw: (c, s) => {
      c.fillStyle = "#f2f2f2"
      c.fillRect(0, 0, s, s)
      const rnd = randomFrom(5)
      const [rows, cols] = [12, 4]
      const [h, w] = [s / rows, s / cols]
      for (let r = 0; r < rows; r++)
        for (let k = -1; k <= cols; k++) {
          const v = 190 + rnd() * 46
          c.fillStyle = `rgb(${v},${v},${v})`
          c.fillRect(k * w + (r % 2 ? w / 2 : 0) + 2, r * h + 2, w - 4, h - 4)
        }
    },
  },
  panelling: {
    cm: [56, 250],
    draw: (c, s) => {
      plain(c, s)
      const y = (v: number) => s - (v / 250) * s
      const x = (v: number) => (v / 56) * s
      c.fillStyle = "#ececec"
      c.fillRect(0, y(104), s, s)
      c.strokeStyle = "#a9a9a9"
      c.lineWidth = 4
      c.strokeRect(x(8), y(88), x(40), y(14) - y(88))
      c.fillStyle = "#fff"
      c.fillRect(0, y(107), s, y(100) - y(107))
      c.fillStyle = "#9d9d9d"
      c.fillRect(0, y(100), s, 5)
    },
  },
  tiles: {
    cm: [40, 40],
    draw: (c, s) => {
      plain(c, s)
      c.strokeStyle = "#b4b4b4"
      c.lineWidth = 7
      for (let i = 0; i <= 2; i++) {
        c.strokeRect((i * s) / 2, -8, s, s + 16)
        c.strokeRect(-8, (i * s) / 2, s + 16, s)
      }
    },
  },
}

const cache = new Map<string, THREE.Material>()
function paint(
  key: string,
  make: () => THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  const hit = cache.get(key)
  if (hit) return hit as THREE.MeshStandardMaterial
  const m = new THREE.MeshStandardMaterial(make())
  cache.set(key, m)
  return m
}

const solid = (color: string, roughness = 0.8) =>
  paint(`solid|${color}|${roughness}`, () => ({ color, roughness }))

class Builder {
  position: number[] = []
  normal: number[] = []
  uv: number[] = []

  quad(
    a: THREE.Vector3Tuple,
    b: THREE.Vector3Tuple,
    c: THREE.Vector3Tuple,
    d: THREE.Vector3Tuple,
    n: THREE.Vector3Tuple,
    uv: [number, number][]
  ) {
    const p = [a, b, c, a, c, d]
    const t = [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]]
    for (const v of p) this.position.push(v[0] * M, v[1] * M, v[2] * M)
    for (let i = 0; i < 6; i++) this.normal.push(...n)
    for (const v of t) this.uv.push(...v)
  }

  box(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    su = 1,
    sv = su
  ) {
    const u = (v: number) => v / su
    const w = (v: number) => v / sv
    this.quad(
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
      [0, 0, 1],
      [
        [u(x0), w(y0)],
        [u(x1), w(y0)],
        [u(x1), w(y1)],
        [u(x0), w(y1)],
      ]
    )
    this.quad(
      [x1, y0, z0],
      [x0, y0, z0],
      [x0, y1, z0],
      [x1, y1, z0],
      [0, 0, -1],
      [
        [u(-x1), w(y0)],
        [u(-x0), w(y0)],
        [u(-x0), w(y1)],
        [u(-x1), w(y1)],
      ]
    )
    this.quad(
      [x1, y0, z1],
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [1, 0, 0],
      [
        [u(-z1), w(y0)],
        [u(-z0), w(y0)],
        [u(-z0), w(y1)],
        [u(-z1), w(y1)],
      ]
    )
    this.quad(
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
      [x0, y1, z0],
      [-1, 0, 0],
      [
        [u(z0), w(y0)],
        [u(z1), w(y0)],
        [u(z1), w(y1)],
        [u(z0), w(y1)],
      ]
    )
    this.quad(
      [x0, y1, z1],
      [x1, y1, z1],
      [x1, y1, z0],
      [x0, y1, z0],
      [0, 1, 0],
      [
        [u(x0), w(-z1)],
        [u(x1), w(-z1)],
        [u(x1), w(-z0)],
        [u(x0), w(-z0)],
      ]
    )
    this.quad(
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
      [0, -1, 0],
      [
        [u(x0), w(z0)],
        [u(x1), w(z0)],
        [u(x1), w(z1)],
        [u(x0), w(z1)],
      ]
    )
    return this
  }

  mesh(material: THREE.Material, shadow = true) {
    const g = new THREE.BufferGeometry()
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(this.position, 3)
    )
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2))
    const mesh = new THREE.Mesh(g, material)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    return mesh
  }
}

function wallNode(
  side: Side,
  spec: Composition["spec"],
  palette: Palette,
  finish: Finish | undefined,
  doors: DoorObject[]
): WallObject {
  const len = lengthOf(spec, side)
  const mirrored = side === "left" || side === "front"
  const openings = spec.openings
    .filter((o) => o.side === side)
    .map((o) => (mirrored ? { ...o, at: len - o.at } : o))
    .sort((a, b) => a.at - b.at)
  const kind = finish?.wall ?? "plain"
  const tex = WALLS[spec.outdoor === "balcony" ? "brick" : kind]
  const skin = paint(
    `wall|${palette.wall}|${kind}|${spec.outdoor ?? ""}`,
    () => ({
      color: palette.wall,
      roughness: 0.92,
      map: surfaceMap(
        `wall-${spec.outdoor === "balcony" ? "brick" : kind}`,
        512,
        tex.draw
      ),
    })
  )
  const [su, sv] = tex.cm
  const T = WALL_T
  const b = new Builder()
  const lo = side === "back" || side === "front" ? -T : 0
  const hi = side === "back" || side === "front" ? len + T : len
  let x = lo
  for (const o of openings) {
    const [a, z] = [o.at - o.w / 2, o.at + o.w / 2]
    b.box(x, 0, -T, a, WALL, 0, su, sv)
    if (o.sill > 0) b.box(a, 0, -T, z, o.sill, 0, su, sv)
    b.box(a, o.sill + o.h, -T, z, WALL, 0, su, sv)
    x = z
  }
  b.box(x, 0, -T, hi, WALL, 0, su, sv)
  const node = new THREE.Group()
  node.add(b.mesh(skin))
  const trim = solid(palette.trim, 0.5)
  const skirt = new Builder()
  let from = 0
  for (const o of [...openings.filter((q) => q.kind !== "window"), null]) {
    const to = o ? o.at - o.w / 2 - 6 : len
    if (to > from) skirt.box(from, 0, 0, to, 8, 1.4)
    if (o) from = o.at + o.w / 2 + 6
  }
  node.add(skirt.mesh(trim, false))
  for (const o of openings)
    node.add(
      o.kind === "window"
        ? windowNode(o, trim)
        : doorNode(o, trim, palette, doors)
    )
  place(node, side, spec.w, spec.d)
  const [ix, iz] = INWARD[side]
  return {
    side,
    node,
    inward: new THREE.Vector3(ix, 0, iz),
    at: new THREE.Vector3(
      (side === "right" ? spec.w : side === "left" ? 0 : spec.w / 2) * M,
      1,
      (side === "front" ? spec.d : side === "back" ? 0 : spec.d / 2) * M
    ),
  }
}

function place(node: THREE.Object3D, side: Side, w: number, d: number) {
  if (side === "left") {
    node.rotation.y = Math.PI / 2
    node.position.set(0, 0, d * M)
  }
  if (side === "right") {
    node.rotation.y = -Math.PI / 2
    node.position.set(w * M, 0, 0)
  }
  if (side === "front") {
    node.rotation.y = Math.PI
    node.position.set(w * M, 0, d * M)
  }
}

const glass = new THREE.MeshPhysicalMaterial({
  color: "#dff1fa",
  transparent: true,
  opacity: 0.2,
  roughness: 0.03,
  depthWrite: false,
  side: THREE.DoubleSide,
})

function windowNode(o: Opening, trim: THREE.Material) {
  const g = new THREE.Group()
  const [a, b] = [o.at - o.w / 2, o.at + o.w / 2]
  const [lo, hi] = [o.sill, o.sill + o.h]
  const f = new Builder()
  const [z0, z1] = [-WALL_T + 1, -WALL_T + 6]
  const w = 4.6
  f.box(a, hi - w, z0, b, hi, z1).box(a, lo, z0, b, lo + w, z1)
  f.box(a, lo, z0, a + w, hi, z1).box(b - w, lo, z0, b, hi, z1)
  const bars = o.w > 130 ? 2 : o.w > 70 ? 1 : 0
  for (let i = 1; i <= bars; i++) {
    const x = a + (o.w * i) / (bars + 1)
    f.box(x - w / 2, lo, z0, x + w / 2, hi, z1)
  }
  f.box(a - 5, lo - 3, -WALL_T + 5, b + 5, lo, 5)
  g.add(f.mesh(trim))
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(o.w * M, o.h * M), glass)
  pane.position.set(o.at * M, (lo + o.h / 2) * M, (z0 + 2) * M)
  g.add(pane)
  return g
}

function doorNode(
  o: Opening,
  trim: THREE.Material,
  palette: Palette,
  doors: DoorObject[]
) {
  const g = new THREE.Group()
  const [a, b] = [o.at - o.w / 2, o.at + o.w / 2]
  const f = new Builder()
  f.box(a - 6, 0, -WALL_T - 1, a, o.h + 6, 1.2)
  f.box(b, 0, -WALL_T - 1, b + 6, o.h + 6, 1.2)
  f.box(a, o.h, -WALL_T - 1, b, o.h + 6, 1.2)
  g.add(f.mesh(trim))
  const leaf = new THREE.Group()
  leaf.position.set(a * M, 0, -WALL_T * 0.5 * M)
  const door = new Builder()
  const w = o.w - 0.6
  if (o.kind === "glass") {
    door.box(0, 0.4, -2, 9, o.h - 0.4, 2).box(w - 9, 0.4, -2, w, o.h - 0.4, 2)
    door.box(9, 0.4, -2, w - 9, 16, 2).box(9, o.h - 9, -2, w - 9, o.h - 0.4, 2)
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry((w - 18) * M, (o.h - 26) * M),
      glass
    )
    pane.position.set((w / 2) * M, (o.h / 2 + 3) * M, 0)
    leaf.add(pane)
  } else {
    door.box(0, 0.4, -1.8, w, o.h - 0.4, 1.8)
    const inset = new Builder()
    for (const [y0, y1] of [
      [20, 92],
      [108, o.h - 16],
    ])
      for (const z of [1.8, -2.4]) inset.box(13, y0, z, w - 13, y1, z + 0.6)
    leaf.add(inset.mesh(solid(palette.trim, 0.55), false))
  }
  leaf.add(door.mesh(trim))
  const handle = new Builder()
    .box(w - 11, 101, 1.8, w - 5, 103, 6)
    .box(w - 20, 101, 4.4, w - 5, 103, 6)
    .box(w - 11, 101, -6, w - 5, 103, -1.8)
    .box(w - 20, 101, -6, w - 5, 103, -4.4)
  leaf.add(handle.mesh(solid("#3b3d40", 0.35)))
  g.add(leaf)
  doors.push({ node: leaf, at: new THREE.Vector3(), open: 0, swing: -1 })
  leaf.userData.middle = new THREE.Vector3((w / 2) * M, 1, 0)
  return g
}

const loader = new THREE.TextureLoader()
loader.setCrossOrigin("anonymous")
const photos = new Map<string, THREE.Texture>()

export const photoProxy = (url: string) =>
  `/api/photo?u=${encodeURIComponent(photoUrl(url, "s4"))}`

export const photoListeners = new Set<() => void>()

function wear(url: string, material: THREE.MeshStandardMaterial) {
  const hit = photos.get(url)
  const put = (t: THREE.Texture) => {
    material.map = t
    material.color.set("#ffffff")
    material.needsUpdate = true
  }
  if (hit) return put(hit)
  loader.load(photoProxy(url), (t) => {
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    photos.set(url, t)
    put(t)
    for (const fn of photoListeners) fn()
  })
}

function photoPlane(p: Placed) {
  const product = PRODUCTS.get(p.productId)!
  if (!product.crop || !product.image) return null
  const [cx, cy, cw, ch] = product.crop
  const size = sizeOfPlaced(p)
  const rug = product.category === "rug"
  if (!rug && product.category !== "wall-art") return null
  if (!rug && product.spec.family !== "decor") return null
  const round = product.spec.family === "rug" && product.spec.shape === "round"
  const [w, h] = rug ? [size.w, size.d] : [size.w, size.h]
  const g = round
    ? new THREE.CircleGeometry(0.5, 64)
    : new THREE.PlaneGeometry(1, 1)
  const uv = g.getAttribute("uv") as THREE.BufferAttribute
  const flip = rug && Math.abs(cw - ch) > 0.04 && ch > cw === w >= h
  for (let i = 0; i < uv.count; i++) {
    let [u, v] = [uv.getX(i), uv.getY(i)]
    if (flip) [u, v] = [v, 1 - u]
    uv.setXY(i, cx + u * cw, 1 - cy - (1 - v) * ch)
  }
  g.scale(w * M, h * M, 1)
  const material = new THREE.MeshStandardMaterial({
    color: product.colors?.[0] ?? "#d9d5cd",
    roughness: rug ? 1 : 0.6,
  })
  wear(product.image, material)
  const mesh = new THREE.Mesh(g, material)
  mesh.receiveShadow = true
  if (rug) {
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y = (p.h + 0.15) * M
  } else mesh.position.set(0, (p.h / 2) * M, (size.d / 2 + 0.15) * M)
  return mesh
}

function mirrorOf(model: Model, root: THREE.Object3D): PlacedObject["mirror"] {
  const part = model.parts.find(
    (p) => p.geo.t === "prism" && model.mats[p.mat]?.k === "mirror"
  )
  if (part?.geo.t !== "prism") return undefined
  const outline = new THREE.Shape(
    part.geo.pts.map(([x, y]) => new THREE.Vector2(x * M, y * M))
  )
  const real = new Reflector(new THREE.ShapeGeometry(outline), {
    textureWidth: 1024,
    textureHeight: 1024,
    clipBias: 0.002,
    color: 0xd3dbdc,
  })
  const node = new THREE.Group()
  const [rx, ry, rz] = (part.rot ?? [0, 0, 0]).map(THREE.MathUtils.degToRad)
  node.position.set(part.at[0] * M, part.at[1] * M, part.at[2] * M)
  node.rotation.set(rx, ry, rz, "YXZ")
  real.position.z = (part.geo.d / 2 + 0.12) * M
  real.visible = false
  node.add(real)
  root.add(node)
  let still: THREE.Mesh | null = null
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.userData.kind === "mirror") still = o
  })
  return { real, still }
}

export function drop(piece: PlacedObject) {
  piece.mirror?.real.geometry.dispose()
  piece.mirror?.real.dispose()
}

const BLOT = new THREE.PlaneGeometry(1, 1)
let blots: THREE.Material | null = null
function blotMaterial() {
  if (blots) return blots
  const size = 128
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  const c = canvas.getContext("2d")!
  const image = c.createImageData(size, size)
  const edge = (t: number) =>
    Math.min(1, Math.max(0, Math.min(t, 1 - t) / 0.17))
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [a, b] = [edge((x + 0.5) / size), edge((y + 0.5) / size)]
      const k = a * a * (3 - 2 * a) * b * b * (3 - 2 * b)
      image.data[(y * size + x) * 4 + 3] = 255 * k
    }
  c.putImageData(image, 0, 0)
  blots = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas),
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  })
  return blots
}

const shapes = new Map<string, ProductObject>()

export function pieceNode(p: Placed, finish?: Finish): PlacedObject | null {
  const product = PRODUCTS.get(p.productId)
  if (!product) return null
  const size = sizeOfPlaced(p)
  const tint = finish?.tints?.[p.productId]
  const key = `${p.productId}|${size.w}|${size.d}|${size.h}|${tint ?? ""}`
  const model = modelOf(product, size, tint, true)
  const still = Object.keys(model.joints).length === 0
  let made: ProductObject
  if (still) {
    const first = shapes.get(key) ?? productObject(model)
    shapes.set(key, first)
    const root = first.root.clone(true)
    const bulbs: THREE.Mesh[] = []
    root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData.kind === "bulb") bulbs.push(o)
    })
    made = { root, moving: [], bulbs }
  } else made = productObject(model)
  const root = new THREE.Group()
  root.add(made.root)
  const plane = photoPlane(p)
  if (plane) root.add(plane)
  if (p.mount === "ceiling" && p.y + p.h < WALL - 3) {
    const drop = WALL - p.y - p.h
    const line = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, drop * M, 6),
      solid("#2c2c2c", 0.6)
    )
    line.position.y = (p.h + drop / 2) * M
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24),
      solid("#f1f0ec", 0.6)
    )
    cup.position.y = (p.h + drop - 1.5) * M
    root.add(line, cup)
  }
  let lamp: THREE.PointLight | undefined
  if (p.light) {
    const spot = model.light?.[0]
    lamp = new THREE.PointLight(
      "#ffd9a3",
      0,
      p.light === "ceiling" ? 9 : 5,
      1.7
    )
    const [lx, ly, lz] = spot?.at ?? [0, p.h * 0.75, 0]
    lamp.position.set(lx * M, ly * M, lz * M)
    root.add(lamp)
  }
  const mirror = mirrorOf(model, root)
  root.traverse((o) => {
    o.userData.piece = p.key
  })
  if (p.mount === "floor") {
    const blot = new THREE.Mesh(BLOT, blotMaterial())
    blot.rotation.x = -Math.PI / 2
    blot.position.y = 0.004
    blot.scale.set((size.w + 26) * M, (size.d + 26) * M, 1)
    blot.renderOrder = 1
    blot.raycast = () => {}
    root.add(blot)
  }
  const out: PlacedObject = {
    ...made,
    root,
    key: p.key,
    productId: p.productId,
    placed: p,
    ...(lamp ? { lamp } : {}),
    ...(mirror ? { mirror } : {}),
  }
  settle(out, p)
  return out
}

export function settle(o: PlacedObject, p: Placed) {
  o.placed = p
  o.root.position.set((p.x + p.w / 2) * M, p.y * M, (p.z + p.d / 2) * M)
  o.root.rotation.y = (p.turn * Math.PI) / 2
}

export function pieceKey(p: Placed, finish?: Finish) {
  return `${p.productId}|${Math.round(p.w)}|${Math.round(p.d)}|${Math.round(p.h)}|${finish?.tints?.[p.productId] ?? ""}`
}

function outdoors(
  spec: Composition["spec"],
  walls: WallObject[],
  root: THREE.Group,
  palette: Palette,
  doors: DoorObject[]
) {
  const { w, d } = spec
  const wood = solid("#b98a5a", 0.8)
  const steel = solid("#3b4045", 0.5)
  if (spec.outdoor === "garden") {
    const f = new Builder()
    const run = (
      len: number,
      put: (t: number, w: number, y0: number, y1: number, k: number) => void
    ) => {
      const n = Math.round(len / 13)
      for (let i = 0; i < n; i++)
        put((len / n) * i + 1, len / n - 2, 0, 92 - (i % 2) * 3, 0)
      put(0, len, 24, 31, 1)
      put(0, len, 68, 75, 1)
    }
    run(w, (t, s, y0, y1, k) => f.box(t, y0, -4 - k * 3, t + s, y1, -2 - k * 2))
    run(d, (t, s, y0, y1, k) => f.box(-4 - k * 3, y0, t, -2 - k * 2, y1, t + s))
    run(d, (t, s, y0, y1, k) =>
      f.box(w + 2 + k * 2, y0, t, w + 4 + k * 3, y1, t + s)
    )
    const gate = spec.openings[0]
    run(gate.at - gate.w / 2, (t, s, y0, y1, k) =>
      f.box(t, y0, d + 2 + k * 2, t + s, y1, d + 4 + k * 3)
    )
    root.add(f.mesh(wood))
    return
  }
  const glazed = spec.openings.some((o) => o.side === "back")
  if (glazed) walls.push(wallNode("back", spec, palette, undefined, doors))
  const f = new Builder()
  const rail = (
    len: number,
    put: (t: number, w: number, y0: number, y1: number) => void
  ) => {
    const n = Math.round(len / 11)
    for (let i = 0; i <= n; i++)
      put((len / n) * i - 0.5, i % 8 ? 1 : 2.4, 4, 98)
    put(0, len, 97, 101)
    put(0, len, 5, 7)
  }
  rail(d, (t, s, y0, y1) => f.box(-2, y0, t, 0, y1, t + s))
  rail(d, (t, s, y0, y1) => f.box(w, y0, t, w + 2, y1, t + s))
  rail(w, (t, s, y0, y1) => f.box(t, y0, d, t + s, y1, d + 2))
  root.add(f.mesh(steel))
}

export function buildRoom(input: RoomInput): RoomObject {
  const { composition: c, palette, finish } = input
  const { w, d, outdoor } = c.spec
  const root = new THREE.Group()
  root.name = input.id
  const kind: FloorTexture = finish?.floor ?? "planks"
  const tex = FLOORS[outdoor === "garden" ? "carpet" : kind]
  const ground = paint(
    `floor|${palette.floor}|${kind}|${outdoor ?? ""}`,
    () => ({
      color: outdoor === "garden" ? "#8cab62" : palette.floor,
      roughness: tex.rough,
      map: surfaceMap(
        `floor-${outdoor === "garden" ? "carpet" : kind}`,
        1024,
        tex.draw
      ),
    })
  )
  if (kind === "herringbone" && ground.map) ground.map.rotation = Math.PI / 4
  const floor = new Builder()
  floor.box(0, -9, 0, w, 0, d, tex.cm)
  const slab = floor.mesh(ground)
  slab.name = "floor"
  slab.userData.floor = true
  root.add(slab)
  const walls: WallObject[] = []
  const doors: DoorObject[] = []
  let ceiling: THREE.Mesh | null = null
  const apron: ApronPart[] = []
  if (outdoor) outdoors(c.spec, walls, root, palette, doors)
  else {
    for (const side of ["back", "left", "front", "right"] as Side[])
      walls.push(wallNode(side, c.spec, palette, finish, doors))
    const top = new Builder()
    top.box(-WALL_T, WALL, -WALL_T, w + WALL_T, WALL + 6, d + WALL_T)
    ceiling = top.mesh(
      paint("ceiling", () => ({
        color: "#f7f6f2",
        roughness: 0.95,
        emissive: "#fffaf0",
        emissiveIntensity: 0.2,
      })),
      false
    )
    ceiling.visible = false
    root.add(ceiling)
    const far = 700
    const across: [Side[], number, number][] = [
      [["left"], -far, 0],
      [[], 0, w],
      [["right"], w, w + far],
    ]
    const along: [Side[], number, number][] = [
      [["back"], -far, 0],
      [[], 0, d],
      [["front"], d, d + far],
    ]
    for (const [sx, x0, x1] of across)
      for (const [sz, z0, z1] of along) {
        const sides = [...sx, ...sz]
        if (!sides.length) continue
        const node = new THREE.Group()
        node.add(
          new Builder()
            .box(x0, -9, z0, x1, 0.05, z1, tex.cm)
            .mesh(ground, false),
          new Builder()
            .box(
              x0 - (sx.length ? 0 : WALL_T),
              WALL - 0.1,
              z0 - (sz.length ? 0 : WALL_T),
              x1 + (sx.length ? 0 : WALL_T),
              WALL + 5,
              z1 + (sz.length ? 0 : WALL_T)
            )
            .mesh(ceiling.material as THREE.Material, false)
        )
        node.visible = false
        root.add(node)
        apron.push({ node, sides })
      }
  }
  for (const x of walls) root.add(x.node)
  const pieces = new Map<string, PlacedObject>()
  for (const p of c.placed) {
    const node = pieceNode(p, finish)
    if (!node) continue
    pieces.set(p.key, node)
    root.add(node.root)
  }
  return { id: input.id, root, input, pieces, walls, doors, ceiling, apron }
}

export function solidsOf(room: RoomObject) {
  const out: { x0: number; x1: number; z0: number; z1: number }[] = []
  for (const { placed: p } of room.pieces.values()) {
    if (p.mount === "rug" || p.mount === "ceiling" || p.mount === "surface")
      continue
    if (p.y > 120 || p.h < 22) continue
    if (p.mount === "wall" && p.d < 20) continue
    out.push({ x0: p.x, x1: p.x + p.w, z0: p.z, z1: p.z + p.d })
  }
  return out
}

export const ceilingPaint = () =>
  cache.get("ceiling") as THREE.MeshStandardMaterial | undefined

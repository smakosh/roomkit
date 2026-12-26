import * as THREE from "three"

import { randomFrom } from "@/lib/model/mesh"
import type { Kind } from "@/lib/model/types"

type Paint = (c: CanvasRenderingContext2D, size: number) => void

const maps = new Map<string, THREE.CanvasTexture>()

function canvasMap(name: string, size: number, paint: Paint, data = false) {
  const hit = maps.get(name)
  if (hit) return hit
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  paint(canvas.getContext("2d")!, size)
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 8
  map.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace
  maps.set(name, map)
  return map
}

const grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`

const woodGrain: Paint = (c, s) => {
  c.fillStyle = grey(236)
  c.fillRect(0, 0, s, s)
  const rnd = randomFrom(11)
  for (let i = 0; i < 90; i++) {
    const x = rnd() * s
    const w = 1 + rnd() * 5
    c.strokeStyle = grey(150 + rnd() * 60, 0.05 + rnd() * 0.12)
    c.lineWidth = w
    c.beginPath()
    const amp = 2 + rnd() * 9
    const phase = rnd() * 6
    for (let y = -8; y <= s + 8; y += 8) {
      const px = x + Math.sin((y / s) * Math.PI * 2 + phase) * amp
      if (y < 0) c.moveTo(px, y)
      else c.lineTo(px, y)
    }
    c.stroke()
  }
  for (let i = 0; i < 700; i++) {
    c.fillStyle = grey(120, 0.05 + rnd() * 0.07)
    c.fillRect(rnd() * s, rnd() * s, 1, 6 + rnd() * 26)
  }
}

const weave: Paint = (c, s) => {
  c.fillStyle = grey(214)
  c.fillRect(0, 0, s, s)
  const n = 32
  const t = s / n
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const over = (x + y) % 2
      const g = c.createLinearGradient(
        x * t,
        y * t,
        over ? (x + 1) * t : x * t,
        over ? y * t : (y + 1) * t
      )
      g.addColorStop(0, grey(188))
      g.addColorStop(0.5, grey(250))
      g.addColorStop(1, grey(188))
      c.fillStyle = g
      c.fillRect(x * t + 0.4, y * t + 0.4, t - 0.8, t - 0.8)
    }
}

const rattan: Paint = (c, s) => {
  c.fillStyle = grey(120)
  c.fillRect(0, 0, s, s)
  const n = 10
  const t = s / n
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const over = (x + y) % 2
      const [w, h] = over ? [t * 1.02, t * 0.72] : [t * 0.72, t * 1.02]
      const g = c.createLinearGradient(
        x * t,
        y * t,
        over ? x * t : (x + 1) * t,
        over ? (y + 1) * t : y * t
      )
      g.addColorStop(0, grey(176))
      g.addColorStop(0.45, grey(255))
      g.addColorStop(1, grey(170))
      c.fillStyle = g
      c.fillRect(x * t + (t - w) / 2, y * t + (t - h) / 2, w, h)
    }
}

const noise =
  (lo: number, hi: number, grain: number, seed: number): Paint =>
  (c, s) => {
    const image = c.createImageData(s, s)
    const rnd = randomFrom(seed)
    const cells = Math.ceil(s / grain)
    const field = Float32Array.from({ length: cells * cells }, () => rnd())
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const v =
          field[
            (Math.floor(y / grain) % cells) * cells +
              (Math.floor(x / grain) % cells)
          ]
        const p = (y * s + x) * 4
        image.data[p] =
          image.data[p + 1] =
          image.data[p + 2] =
            lo + (hi - lo) * v
        image.data[p + 3] = 255
      }
    c.putImageData(image, 0, 0)
  }

const marble: Paint = (c, s) => {
  c.fillStyle = grey(250)
  c.fillRect(0, 0, s, s)
  const rnd = randomFrom(5)
  for (let i = 0; i < 26; i++) {
    c.strokeStyle = grey(150 + rnd() * 50, 0.1 + rnd() * 0.2)
    c.lineWidth = 0.6 + rnd() * 3
    c.beginPath()
    let [x, y] = [rnd() * s, rnd() * s]
    c.moveTo(x, y)
    for (let k = 0; k < 9; k++) {
      x += (rnd() - 0.3) * s * 0.18
      y += (rnd() - 0.4) * s * 0.18
      c.lineTo(x, y)
    }
    c.stroke()
  }
}

const grainOf = () => canvasMap("wood", 512, woodGrain)
const weaveOf = () => canvasMap("weave", 256, weave)
const rattanOf = () => canvasMap("rattan", 256, rattan)
const fuzzOf = () => canvasMap("fuzz", 256, noise(170, 255, 2, 3))
const hideOf = () => canvasMap("hide", 256, noise(205, 255, 5, 9))
const speckOf = () => canvasMap("speck", 256, noise(226, 255, 2, 21))
const marbleOf = () => canvasMap("marble", 512, marble)
const brushOf = () =>
  canvasMap(
    "brush",
    256,
    (c, s) => {
      c.fillStyle = grey(150)
      c.fillRect(0, 0, s, s)
      const rnd = randomFrom(2)
      for (let i = 0; i < 900; i++) {
        c.fillStyle = grey(90 + rnd() * 130, 0.2)
        c.fillRect(0, rnd() * s, s, 1)
      }
    },
    true
  )

export const CM_PER_REPEAT: Record<Kind, number> = {
  wood: 74,
  paint: 60,
  gloss: 60,
  metal: 40,
  chrome: 40,
  glass: 60,
  frosted: 60,
  mirror: 60,
  fabric: 11,
  leather: 24,
  velvet: 14,
  fur: 9,
  weave: 9,
  plastic: 60,
  ceramic: 60,
  stone: 90,
  paper: 12,
  leaf: 20,
  rubber: 60,
  bulb: 60,
  screen: 60,
}

const cache = new Map<Kind, THREE.Material>()

export function materialFor(kind: Kind): THREE.Material {
  const hit = cache.get(kind)
  if (hit) return hit
  const base = { vertexColors: true, side: THREE.DoubleSide }
  const std = (o: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ ...base, ...o })
  const make = (): THREE.Material => {
    switch (kind) {
      case "wood":
        return std({
          map: grainOf(),
          roughness: 0.62,
          bumpMap: grainOf(),
          bumpScale: 0.35,
        })
      case "gloss":
        return new THREE.MeshPhysicalMaterial({
          ...base,
          roughness: 0.16,
          clearcoat: 0.7,
          clearcoatRoughness: 0.08,
        })
      case "metal":
        return std({
          roughness: 0.46,
          metalness: 0.55,
          roughnessMap: brushOf(),
        })
      case "chrome":
        return std({ roughness: 0.16, metalness: 0.95 })
      case "glass":
        return new THREE.MeshPhysicalMaterial({
          ...base,
          transparent: true,
          opacity: 0.24,
          roughness: 0.04,
          metalness: 0,
          depthWrite: false,
        })
      case "frosted":
        return std({
          transparent: true,
          opacity: 0.86,
          roughness: 0.42,
          emissive: 0xffffff,
          emissiveIntensity: 0.06,
        })
      case "mirror":
        return std({ roughness: 0.14, metalness: 0.4, envMapIntensity: 1.4 })
      case "fabric":
        return std({
          map: weaveOf(),
          bumpMap: weaveOf(),
          bumpScale: 0.7,
          roughness: 0.96,
        })
      case "velvet":
        return new THREE.MeshPhysicalMaterial({
          ...base,
          map: fuzzOf(),
          roughness: 0.8,
          sheen: 1,
          sheenRoughness: 0.35,
          sheenColor: new THREE.Color(0xffffff),
        })
      case "leather":
        return std({
          map: hideOf(),
          bumpMap: hideOf(),
          bumpScale: 0.35,
          roughness: 0.52,
        })
      case "fur":
        return std({
          map: fuzzOf(),
          bumpMap: fuzzOf(),
          bumpScale: 1.8,
          roughness: 1,
        })
      case "weave":
        return std({
          map: rattanOf(),
          bumpMap: rattanOf(),
          bumpScale: 1.4,
          roughness: 0.82,
        })
      case "plastic":
        return std({ roughness: 0.38 })
      case "ceramic":
        return new THREE.MeshPhysicalMaterial({
          ...base,
          roughness: 0.24,
          clearcoat: 0.5,
          clearcoatRoughness: 0.2,
        })
      case "stone":
        return std({ map: marbleOf(), roughness: 0.3 })
      case "paper":
        return std({
          map: speckOf(),
          roughness: 0.94,
          emissive: 0xffe2b0,
          emissiveIntensity: 0,
        })
      case "leaf":
        return std({ roughness: 0.66 })
      case "rubber":
        return std({ roughness: 0.88 })
      case "bulb":
        return std({
          emissive: 0xffd9a0,
          emissiveIntensity: 0.4,
          roughness: 0.5,
        })
      case "screen":
        return std({ roughness: 0.12, metalness: 0.2 })
      default:
        return std({ roughness: 0.72 })
    }
  }
  const material = make()
  material.name = kind
  cache.set(kind, material)
  return material
}

export function surfaceMap(name: string, size: number, paint: Paint) {
  return canvasMap(`surface-${name}`, size, paint)
}

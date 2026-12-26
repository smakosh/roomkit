import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"

import type {
  From,
  HardwareKind,
  Manual,
  Pose,
  Step,
} from "@/lib/assembly/types"
import type { Model } from "@/lib/model/types"
import { materialFor } from "./materials"
import { partGeometry } from "./product"

export type Look = "drawing" | "real"

const TOWARD: Record<From, [number, number, number]> = {
  top: [0, 1, 0],
  bottom: [0, -1, 0],
  left: [-1, 0, 0],
  right: [1, 0, 0],
  front: [0, 0, 1],
  back: [0, 0, -1],
}

const LAY: Record<Pose, [number, number, number]> = {
  upright: [0, 0, 0],
  back: [-Math.PI / 2, 0, 0],
  front: [Math.PI / 2, 0, 0],
  side: [0, 0, Math.PI / 2],
  down: [Math.PI, 0, 0],
}

const out3 = (t: number) => 1 - (1 - t) ** 3
const soft = (t: number) => t * t * (3 - 2 * t)

interface Piece {
  id: string
  node: THREE.Group
  mesh: THREE.Mesh
  lines: THREE.LineSegments
  hull: THREE.Mesh
  box: THREE.Box3
  real: THREE.Material
  step: number
  order: number
}

interface Pin {
  node: THREE.Object3D
  at: THREE.Vector3
  axis: THREE.Vector3
  delay: number
}

export interface StageEvents {
  onProgress?: (t: number) => void
  onDone?: () => void
}

const INK = "#141414"
const paper = new THREE.MeshBasicMaterial({
  color: "#ffffff",
  polygonOffset: true,
  polygonOffsetFactor: 1.4,
  polygonOffsetUnits: 1.4,
})
const fresh = new THREE.MeshBasicMaterial({
  color: "#ffdb00",
  polygonOffset: true,
  polygonOffsetFactor: 1.4,
  polygonOffsetUnits: 1.4,
})
const ink = new THREE.LineBasicMaterial({ color: INK })
const swell = { value: 0.002 }
const shadowInk = new THREE.MeshBasicMaterial({
  color: INK,
  side: THREE.BackSide,
})
shadowInk.onBeforeCompile = (shader) => {
  shader.uniforms.swell = swell
  shader.vertexShader = `uniform float swell;\n${shader.vertexShader.replace(
    "#include <begin_vertex>",
    "vec3 transformed = position + normalize(normal) * swell;"
  )}`
}

const steel = new THREE.MeshStandardMaterial({
  color: "#b9bdc1",
  metalness: 0.9,
  roughness: 0.28,
})
const beech = new THREE.MeshStandardMaterial({
  color: "#d8b07a",
  roughness: 0.7,
})
const nylon = new THREE.MeshStandardMaterial({
  color: "#f1f1ee",
  roughness: 0.5,
})

const WOODEN: HardwareKind[] = ["dowel"]
const PLASTIC: HardwareKind[] = ["plug", "glide", "wall-plug", "foot", "caster"]

function hardware(kind: HardwareKind, look: Look) {
  const g = new THREE.Group()
  const real = WOODEN.includes(kind)
    ? beech
    : PLASTIC.includes(kind)
      ? nylon
      : steel
  const add = (geo: THREE.BufferGeometry, y = 0) => {
    const mesh = new THREE.Mesh(geo, look === "real" ? real : fresh)
    mesh.position.y = y
    g.add(mesh)
    if (look === "drawing") {
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 46), ink)
      line.position.y = y
      g.add(line)
    }
  }
  const rod = (r: number, h: number, y = 0, n = 14, r2 = r) =>
    add(new THREE.CylinderGeometry(r, r2, h, n), y)
  switch (kind) {
    case "dowel":
      rod(0.011, 0.085, 0, 10)
      break
    case "cam-lock":
      rod(0.02, 0.026, 0, 20)
      add(new THREE.BoxGeometry(0.03, 0.005, 0.006), 0.014)
      break
    case "nail":
      rod(0.004, 0.06, 0, 8, 0.0015)
      rod(0.01, 0.003, 0.03, 12)
      break
    case "washer":
    case "nut":
      rod(0.02, 0.01, 0, kind === "nut" ? 6 : 20)
      break
    case "barrel-nut":
      rod(0.015, 0.04, 0, 16)
      break
    case "angle":
    case "plate":
    case "hinge":
    case "rail":
      add(
        new THREE.BoxGeometry(
          kind === "rail" ? 0.02 : 0.05,
          0.008,
          kind === "rail" ? 0.24 : 0.05
        )
      )
      rod(0.007, 0.012, 0.006, 10)
      break
    case "glide":
    case "plug":
    case "foot":
      rod(0.022, 0.014, 0, 20)
      break
    case "shelf-pin":
      rod(0.007, 0.03, 0, 12)
      rod(0.013, 0.006, 0.012, 16)
      break
    default:
      rod(0.0075, 0.075, -0.012, 12, 0.004)
      rod(0.016, 0.012, 0.03, kind === "bolt" ? 18 : 16)
  }
  g.traverse((o) => (o.renderOrder = 4))
  return g
}

export class AssemblyStage {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.02, 100)
  readonly controls: OrbitControls
  private turntable = new THREE.Group()
  private bench = new THREE.Group()
  private pieces: Piece[] = []
  private manual: Manual | null = null
  private kinds = new Map<string, HardwareKind>()
  private index = 0
  private time = 0
  private span = 1
  private playing = false
  private pins: Pin[] = []
  private look: Look = "drawing"
  private pose = new THREE.Quaternion()
  private poseFrom = new THREE.Quaternion()
  private lift = 0
  private liftFrom = 0
  private aim = { target: new THREE.Vector3(), dist: 3 }
  private aimFrom = { target: new THREE.Vector3(), dist: 3 }
  private frame = 0
  private last = 0
  private dirty = true
  private held = false
  private gone = false
  private off: (() => void)[] = []
  private floor: THREE.Mesh
  private sun = new THREE.DirectionalLight("#ffffff", 2)
  private paperColor = "#ffffff"
  rate = 1

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly events: StageEvents = {}
  ) {
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    }))
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    r.setClearColor(0, 0)
    r.toneMapping = THREE.NeutralToneMapping
    r.shadowMap.enabled = true
    const pmrem = new THREE.PMREMGenerator(r)
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture
    this.scene.environmentIntensity = 0.75
    pmrem.dispose()
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    this.sun.shadow.normalBias = 0.02
    this.floor = new THREE.Mesh(
      new THREE.CircleGeometry(6, 64),
      new THREE.ShadowMaterial({ opacity: 0.16 })
    )
    this.floor.rotation.x = -Math.PI / 2
    this.floor.receiveShadow = true
    this.scene.add(this.bench, this.sun, this.sun.target, this.floor)
    this.bench.add(this.turntable)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.minPolarAngle = 0.2
    this.controls.maxPolarAngle = 1.62
    this.controls.addEventListener("change", () => (this.dirty = true))
    this.controls.addEventListener("start", () => (this.held = true))
    const ro = new ResizeObserver(() => this.resize())
    ro.observe(canvas.parentElement ?? canvas)
    this.off.push(() => ro.disconnect())
    this.resize()
    this.tick = this.tick.bind(this)
    this.frame = requestAnimationFrame(this.tick)
  }

  resize() {
    const box = this.canvas.parentElement ?? this.canvas
    const [w, h] = [Math.max(1, box.clientWidth), Math.max(1, box.clientHeight)]
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.dirty = true
  }

  setInk(line: string, face: string) {
    ink.color.set(line)
    shadowInk.color.set(line)
    paper.color.set(face)
    this.paperColor = face
    this.dirty = true
  }

  load(model: Model, manual: Manual) {
    this.turntable.clear()
    this.pieces = []
    this.manual = manual
    this.kinds = new Map(manual.hardware.map((h) => [h.code, h.kind]))
    const at = new Map<string, [number, number]>()
    manual.steps.forEach((s, i) =>
      s.parts.forEach((id, k) => at.set(id, [i, k]))
    )
    const first = manual.steps.findIndex((x) => x.parts.length)
    for (const part of model.parts) {
      const { geometry, kind } = partGeometry(model, part)
      const real = materialFor(kind)
      const mesh = new THREE.Mesh(geometry, paper)
      const lines = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry, 33),
        ink
      )
      const hull = new THREE.Mesh(geometry, shadowInk)
      const node = new THREE.Group()
      node.add(mesh, lines, hull)
      this.turntable.add(node)
      geometry.computeBoundingBox()
      const [when, order] = at.get(part.id) ?? [manual.steps.length - 1, 0]
      const step = when === first ? 0 : when
      this.pieces.push({
        id: part.id,
        node,
        mesh,
        lines,
        hull,
        box: geometry.boundingBox!.clone(),
        real,
        step,
        order,
      })
    }
    this.index = 0
    this.held = false
    this.setLook(this.look)
    this.go(0, true)
  }

  setLook(look: Look) {
    this.look = look
    for (const p of this.pieces) this.dress(p)
    this.floor.visible = look === "real"
    this.buildPins()
    this.dirty = true
  }

  private dress(p: Piece) {
    const now = p.step === this.index && this.time < this.span
    p.mesh.material = this.look === "real" ? p.real : now ? fresh : paper
    p.mesh.castShadow = this.look === "real"
    p.mesh.receiveShadow = this.look === "real"
    p.lines.visible = this.look === "drawing"
    p.hull.visible = this.look === "drawing"
  }

  get step(): Step | undefined {
    return this.manual?.steps[this.index]
  }

  private placedBox(upto: number, pose: THREE.Quaternion) {
    const box = new THREE.Box3()
    const v = new THREE.Vector3()
    for (const p of this.pieces) {
      if (p.step > upto) continue
      for (let i = 0; i < 8; i++) {
        v.set(
          i & 1 ? p.box.max.x : p.box.min.x,
          i & 2 ? p.box.max.y : p.box.min.y,
          i & 4 ? p.box.max.z : p.box.min.z
        ).applyQuaternion(pose)
        box.expandByPoint(v)
      }
    }
    if (box.isEmpty())
      box.set(
        new THREE.Vector3(-0.4, 0, -0.4),
        new THREE.Vector3(0.4, 0.4, 0.4)
      )
    return box
  }

  go(index: number, instant = false) {
    const steps = this.manual?.steps
    if (!steps) return
    this.index = Math.min(steps.length - 1, Math.max(0, index))
    const s = steps[this.index]
    const next = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(...LAY[s.pose])
    )
    this.poseFrom.copy(instant ? next : this.turntable.quaternion)
    this.pose.copy(next)
    const box = this.placedBox(this.index, next)
    this.liftFrom = instant ? -box.min.y : this.turntable.position.y
    this.lift = -box.min.y
    const mid = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())
    this.aimFrom = {
      target: this.controls.target.clone(),
      dist: this.camera.position.distanceTo(this.controls.target),
    }
    const r = Math.max(0.24, size.length() / 2)
    this.aim = {
      target: new THREE.Vector3(mid.x, size.y / 2, mid.z),
      dist:
        (r * 1.24) /
        Math.sin((this.camera.fov * Math.PI) / 360) /
        Math.min(1, this.camera.aspect),
    }
    if (instant || this.aimFrom.dist < 0.01) {
      this.aimFrom = { target: this.aim.target.clone(), dist: this.aim.dist }
      const dir = new THREE.Vector3(0.62, 0.42, 0.78).normalize()
      this.controls.target.copy(this.aim.target)
      this.camera.position
        .copy(this.aim.target)
        .addScaledVector(dir, this.aim.dist)
    }
    this.held = false
    this.controls.minDistance = r * 0.7
    this.controls.maxDistance = this.aim.dist * 2.4
    this.sun.position.set(mid.x + r * 1.6, r * 4, mid.z + r * 2.2)
    this.sun.target.position.set(mid.x, 0, mid.z)
    const c = this.sun.shadow.camera
    c.left = c.bottom = -r * 2
    c.right = c.top = r * 2
    c.far = r * 12
    c.updateProjectionMatrix()
    this.time = 0
    this.buildPins()
    const n = this.pieces.filter((p) => p.step === this.index).length
    const parts = n ? 0.9 + Math.min(2.2, n * 0.22) : 0
    this.span =
      0.55 +
      parts +
      (this.pins.length ? 1.1 + Math.min(1.4, this.pins.length * 0.05) : 0.35)
    for (const p of this.pieces) this.dress(p)
    this.dirty = true
  }

  private buildPins() {
    for (const p of this.pins) this.turntable.remove(p.node)
    this.pins = []
    const s = this.step
    if (!s) return
    const mine = this.pieces.filter((p) => p.step === this.index)
    const others = this.pieces.filter((p) => p.step < this.index)
    let pool = this.contacts(mine, [...others, ...mine])
    if (!pool.length) {
      const near = this.pieces.filter((p) => p.step === this.index - 1)
      pool = this.contacts(near.length ? near : others, others)
    }
    if (!pool.length)
      for (const p of (mine.length ? mine : others).slice(0, 4)) {
        const c = p.box.getCenter(new THREE.Vector3())
        pool.push({
          at: c.setY(p.box.max.y),
          axis: new THREE.Vector3(0, 1, 0),
          along: new THREE.Vector3(0.1, 0, 0),
        })
      }
    if (!pool.length) return
    const grow = Math.min(3.4, Math.max(1.15, this.aim.dist * 0.42))
    let k = 0
    for (const [code, count] of s.hw) {
      const kind = this.kinds.get(code) ?? "screw"
      if (kind === "hex-key" || kind === "spanner") continue
      const n = Math.min(24, count)
      for (let i = 0; i < n; i++) {
        const spot = pool[i % pool.length]
        const row = Math.floor(i / pool.length)
        const rows = Math.ceil(n / pool.length)
        const t =
          rows > 1 ? (row / (rows - 1) - 0.5) * 0.82 : ((k % 3) - 1) * 0.2
        const node = hardware(kind, this.look)
        node.scale.setScalar(grow)
        node.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          spot.axis
        )
        const at = spot.at.clone().addScaledVector(spot.along, t)
        this.turntable.add(node)
        this.pins.push({
          node,
          at,
          axis: spot.axis,
          delay: Math.min(1, i / Math.max(6, n)),
        })
      }
      k++
    }
  }

  private contacts(a: Piece[], b: Piece[]) {
    const out: {
      at: THREE.Vector3
      axis: THREE.Vector3
      along: THREE.Vector3
    }[] = []
    const seen = new Set<string>()
    for (const p of a)
      for (const q of b) {
        if (p === q) continue
        const id = [p.id, q.id].sort().join("|")
        if (seen.has(id)) continue
        seen.add(id)
        const x = p.box
          .clone()
          .expandByScalar(0.006)
          .intersect(q.box.clone().expandByScalar(0.006))
        if (x.isEmpty()) continue
        const size = x.getSize(new THREE.Vector3())
        const at = x.getCenter(new THREE.Vector3())
        const dims = [size.x, size.y, size.z]
        const thin = dims.indexOf(Math.min(...dims))
        const long = dims.indexOf(Math.max(...dims))
        const axis = new THREE.Vector3()
        axis.setComponent(thin, 1)
        const from = this.step
          ? new THREE.Vector3(...TOWARD[this.step.from])
          : axis
        if (axis.dot(from) < 0) axis.negate()
        else if (axis.dot(from) === 0) {
          const out2 = at.clone().sub(p.box.getCenter(new THREE.Vector3()))
          if (axis.dot(out2) < 0) axis.negate()
        }
        const along = new THREE.Vector3()
        along.setComponent(long, dims[long])
        out.push({ at, axis, along })
        if (out.length > 40) return out
      }
    return out
  }

  play(on = true) {
    this.playing = on
    if (on && this.time >= this.span) this.time = 0
    this.last = performance.now()
    this.dirty = true
  }

  seek(t: number) {
    this.time = Math.min(1, Math.max(0, t)) * this.span
    for (const p of this.pieces) this.dress(p)
    this.dirty = true
  }

  finish() {
    this.time = this.span
    for (const p of this.pieces) this.dress(p)
    this.events.onProgress?.(1)
    this.dirty = true
  }

  private pose3d() {
    const s = this.step
    if (!s) return
    const turn = soft(Math.min(1, this.time / 0.55))
    this.turntable.quaternion.slerpQuaternions(this.poseFrom, this.pose, turn)
    this.turntable.position.y =
      this.liftFrom + (this.lift - this.liftFrom) * turn
    if (!this.held) {
      const k = soft(Math.min(1, this.time / 0.9))
      const dir = this.camera.position
        .clone()
        .sub(this.controls.target)
        .normalize()
      this.controls.target.lerpVectors(this.aimFrom.target, this.aim.target, k)
      const dist = this.aimFrom.dist + (this.aim.dist - this.aimFrom.dist) * k
      this.camera.position.copy(this.controls.target).addScaledVector(dir, dist)
    }
    const mine = this.pieces.filter((p) => p.step === this.index)
    const room = this.aim.dist * 0.16
    const way = new THREE.Vector3(...TOWARD[s.from])
    const partsEnd =
      this.span -
      (this.pins.length ? 1.1 + Math.min(1.4, this.pins.length * 0.05) : 0.35)
    const flight = 0.9
    for (const p of this.pieces) {
      if (p.step > this.index) {
        p.node.visible = false
        continue
      }
      p.node.position.set(0, 0, 0)
      p.node.visible = true
      if (p.step < this.index) continue
      const spread = Math.max(0, partsEnd - 0.55 - flight)
      const start =
        0.55 + (mine.length > 1 ? (p.order / (mine.length - 1)) * spread : 0)
      const t = Math.min(1, Math.max(0, (this.time - start) / flight))
      p.node.visible = this.time >= start - 0.12
      p.node.position.copy(way).multiplyScalar((1 - out3(t)) * room)
    }
    for (const pin of this.pins) {
      const start =
        partsEnd - 0.1 + pin.delay * Math.max(0.2, this.span - partsEnd - 0.9)
      const t = Math.min(1, Math.max(0, (this.time - start) / 0.75))
      pin.node.visible = this.time > start - 0.05 && t < 1
      pin.node.position
        .copy(pin.at)
        .addScaledVector(pin.axis, (1 - soft(t)) * this.aim.dist * 0.055)
      pin.node.rotateY(this.playing ? 0.12 : 0)
    }
  }

  private tick(now: number) {
    if (this.gone) return
    this.frame = requestAnimationFrame(this.tick)
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.controls.update()
    if (this.playing && this.manual) {
      const before = this.time
      this.time = Math.min(this.span, this.time + dt * this.rate)
      this.events.onProgress?.(this.time / this.span)
      this.dirty = true
      if (before < this.span && this.time >= this.span) {
        for (const p of this.pieces) this.dress(p)
        this.playing = false
        this.events.onDone?.()
      }
    }
    if (!this.dirty) return
    this.pose3d()
    swell.value = this.camera.position.distanceTo(this.controls.target) * 0.0014
    this.renderer.render(this.scene, this.camera)
    this.dirty = false
  }

  dispose() {
    this.gone = true
    cancelAnimationFrame(this.frame)
    for (const f of this.off) f()
    this.controls.dispose()
    for (const p of this.pieces) {
      p.mesh.geometry.dispose()
      p.lines.geometry.dispose()
    }
    this.scene.environment?.dispose()
    this.renderer.dispose()
  }
}

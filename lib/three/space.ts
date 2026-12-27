import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"

import { WALL, WALL_T, type Side } from "@/lib/layout"
import type { Quarter } from "@/lib/scene"
import type { Lighting, Turn } from "@/lib/types"
import { materialFor } from "./materials"
import { M } from "./product"
import {
  buildRoom,
  ceilingPaint,
  drop,
  photoListeners,
  pieceKey,
  pieceNode,
  settle,
  solidsOf,
  type PlacedObject,
  type RoomInput,
  type RoomObject,
  type WallObject,
} from "./room"

export type SpaceMode = "orbit" | "walk"
export type Angle = "corner" | "front" | "above"

const PHOTO = 3 / 2
const EYE_FOV = 44
const ORBIT_FOV = 38
const WALK_FOV = 68
const UP = new THREE.Vector3(0, 1, 0)

const SIDE: Side[] = ["back", "left", "front", "right"]
const GRID = [0.1, 0.5, 0.9]

export interface Picture {
  image: string
  keys: string[]
}

export interface SpaceRoom extends RoomInput {
  x: number
  z: number
  turn: Turn
  quarter?: Quarter
}

export interface Hall {
  x0: number
  x1: number
  z0: number
  z1: number
  north: [number, number][]
  south: [number, number][]
}

export interface Look {
  roomId: string
  key: string
  productId: string
  action: "open" | "close" | "on" | "off" | null
}

export interface SpaceOptions {
  inPage?: boolean
  onSelect?: (roomId: string, key: string | null) => void
  onMove?: (roomId: string, key: string, x: number, z: number) => void
  onMoveEnd?: () => void
  onLook?: (look: Look | null) => void
  onRoom?: (roomId: string | null) => void
  onLock?: (locked: boolean) => void
}

interface Mood {
  sun: string
  sunK: number
  env: number
  sky: [string, string]
  lamps: number
  bulb: number
  exposure: number
  fill: [color: string, k: number]
}

const MOODS: Record<Lighting, Mood> = {
  daylight: {
    sun: "#fff6e8",
    sunK: 2.1,
    env: 0.6,
    sky: ["#8fc4ea", "#eef7fc"],
    lamps: 0,
    bulb: 0.35,
    exposure: 0.96,
    fill: ["#ffffff", 0.27],
  },
  golden: {
    sun: "#ffb765",
    sunK: 3.2,
    env: 0.48,
    sky: ["#f3a765", "#ffe6bd"],
    lamps: 0.35,
    bulb: 1.6,
    exposure: 1.02,
    fill: ["#ffe3bf", 0.4],
  },
  evening: {
    sun: "#7f86cf",
    sunK: 0.5,
    env: 0.2,
    sky: ["#3d4a7d", "#f2b28c"],
    lamps: 1,
    bulb: 4,
    exposure: 1.14,
    fill: ["#ffe4c8", 0.5],
  },
  night: {
    sun: "#5c74c4",
    sunK: 0.22,
    env: 0.09,
    sky: ["#070b1a", "#1f2b4d"],
    lamps: 1.1,
    bulb: 5,
    exposure: 1.2,
    fill: ["#c4cdf5", 0.12],
  },
}

const EYE = 1.62
const BODY = 0.22
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

interface Block {
  x0: number
  x1: number
  z0: number
  z1: number
}

interface Press {
  id: number
  from: [x: number, y: number]
  x: number
  y: number
  at: number
  tap: boolean
  look: boolean
}

export class Space {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200)
  readonly controls: OrbitControls
  rooms = new Map<string, RoomObject>()
  mode: SpaceMode = "orbit"
  private spots = new Map<string, SpaceRoom>()
  private hall: Hall | null = null
  private hallNode = new THREE.Group()
  private sun = new THREE.DirectionalLight()
  private fill = new THREE.HemisphereLight("#ffffff", "#c9b9a4", 0.5)
  private mood: Mood = MOODS.daylight
  private lighting: Lighting = "daylight"
  private lampsOff = new Set<string>()
  private lampsOn = new Set<string>()
  private frame = 0
  private last = 0
  private dirty = true
  private keys = new Set<string>()
  private stick = { x: 0, y: 0 }
  private yaw = 0
  private pitch = 0
  private speed = new THREE.Vector3()
  private bob = 0
  private blocks: Block[] = []
  private flight: {
    from: THREE.Vector3
    to: THREE.Vector3
    q0: THREE.Quaternion
    q1: THREE.Quaternion
    fov: [number, number]
    via?: THREE.Vector3
    t: number
    ms: number
    done?: () => void
  } | null = null
  private outline: THREE.LineSegments
  private selected: { roomId: string; key: string } | null = null
  private drag: {
    roomId: string
    key: string
    plane: THREE.Plane
    offset: THREE.Vector3
    moved: boolean
  } | null = null
  private down: Press | null = null
  private lookAt = 0
  private lastLook = ""
  private here: string | null | undefined = undefined
  private ray = new THREE.Raycaster()
  private calm: boolean
  private gone = false
  private low = false
  private arriving = false
  private plan = ""
  private listeners: (() => void)[] = []

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly events: SpaceOptions = {}
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    })
    const r = this.renderer
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFShadowMap
    r.toneMapping = THREE.NeutralToneMapping
    r.setClearColor(0x000000, 0)
    const pmrem = new THREE.PMREMGenerator(r)
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture
    pmrem.dispose()
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0003
    this.sun.shadow.normalBias = 0.018
    this.scene.add(this.sun, this.sun.target, this.fill, this.hallNode)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.09
    this.controls.maxPolarAngle = Math.PI * 0.485
    this.controls.minDistance = 1.2
    this.controls.zoomToCursor = true
    this.controls.addEventListener("change", () => (this.dirty = true))
    this.touch()
    this.outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({
        color: "#0058a3",
        linewidth: 2,
        transparent: true,
        depthTest: false,
      })
    )
    this.outline.renderOrder = 10
    this.outline.visible = false
    this.scene.add(this.outline)
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    this.listen()
    const repaint = () => (this.dirty = true)
    photoListeners.add(repaint)
    this.listeners.push(() => photoListeners.delete(repaint))
    this.resize()
    this.last = performance.now()
    this.tick = this.tick.bind(this)
    this.frame = requestAnimationFrame(this.tick)
  }

  private on<K extends keyof WindowEventMap>(
    target: EventTarget,
    type: K | string,
    fn: (e: never) => void,
    options?: AddEventListenerOptions
  ) {
    target.addEventListener(type, fn as EventListener, options)
    this.listeners.push(() =>
      target.removeEventListener(type, fn as EventListener, options)
    )
  }

  private listen() {
    const c = this.canvas
    this.on(window, "pointerdown", (e: PointerEvent) => this.pinch(e), {
      capture: true,
    })
    this.on(c, "pointerdown", (e: PointerEvent) => this.press(e))
    this.on(window, "pointermove", (e: PointerEvent) => this.move(e))
    this.on(window, "pointerup", (e: PointerEvent) => this.release(e))
    this.on(window, "pointercancel", (e: PointerEvent) => this.release(e, true))
    this.on(window, "keydown", (e: KeyboardEvent) => {
      if (this.mode !== "walk") return
      const el = e.target as HTMLElement | null
      if (el?.closest("input,textarea,select,[contenteditable],[role=dialog]"))
        return
      const k = e.code
      if (/^(Key[WASDQE]|Arrow|Shift|Space)/.test(k)) {
        if (/^(Arrow|Space)/.test(k)) e.preventDefault()
        if (k === "KeyE" && !e.repeat) this.interact()
        this.keys.add(k)
      }
    })
    this.on(window, "keyup", (e: KeyboardEvent) => this.keys.delete(e.code))
    this.on(window, "blur", () => this.keys.clear())
    this.on(document, "pointerlockchange", () =>
      this.events.onLock?.(document.pointerLockElement === c)
    )
    const ro = new ResizeObserver(() => this.resize())
    ro.observe(c.parentElement ?? c)
    this.listeners.push(() => ro.disconnect())
  }

  resize() {
    const box = this.canvas.parentElement ?? this.canvas
    const [w, h] = [Math.max(1, box.clientWidth), Math.max(1, box.clientHeight)]
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.dirty = true
  }

  setRooms(list: SpaceRoom[], hall: Hall | null = null, focus?: string) {
    const stood = this.standing()
    const keep = new Set(list.map((r) => r.id))
    for (const [id, room] of this.rooms)
      if (!keep.has(id)) {
        this.scene.remove(room.root)
        for (const p of room.pieces.values()) drop(p)
        this.rooms.delete(id)
        this.spots.delete(id)
      }
    let changed = false
    for (const input of list) {
      const old = this.rooms.get(input.id)
      const shell = (r: RoomInput) =>
        JSON.stringify([
          r.composition.spec,
          r.palette,
          r.finish?.floor,
          r.finish?.wall,
        ])
      if (old && shell(old.input) === shell(input)) this.sync(old, input)
      else {
        if (old) {
          this.scene.remove(old.root)
          for (const p of old.pieces.values()) drop(p)
        }
        const room = buildRoom(input)
        this.rooms.set(input.id, room)
        this.scene.add(room.root)
        changed = true
      }
      this.spots.set(input.id, input)
      const { root } = this.rooms.get(input.id)!
      const { w, d } = input.composition.spec
      if (input.turn === 2) {
        root.rotation.y = Math.PI
        root.position.set((input.x + w) * M, 0, (input.z + d) * M)
      } else {
        root.rotation.y = 0
        root.position.set(input.x * M, 0, input.z * M)
      }
    }
    const nextHall = JSON.stringify(hall)
    if (nextHall !== JSON.stringify(this.hall)) {
      this.hall = hall
      this.buildHall(list[0])
      changed = true
    }
    this.scene.updateMatrixWorld(true)
    for (const room of this.rooms.values())
      for (const d of room.doors)
        d.node.localToWorld(d.at.copy(d.node.userData.middle as THREE.Vector3))
    this.mapBlocks()
    this.light()
    this.outlineAt()
    const plan = JSON.stringify([
      list.map(({ id, x, z, turn, composition: { spec } }) => [
        id,
        x,
        z,
        turn,
        spec.w,
        spec.d,
      ]),
      hall,
    ])
    if (plan !== this.plan) {
      this.plan = plan
      if (this.mode === "walk") this.settleWalker(stood, focus)
    }
    this.dirty = true
    return changed
  }

  private standing() {
    if (this.mode !== "walk") return null
    const at = (this.flight?.to ?? this.camera.position).clone()
    const id = this.roomAt(at)
    const root = id && this.rooms.get(id)?.root
    if (!root) return null
    return { id, at: root.worldToLocal(at), yaw: this.yaw - root.rotation.y }
  }

  private roomAt(p: THREE.Vector3) {
    for (const [id, s] of this.spots) {
      const { w, d } = this.rooms.get(id)!.input.composition.spec
      if (
        p.x > s.x * M &&
        p.x < (s.x + w) * M &&
        p.z > s.z * M &&
        p.z < (s.z + d) * M
      )
        return id
    }
    return null
  }

  private settleWalker(stood: ReturnType<Space["standing"]>, focus?: string) {
    const room = stood && this.rooms.get(stood.id)
    if (!stood || !room) return this.visit(focus)
    const { w, d } = room.input.composition.spec
    const { at } = stood
    at.x = Math.min(w * M - BODY, Math.max(BODY, at.x))
    at.z = Math.min(d * M - BODY, Math.max(BODY, at.z))
    room.root.localToWorld(at)
    this.push(at)
    if (this.roomAt(at) !== stood.id) return this.visit(stood.id)
    this.stand(at, stood.yaw + room.root.rotation.y, this.pitch)
  }

  private stand(at: THREE.Vector3, yaw: number, pitch = -0.05) {
    if (this.arriving) this.indoors()
    this.flight = null
    this.lens(WALK_FOV)
    this.speed.set(0, 0, 0)
    this.yaw = yaw
    this.pitch = pitch
    this.camera.position.set(at.x, EYE, at.z)
    this.camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ"))
    this.lookAt = 0
    this.here = undefined
    this.dirty = true
  }

  visit(id?: string) {
    if (!this.rooms.size) return
    if (this.mode !== "walk") return this.frameAll(false, id)
    const at = this.entry(id)
    this.stand(new THREE.Vector3(at.x, EYE, at.z), at.yaw)
  }

  private sync(room: RoomObject, input: RoomInput) {
    const next = new Set<string>()
    for (const p of input.composition.placed) {
      next.add(p.key)
      const had = room.pieces.get(p.key)
      if (
        had &&
        pieceKey(had.placed, room.input.finish) === pieceKey(p, input.finish)
      ) {
        settle(had, p)
        continue
      }
      if (had) {
        room.root.remove(had.root)
        drop(had)
      }
      const node = pieceNode(p, input.finish)
      if (!node) continue
      room.pieces.set(p.key, node)
      room.root.add(node.root)
    }
    for (const [key, had] of room.pieces)
      if (!next.has(key)) {
        room.root.remove(had.root)
        drop(had)
        room.pieces.delete(key)
      }
    room.input = input
  }

  private buildHall(sample?: SpaceRoom) {
    this.hallNode.clear()
    const h = this.hall
    if (!h) return
    const wood = new THREE.MeshStandardMaterial({
      color: sample?.palette.floor ?? "#d6b98f",
      roughness: 0.6,
    })
    const paint = new THREE.MeshStandardMaterial({
      color: "#f3f1ec",
      roughness: 0.92,
    })
    const box = (
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      m: THREE.Material,
      name: string
    ) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry((x1 - x0) * M, (y1 - y0) * M, (z1 - z0) * M),
        m
      )
      mesh.position.set(
        ((x0 + x1) / 2) * M,
        ((y0 + y1) / 2) * M,
        ((z0 + z1) / 2) * M
      )
      mesh.receiveShadow = true
      mesh.castShadow = name !== "floor"
      mesh.name = name
      this.hallNode.add(mesh)
      return mesh
    }
    box(h.x0, -9, h.z0 - WALL_T, h.x1, 0, h.z1 + WALL_T, wood, "floor")
    for (const [a, b] of h.north)
      box(a, 0, h.z0 - WALL_T, b, WALL, h.z0, paint, "north")
    for (const [a, b] of h.south)
      box(a, 0, h.z1, b, WALL, h.z1 + WALL_T, paint, "south")
    box(
      h.x0 - WALL_T,
      0,
      h.z0 - WALL_T,
      h.x0,
      WALL,
      h.z1 + WALL_T,
      paint,
      "west"
    )
    box(
      h.x1,
      0,
      h.z0 - WALL_T,
      h.x1 + WALL_T,
      WALL,
      h.z1 + WALL_T,
      paint,
      "east"
    )
    box(
      h.x0 - WALL_T,
      WALL,
      h.z0 - WALL_T,
      h.x1 + WALL_T,
      WALL + 6,
      h.z1 + WALL_T,
      paint,
      "ceiling"
    )
  }

  setLighting(lighting: Lighting) {
    this.lighting = lighting
    this.mood = MOODS[lighting]
    this.lampsOff.clear()
    this.lampsOn.clear()
    this.light()
    this.dirty = true
  }

  private bounds() {
    const box = new THREE.Box3()
    for (const [id, s] of this.spots) {
      const { w, d } = this.rooms.get(id)!.input.composition.spec
      box.expandByPoint(new THREE.Vector3(s.x * M, 0, s.z * M))
      box.expandByPoint(new THREE.Vector3((s.x + w) * M, 2.5, (s.z + d) * M))
    }
    if (this.hall) {
      const h = this.hall
      box.expandByPoint(new THREE.Vector3(h.x0 * M, 0, h.z0 * M))
      box.expandByPoint(new THREE.Vector3(h.x1 * M, 2.5, h.z1 * M))
    }
    return box
  }

  private light() {
    const m = this.mood
    const box = this.bounds()
    if (box.isEmpty()) return
    const c = box.getCenter(new THREE.Vector3())
    const r = box.getSize(new THREE.Vector3()).length() / 2
    const walk = this.mode === "walk" && !this.arriving
    this.sun.color.set(m.sun)
    this.sun.intensity = m.sunK * (walk ? 1.7 : 1)
    if (walk) this.sun.position.set(c.x + r * 0.5, r * 0.9 + 1, c.z - r * 1.5)
    else {
      const from = new THREE.Vector3(r * 0.75, r * 2 + 2, r * 1.15)
      const [only] = this.spots.size === 1 ? this.spots.values() : []
      for (let q = only?.quarter ?? 0; q > 0; q--)
        from.set(-from.z, from.y, from.x)
      this.sun.position.set(c.x + from.x, from.y, c.z + from.z)
    }
    this.sun.target.position.copy(c).setY(0)
    const s = this.sun.shadow.camera
    s.left = s.bottom = -r * 1.25
    s.right = s.top = r * 1.25
    s.near = 0.1
    s.far = r * 6 + 6
    s.updateProjectionMatrix()
    this.scene.environmentIntensity = m.env * (walk ? 1.05 : 1)
    this.fill.color.set(m.fill[0])
    this.fill.intensity = m.fill[1] * (walk ? 2.8 : 1)
    this.renderer.toneMappingExposure = m.exposure
    this.scene.background = walk || this.low ? sky(m.sky) : null
    const glow = (kind: "bulb" | "paper" | "frosted", k: number) => {
      const x = materialFor(kind) as THREE.MeshStandardMaterial
      x.emissiveIntensity = k
    }
    glow("bulb", m.bulb)
    glow("paper", m.lamps * 0.7)
    glow("frosted", 0.06 + m.lamps * 0.5)
    const top = ceilingPaint()
    if (top) top.emissiveIntensity = m.env * (walk ? 0.62 : 0.72)
    for (const room of this.rooms.values())
      for (const p of room.pieces.values()) {
        this.setLamp(room.id, p)
        if (!p.mirror) continue
        p.mirror.real.visible = walk
        if (p.mirror.still) p.mirror.still.visible = !walk
      }
    for (const room of this.rooms.values()) {
      if (room.ceiling) {
        room.ceiling.visible = walk || this.low
        room.ceiling.castShadow = walk
      }
      this.hang(room)
    }
    for (const o of this.hallNode.children)
      if (o.name === "ceiling") o.visible = walk
  }

  private isOn(roomId: string, key: string) {
    const id = `${roomId}/${key}`
    if (this.lampsOff.has(id)) return false
    return this.lampsOn.has(id) || this.mood.lamps > 0
  }

  private setLamp(roomId: string, p: PlacedObject) {
    if (!p.lamp) return
    const on = this.isOn(roomId, p.key)
    const k =
      p.placed.light === "ceiling" ? 9 : p.placed.light === "floor" ? 5.4 : 2.6
    p.lamp.intensity = on ? k * Math.max(0.5, this.mood.lamps) : 0
    p.lamp.visible = on
    for (const b of p.bulbs) b.visible = true
  }

  select(roomId: string | null, key: string | null) {
    this.selected = roomId && key ? { roomId, key } : null
    this.outlineAt()
    this.dirty = true
  }

  private outlineAt() {
    const s = this.selected
    const room = s && this.rooms.get(s.roomId)
    const p = room && s && room.pieces.get(s.key)
    if (!room || !p || !p.root.visible || this.mode === "walk") {
      this.outline.visible = false
      return
    }
    const q = p.placed
    this.outline.visible = true
    this.outline.scale.set((q.w + 3) * M, (q.h + 3) * M, (q.d + 3) * M)
    this.outline.position.set(
      (q.x + q.w / 2) * M,
      (q.y + q.h / 2) * M,
      (q.z + q.d / 2) * M
    )
    room.root.localToWorld(this.outline.position)
    this.outline.rotation.y = room.root.rotation.y
  }

  private lens(fov: number) {
    if (this.camera.fov === fov) return
    this.camera.fov = fov
    this.camera.updateProjectionMatrix()
  }

  private photoTan(tan: number) {
    return tan * Math.min(1, this.camera.aspect / PHOTO)
  }

  angle(kind: Angle, instant = false) {
    if (this.mode !== "orbit") return
    const [id, spot] = [...this.spots][0] ?? []
    const room = id ? this.rooms.get(id) : undefined
    if (!id || !spot || !room) return
    if (
      kind === "above" ||
      this.spots.size > 1 ||
      room.input.composition.spec.outdoor
    )
      return this.frameAll(instant, undefined, true)
    const { w, d } = room.input.composition.spec
    const at = (x: number, y: number, z: number) =>
      room.root.localToWorld(new THREE.Vector3(x * M, y, z * M))
    const target = at(w / 2, 1.02, d / 2)
    const back = this.side(id, kind === "front" ? 0 : 1)
    const near = [at(0, 1, 0), at(w, 1, 0), at(0, 1, d), at(w, 1, d)].sort(
      (a, b) => b.dot(back) - a.dot(back)
    )
    const ends = kind === "front" ? near.slice(0, 2) : near.slice(1, 3)
    const probe = this.camera.clone()
    probe.fov =
      (Math.atan(this.photoTan(Math.tan((EYE_FOV * Math.PI) / 360))) * 360) /
      Math.PI
    probe.aspect = PHOTO
    probe.updateProjectionMatrix()
    const tan = Math.tan((probe.fov * Math.PI) / 360)
    let dist = 6
    const stand = () => {
      probe.position.copy(target).addScaledVector(back, dist).setY(1.48)
      probe.lookAt(target)
      probe.updateMatrixWorld(true)
    }
    for (let k = 0; k < 14; k++) {
      stand()
      const xs = ends.map((e) => e.clone().project(probe).x)
      const [x0, x1] = [Math.min(...xs), Math.max(...xs)]
      const right = new THREE.Vector3().setFromMatrixColumn(
        probe.matrixWorld,
        0
      )
      target.addScaledVector(right, ((x0 + x1) / 2) * dist * tan * PHOTO * 0.5)
      dist = Math.min(14, Math.max(1.2, dist * ((x1 - x0) / 2 / 1.03) ** 0.8))
    }
    stand()
    this.fit(
      target,
      probe.position.clone(),
      probe.quaternion,
      dist,
      instant,
      EYE_FOV
    )
  }

  private fit(
    target: THREE.Vector3,
    to: THREE.Vector3,
    q: THREE.Quaternion,
    dist: number,
    instant: boolean,
    fov: number
  ) {
    this.controls.maxDistance = dist * 2.6
    this.controls.target.copy(target)
    if (instant || this.calm) {
      this.flight = null
      this.lens(fov)
      this.camera.position.copy(to)
      this.camera.quaternion.copy(q)
      this.controls.enabled = this.mode === "orbit"
      this.controls.update()
      this.dirty = true
      return
    }
    this.controls.enabled = false
    this.fly(to, q.clone(), {
      ms: 900,
      fov,
      done: () => {
        this.controls.enabled = this.mode === "orbit"
        this.controls.update()
      },
    })
  }

  private side(id: string, x = 1) {
    const back = new THREE.Vector3(x, 0, 1).normalize()
    const best = this.spots.get(id)?.quarter ?? 0
    const outside = this.spots.size > 1 && best < 2 ? 3 - best : best
    for (let q = outside; q > 0; q--) back.set(-back.z, 0, back.x)
    return back.applyQuaternion(this.rooms.get(id)!.root.quaternion)
  }

  frameAll(instant = false, only?: string, photo = false) {
    const focus =
      only ??
      (this.spots.size === 1 ? this.spots.keys().next().value : undefined)
    const spot = focus ? this.spots.get(focus) : undefined
    const box = new THREE.Box3()
    if (spot && focus) {
      const { w, d } = this.rooms.get(focus)!.input.composition.spec
      box.expandByPoint(new THREE.Vector3(spot.x * M, 0, spot.z * M))
      box.expandByPoint(
        new THREE.Vector3((spot.x + w) * M, 2.5, (spot.z + d) * M)
      )
    } else box.copy(this.bounds())
    if (box.isEmpty()) return
    const back =
      spot && focus ? this.side(focus) : new THREE.Vector3(1, 0, 1).normalize()
    const dir = back
      .clone()
      .setY(0.98 * Math.SQRT1_2)
      .normalize()
    const { min, max } = box
    const corners: THREE.Vector3[] = []
    for (const x of [min.x, max.x])
      for (const z of [min.z, max.z]) {
        corners.push(new THREE.Vector3(x, 0, z))
        const front =
          (x === max.x) === back.x > 0 && (z === max.z) === back.z > 0
        if (!front) corners.push(new THREE.Vector3(x, max.y, z))
      }
    const target = box.getCenter(new THREE.Vector3()).setY(0.8)
    let dist = box.getSize(new THREE.Vector3()).length() * 1.6
    const probe = this.camera.clone()
    probe.fov = ORBIT_FOV
    probe.updateProjectionMatrix()
    let tan = Math.tan((probe.fov * Math.PI) / 360)
    const [low, high, side] = photo ? [-0.95, 0.95, 0.95] : [-0.58, 0.84, 0.9]
    if (photo) {
      tan = this.photoTan(tan)
      probe.fov = (Math.atan(tan) * 360) / Math.PI
      probe.aspect = PHOTO
      probe.updateProjectionMatrix()
    }
    for (let k = 0; k < 8; k++) {
      probe.position.copy(target).addScaledVector(dir, dist)
      probe.lookAt(target)
      probe.updateMatrixWorld(true)
      let [x0, x1, y0, y1] = [9, -9, 9, -9]
      for (const c of corners) {
        const v = c.clone().project(probe)
        x0 = Math.min(x0, v.x)
        x1 = Math.max(x1, v.x)
        y0 = Math.min(y0, v.y)
        y1 = Math.max(y1, v.y)
      }
      const right = new THREE.Vector3().setFromMatrixColumn(
        probe.matrixWorld,
        0
      )
      const up = new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 1)
      target.addScaledVector(right, ((x0 + x1) / 2) * dist * tan * probe.aspect)
      target.addScaledVector(
        up,
        ((y0 + y1) / 2 - (low + high) / 2) * dist * tan
      )
      dist *= Math.max((x1 - x0) / (side * 2), (y1 - y0) / (high - low))
    }
    const to = target.clone().addScaledVector(dir, dist)
    probe.position.copy(to)
    probe.lookAt(target)
    this.fit(target, to, probe.quaternion, dist, instant, ORBIT_FOV)
  }

  private fly(
    to: THREE.Vector3,
    q: THREE.Quaternion,
    o: { ms: number; fov: number; via?: THREE.Vector3; done?: () => void }
  ) {
    this.flight = {
      ...o,
      from: this.camera.position.clone(),
      to,
      q0: this.camera.quaternion.clone(),
      q1: q,
      fov: [this.camera.fov, o.fov],
      t: 0,
      ms: this.calm ? 1 : o.ms,
    }
  }

  setMode(mode: SpaceMode, focus?: string, instant = false) {
    if (mode === this.mode) return
    this.letGo()
    this.stick = { x: 0, y: 0 }
    this.mode = mode
    this.touch()
    this.arriving = mode === "walk" && !instant && !this.calm
    this.keys.clear()
    this.speed.set(0, 0, 0)
    this.camera.near = mode === "walk" ? 0.03 : 0.1
    this.camera.updateProjectionMatrix()
    this.light()
    if (mode === "walk" && !this.arriving) this.indoors()
    if (mode === "walk") {
      this.controls.enabled = false
      const at = this.entry(focus)
      this.yaw = at.yaw
      this.pitch = -0.05
      const to = new THREE.Vector3(at.x, EYE, at.z)
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(this.pitch, this.yaw, 0, "YXZ")
      )
      this.fly(to, q, {
        ms: instant ? 1 : 1500,
        fov: WALK_FOV,
        via: new THREE.Vector3(0, 0, -2.2).applyQuaternion(q).add(to),
        done: () => this.arriving && this.indoors(),
      })
    } else {
      if (document.pointerLockElement === this.canvas)
        document.exitPointerLock()
      this.events.onLook?.(null)
      this.lastLook = ""
      this.here = undefined
      this.frameAll()
    }
    this.outlineAt()
    this.dirty = true
  }

  private indoors() {
    this.arriving = false
    this.light()
    for (const room of this.rooms.values()) {
      for (const w of room.walls) showWall(w, true)
      this.hang(room)
    }
    for (const o of this.hallNode.children) o.visible = true
  }

  private entry(focus?: string) {
    const room = (focus && this.rooms.get(focus)) || [...this.rooms.values()][0]
    const { spec } = room.input.composition
    const door = spec.openings.find((o) => o.kind !== "window")
    const local = new THREE.Vector3(
      (door ? door.at : spec.w / 2) * M,
      0,
      door?.side === "back" ? 0.55 : spec.d * M - 0.55
    )
    let best = local.clone()
    let far = -1
    const solids = solidsOf(room)
    for (let x = 0.4; x < spec.w * M - 0.3; x += 0.15)
      for (let z = 0.4; z < spec.d * M - 0.3; z += 0.15) {
        const near = Math.min(
          ...solids.map((b) =>
            Math.hypot(
              Math.max(b.x0 * M - x, 0, x - b.x1 * M),
              Math.max(b.z0 * M - z, 0, z - b.z1 * M)
            )
          ),
          9
        )
        if (near < BODY + 0.06) continue
        const score = 6 - Math.hypot(x - local.x, z - local.z)
        if (score > far) {
          far = score
          best = new THREE.Vector3(x, 0, z)
        }
      }
    const mid = new THREE.Vector3(
      (spec.w / 2) * M * 0.85,
      0,
      (spec.d / 2) * M * 0.7
    )
    room.root.localToWorld(best)
    room.root.localToWorld(mid)
    return {
      x: best.x,
      z: best.z,
      yaw: Math.atan2(best.x - mid.x, best.z - mid.z),
    }
  }

  setStick(x: number, y: number) {
    this.stick = { x, y }
  }

  lock() {
    if (this.mode === "walk" && window.matchMedia("(pointer: fine)").matches)
      this.canvas.requestPointerLock?.()
  }

  private pointer(e: PointerEvent) {
    const b = this.canvas.getBoundingClientRect()
    return new THREE.Vector2(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      -((e.clientY - b.top) / b.height) * 2 + 1
    )
  }

  private hit(at: THREE.Vector2, far = 100) {
    this.ray.setFromCamera(at, this.camera)
    this.ray.far = far
    const targets = [...this.rooms.values()].map((r) => r.root)
    for (const h of this.ray.intersectObjects(targets, true)) {
      if (!seen(h.object)) continue
      const key = h.object.userData.piece as string | undefined
      let node: THREE.Object3D | null = h.object
      while (node && !this.rooms.has(node.name)) node = node.parent
      const roomId = node?.name
      if (!roomId) continue
      if (h.object.userData.floor)
        return { roomId, key: null, joint: null, point: h.point }
      if (!key) {
        if (this.mode === "walk")
          return { roomId, key: null, joint: null, point: h.point }
        continue
      }
      const piece = this.rooms.get(roomId)!.pieces.get(key)
      if (piece?.placed.mount === "rug" && this.mode === "walk") continue
      return {
        roomId,
        key,
        joint: (h.object.userData.joint as string) ?? null,
        point: h.point,
      }
    }
    return null
  }

  private touch() {
    this.canvas.style.touchAction =
      this.events.inPage && this.mode === "orbit" ? "pan-y" : "none"
  }

  private pinch(e: PointerEvent) {
    if (!this.down || e.isPrimary || e.target !== this.canvas) return
    this.down.tap = false
    if (!this.drag || this.drag.moved) return
    this.drag = null
    this.controls.enabled = true
  }

  private press(e: PointerEvent) {
    if (e.button > 0) return
    if (this.down && this.down.id !== e.pointerId && !e.isPrimary) return
    this.letGo()
    this.down = {
      id: e.pointerId,
      from: [e.clientX, e.clientY],
      x: e.clientX,
      y: e.clientY,
      at: performance.now(),
      tap: true,
      look: this.mode === "walk",
    }
    if (this.mode === "walk") return
    const hit = this.hit(this.pointer(e))
    const s = this.selected
    if (
      !hit?.key ||
      !s ||
      hit.key !== s.key ||
      hit.roomId !== s.roomId ||
      !this.events.onMove
    )
      return
    const room = this.rooms.get(hit.roomId)!
    const p = room.pieces.get(hit.key)!
    if (p.placed.mount === "ceiling" || p.placed.mount === "wall") return
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y)
    const centre = p.root.getWorldPosition(new THREE.Vector3())
    this.drag = {
      roomId: hit.roomId,
      key: hit.key,
      plane,
      offset: centre.sub(hit.point).setY(0),
      moved: false,
    }
    this.controls.enabled = false
  }

  private move(e: PointerEvent) {
    const { down, drag } = this
    if (down) {
      if (down.id !== e.pointerId) return
      down.tap = tapped(down, e)
    }
    if (this.mode === "walk") {
      if (
        e.pointerType === "mouse" &&
        document.pointerLockElement === this.canvas
      )
        return this.turn(e.movementX * 0.0021, e.movementY * 0.0021)
      if (!down?.look) return
      this.turn((down.x - e.clientX) * 0.0042, (down.y - e.clientY) * 0.0042)
      down.x = e.clientX
      down.y = e.clientY
      return
    }
    if (!drag) {
      if (!down && e.target === this.canvas && e.pointerType === "mouse") {
        const hit = this.hit(this.pointer(e))
        this.canvas.style.cursor = hit?.key ? "pointer" : "grab"
      }
      return
    }
    if (!e.buttons) return this.release(e)
    if (down?.tap) return
    this.ray.setFromCamera(this.pointer(e), this.camera)
    const at = this.ray.ray.intersectPlane(drag.plane, new THREE.Vector3())
    if (!at) return
    at.add(drag.offset)
    const room = this.rooms.get(drag.roomId)!
    room.root.worldToLocal(at)
    drag.moved = true
    this.events.onMove?.(drag.roomId, drag.key, at.x / M, at.z / M)
  }

  private turn(x: number, y: number) {
    if (this.flight) return
    this.yaw -= x
    this.pitch = Math.min(1.35, Math.max(-1.35, this.pitch - y))
    this.dirty = true
  }

  private letGo() {
    const { drag } = this
    this.down = null
    this.drag = null
    if (!drag) return false
    this.controls.enabled = this.mode === "orbit"
    if (drag.moved) this.events.onMoveEnd?.()
    return drag.moved
  }

  private release(e: PointerEvent, cancelled = false) {
    const { down } = this
    if (down?.id !== e.pointerId) return
    if (this.letGo() || cancelled || !tapped(down, e)) return
    if (performance.now() - down.at > 450) return
    if (this.mode === "walk") {
      this.interact()
      return
    }
    const hit = this.hit(this.pointer(e))
    this.events.onSelect?.(hit?.roomId ?? "", hit?.key ?? null)
  }

  interact(at = new THREE.Vector2(0, 0)) {
    const hit = this.hit(at, this.mode === "walk" ? 3.6 : 100)
    if (!hit?.key) return false
    return this.use(hit.roomId, hit.key, hit.joint)
  }

  use(roomId: string, key: string, joint?: string | null) {
    const p = this.rooms.get(roomId)?.pieces.get(key)
    if (!p) return false
    if (p.lamp) {
      const id = `${roomId}/${key}`
      const on = this.isOn(roomId, key)
      if (on) {
        this.lampsOff.add(id)
        this.lampsOn.delete(id)
      } else {
        this.lampsOn.add(id)
        this.lampsOff.delete(id)
      }
      this.setLamp(roomId, p)
      this.dirty = true
      return true
    }
    if (!p.moving.length) return false
    const some = p.moving.find((m) => m.name === joint)
    const list = some ? [some] : p.moving
    const open = !list.every((m) => m.target > 0.5)
    for (const m of list) m.target = open ? 1 : 0
    this.dirty = true
    return true
  }

  private mapBlocks() {
    const out: Block[] = []
    const add = (room: RoomObject, b: Block) => {
      const a = room.root.localToWorld(new THREE.Vector3(b.x0 * M, 0, b.z0 * M))
      const c = room.root.localToWorld(new THREE.Vector3(b.x1 * M, 0, b.z1 * M))
      out.push({
        x0: Math.min(a.x, c.x),
        x1: Math.max(a.x, c.x),
        z0: Math.min(a.z, c.z),
        z1: Math.max(a.z, c.z),
      })
    }
    const joined = Boolean(this.hall)
    for (const room of this.rooms.values()) {
      const { spec } = room.input.composition
      const { w, d } = spec
      const T = 10
      const rows: [Side, number][] = [
        ["back", w],
        ["front", w],
        ["left", d],
        ["right", d],
      ]
      for (const [side, len] of rows) {
        const doors = joined
          ? spec.openings.filter((o) => o.side === side && o.kind !== "window")
          : []
        const cuts: [number, number][] = []
        let from = 0
        for (const o of doors) {
          cuts.push([from, o.at - o.w / 2 + 4])
          from = o.at + o.w / 2 - 4
        }
        cuts.push([from, len])
        for (const [a, b] of cuts) {
          if (b <= a) continue
          if (side === "back") add(room, { x0: a, x1: b, z0: -T, z1: 0 })
          if (side === "front") add(room, { x0: a, x1: b, z0: d, z1: d + T })
          if (side === "left") add(room, { x0: -T, x1: 0, z0: a, z1: b })
          if (side === "right") add(room, { x0: w, x1: w + T, z0: a, z1: b })
        }
      }
      for (const s of solidsOf(room)) add(room, s)
    }
    const h = this.hall
    if (h) {
      const T = 0.1
      for (const [a, b] of h.north)
        out.push({ x0: a * M, x1: b * M, z0: h.z0 * M - T, z1: h.z0 * M })
      for (const [a, b] of h.south)
        out.push({ x0: a * M, x1: b * M, z0: h.z1 * M, z1: h.z1 * M + T })
      out.push({ x0: h.x0 * M - T, x1: h.x0 * M, z0: h.z0 * M, z1: h.z1 * M })
      out.push({ x0: h.x1 * M, x1: h.x1 * M + T, z0: h.z0 * M, z1: h.z1 * M })
    }
    this.blocks = out
  }

  private push(p: THREE.Vector3) {
    for (let pass = 0; pass < 3; pass++)
      for (const b of this.blocks) {
        const nx = Math.min(b.x1, Math.max(b.x0, p.x))
        const nz = Math.min(b.z1, Math.max(b.z0, p.z))
        const [dx, dz] = [p.x - nx, p.z - nz]
        const far = Math.hypot(dx, dz)
        if (far >= BODY) continue
        if (far > 1e-5) {
          p.x = nx + (dx / far) * BODY
          p.z = nz + (dz / far) * BODY
          continue
        }
        const sides: [number, number, number][] = [
          [p.x - b.x0, -1, 0],
          [b.x1 - p.x, 1, 0],
          [p.z - b.z0, 0, -1],
          [b.z1 - p.z, 0, 1],
        ]
        const [gap, sx, sz] = sides.sort((a, c) => a[0] - c[0])[0]
        p.x += sx * (gap + BODY)
        p.z += sz * (gap + BODY)
      }
  }

  private walk(dt: number) {
    const k = this.keys
    const held = (...c: string[]) => (c.some((x) => k.has(x)) ? 1 : 0)
    let f = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown") - this.stick.y
    let s = held("KeyD") - held("KeyA") + this.stick.x
    const turn = held("ArrowLeft", "KeyQ") - held("ArrowRight")
    this.yaw += turn * dt * 1.9
    const len = Math.hypot(f, s)
    if (len > 1) {
      f /= len
      s /= len
    }
    const pace = held("ShiftLeft", "ShiftRight") ? 3.4 : 1.75
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)]
    const want = new THREE.Vector3(
      (-sin * f + cos * s) * pace,
      0,
      (-cos * f - sin * s) * pace
    )
    this.speed.lerp(want, 1 - Math.exp(-dt * 11))
    const p = this.camera.position
    p.x += this.speed.x * dt
    p.z += this.speed.z * dt
    this.push(p)
    const going = this.speed.length()
    this.bob += going * dt * 5.4
    p.y =
      EYE + (this.calm ? 0 : Math.sin(this.bob) * 0.012 * Math.min(1, going))
    this.camera.quaternion.setFromEuler(
      new THREE.Euler(this.pitch, this.yaw, 0, "YXZ")
    )
    if (going > 0.01 || turn) this.dirty = true
    const now = performance.now()
    if (now - this.lookAt < 110) return
    this.lookAt = now
    const hit = this.hit(new THREE.Vector2(0, 0), 3.6)
    const piece = hit?.key
      ? this.rooms.get(hit.roomId)?.pieces.get(hit.key)
      : null
    let action: Look["action"] = null
    if (piece?.lamp) action = this.isOn(hit!.roomId, piece.key) ? "off" : "on"
    else if (piece?.moving.length) {
      const m =
        piece.moving.find((x) => x.name === hit!.joint) ?? piece.moving[0]
      action = m.target > 0.5 ? "close" : "open"
    }
    const id = piece ? `${hit!.roomId}/${piece.key}/${action}` : ""
    if (id !== this.lastLook) {
      this.lastLook = id
      this.events.onLook?.(
        piece
          ? {
              roomId: hit!.roomId,
              key: piece.key,
              productId: piece.productId,
              action,
            }
          : null
      )
    }
    const here = this.roomAt(p)
    if (here !== this.here) {
      this.here = here
      this.events.onRoom?.(here)
    }
  }

  private hang(room: RoomObject) {
    const hidden = new Set(
      room.walls.filter((w) => !w.node.visible).map((w) => w.side)
    )
    for (const p of room.pieces.values())
      if (p.placed.mount === "wall")
        p.root.visible = !hidden.has(SIDE[p.placed.turn])
    for (const { node, sides } of room.apron)
      node.visible = this.low && sides.every((s) => hidden.has(s))
  }

  private cutaway() {
    const at = new THREE.Vector3()
    const dir = new THREE.Vector3()
    for (const room of this.rooms.values()) {
      let turned = false
      for (const w of room.walls) {
        room.root.localToWorld(at.copy(w.at))
        dir.copy(w.inward).applyQuaternion(room.root.quaternion)
        const shown = this.camera.position.clone().sub(at).dot(dir) > 0
        turned = showWall(w, shown) || turned
      }
      if (!turned) continue
      this.hang(room)
      this.outlineAt()
    }
    const low = this.camera.position.y < 2.4 && this.rooms.size === 1
    if (low !== this.low) {
      this.low = low
      this.light()
      this.scene.background = low ? sky(this.mood.sky) : null
      for (const room of this.rooms.values()) {
        if (room.ceiling) room.ceiling.visible = low
        this.hang(room)
      }
    }
    const h = this.hall
    if (!h) return
    const c = this.camera.position
    for (const o of this.hallNode.children) {
      if (o.name === "north") o.visible = c.z > h.z0 * M
      if (o.name === "south") o.visible = c.z < h.z1 * M
      if (o.name === "west") o.visible = c.x > h.x0 * M
      if (o.name === "east") o.visible = c.x < h.x1 * M
      if (o.name === "ceiling") o.visible = false
    }
  }

  private tick(now: number) {
    if (this.gone) return
    this.frame = requestAnimationFrame(this.tick)
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    if (this.flight) {
      const f = this.flight
      f.t = Math.min(1, f.t + (dt * 1000) / f.ms)
      const k = ease(f.t)
      this.camera.position.lerpVectors(f.from, f.to, k)
      const q = this.camera.quaternion
      if (f.via) {
        q.setFromRotationMatrix(
          new THREE.Matrix4().lookAt(this.camera.position, f.via, UP)
        )
        q.slerpQuaternions(f.q0, q.clone(), Math.min(1, k * 4))
        q.slerp(f.q1, Math.max(0, (k - 0.6) / 0.4))
      } else q.slerpQuaternions(f.q0, f.q1, k)
      this.lens(f.fov[0] + (f.fov[1] - f.fov[0]) * k)
      this.dirty = true
      if (f.t >= 1) this.land()
    } else if (this.mode === "walk") this.walk(dt)
    else if (this.controls.enabled) this.controls.update()
    for (const room of this.rooms.values()) {
      for (const p of room.pieces.values())
        for (const m of p.moving) {
          if (Math.abs(m.open - m.target) < 0.001) continue
          m.open += (m.target - m.open) * (1 - Math.exp(-dt * 7))
          if (Math.abs(m.open - m.target) < 0.004) m.open = m.target
          m.apply(m.open)
          this.dirty = true
        }
      for (const d of room.doors) {
        const near =
          this.mode === "walk" &&
          Boolean(this.hall) &&
          Math.hypot(
            this.camera.position.x - d.at.x,
            this.camera.position.z - d.at.z
          ) < 1.5
        const want = near ? 1 : 0
        if (Math.abs(d.open - want) < 0.002) continue
        d.open += (want - d.open) * (1 - Math.exp(-dt * 6))
        d.node.rotation.y = d.open * d.swing * -1.45
        this.dirty = true
      }
    }
    if (!this.dirty) return
    if (this.mode === "orbit" || this.arriving) this.cutaway()
    this.renderer.render(this.scene, this.camera)
    this.dirty = this.mode === "walk" && this.speed.length() > 0.01
  }

  private land() {
    const f = this.flight
    if (!f) return
    this.flight = null
    this.camera.position.copy(f.to)
    this.camera.quaternion.copy(f.q1)
    this.lens(f.fov[1])
    f.done?.()
  }

  redraw() {
    this.dirty = true
  }

  private inView(room: RoomObject, p: PlacedObject) {
    if (!seen(p.root)) return false
    const { x, y, z, w, h, d } = p.placed
    const eye = this.camera.position
    const roots = [...this.rooms.values()].map((r) => r.root)
    let clear = 0
    for (const i of GRID)
      for (const j of GRID)
        for (const k of GRID) {
          const at = room.root.localToWorld(
            new THREE.Vector3((x + w * i) * M, (y + h * j) * M, (z + d * k) * M)
          )
          const on = at.clone().project(this.camera)
          if (Math.abs(on.x) > 1 || Math.abs(on.y) > 1 || on.z > 1) continue
          const far = at.distanceTo(eye)
          this.ray.set(eye, at.sub(eye).normalize())
          this.ray.far = far - 0.04
          const first = this.ray
            .intersectObjects(roots, true)
            .find((q) => seen(q.object) && !glassy(q.object))
          if (first && first.object.userData.piece !== p.key) continue
          if (++clear > 2) return true
        }
    return false
  }

  capture(width = 1536, height = 1024, type = "image/jpeg"): Picture {
    this.land()
    if (this.mode === "orbit") this.cutaway()
    this.scene.updateMatrixWorld(true)
    const [w, h] = [this.canvas.width, this.canvas.height]
    const ratio = this.renderer.getPixelRatio()
    const shown = this.outline.visible
    this.outline.visible = false
    const back = this.scene.background
    if (!back) this.scene.background = new THREE.Color("#ffffff")
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(width, height, false)
    const fov = this.camera.fov
    const tan =
      Math.tan((fov * Math.PI) / 360) * Math.min(1, w / h / (width / height))
    this.camera.fov = (Math.atan(tan) * 360) / Math.PI
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.render(this.scene, this.camera)
    const image = this.canvas.toDataURL(type, 0.9)
    const keys = [...this.rooms.values()].flatMap((room) =>
      [...room.pieces.values()]
        .filter((p) => this.inView(room, p))
        .map((p) => p.key)
    )
    this.camera.fov = fov
    this.scene.background = back
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w / ratio, h / ratio, false)
    this.outline.visible = shown
    this.resize()
    return { image, keys }
  }

  dispose() {
    this.gone = true
    cancelAnimationFrame(this.frame)
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    for (const off of this.listeners) off()
    this.controls.dispose()
    for (const room of this.rooms.values())
      for (const p of room.pieces.values()) drop(p)
    this.scene.environment?.dispose()
    this.renderer.dispose()
  }
}

const tapped = ({ tap, from: [x, y] }: Press, e: PointerEvent) =>
  tap && Math.hypot(e.clientX - x, e.clientY - y) < 6

function showWall({ node }: WallObject, shown: boolean) {
  if (node.visible === shown) return false
  node.visible = shown
  return true
}

const glassy = (o: THREE.Object3D) =>
  o instanceof THREE.Mesh &&
  [o.material].flat().every((m: THREE.Material) => m.transparent)

const seen = (o: THREE.Object3D | null): boolean => {
  while (o) {
    if (!o.visible) return false
    o = o.parent
  }
  return true
}

const skies = new Map<string, THREE.Texture>()
function sky([top, low]: [string, string]) {
  const key = top + low
  const hit = skies.get(key)
  if (hit) return hit
  const [w, h] = [2048, 1024]
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const g = c.getContext("2d")!
  const grad = g.createLinearGradient(0, h * 0.2, 0, h * 0.52)
  grad.addColorStop(0, top)
  grad.addColorStop(1, low)
  g.fillStyle = grad
  g.fillRect(0, 0, w, h)
  const [far, near] = [new THREE.Color(low), new THREE.Color(top)]
  const dusk = far.getHSL({ h: 0, s: 0, l: 0 }).l < 0.75
  const green = new THREE.Color(dusk ? "#2f3b3a" : "#7d9a68")
  const layers: [base: number, tall: number, mix: number, trees: number][] = [
    [0.512, 0.02, 0.62, 0],
    [0.522, 0.018, 0.36, 90],
    [0.54, 0.014, 0.12, 60],
  ]
  layers.forEach(([base, tall, blend, trees], k) => {
    const color = green
      .clone()
      .lerp(far, blend)
      .lerp(near, dusk ? 0.12 : 0)
    g.fillStyle = `#${color.getHexString()}`
    const ridge = (x: number) => {
      const a = (x / w) * Math.PI * 2
      return (
        h *
        (base -
          tall *
            (0.5 +
              0.3 * Math.sin(a * 3 + k * 2) +
              0.2 * Math.sin(a * 7 + k * 5)))
      )
    }
    g.beginPath()
    g.moveTo(0, h)
    for (let x = 0; x <= w; x += 8) g.lineTo(x, ridge(x))
    g.lineTo(w, h)
    g.fill()
    for (let i = 0; i < trees; i++) {
      const x = ((i * 137.5 + k * 61) % 360) * (w / 360)
      const r = h * (0.006 + ((i * 7) % 5) * 0.0016) * (1 + k * 0.4)
      g.beginPath()
      g.ellipse(x, ridge(x) - r * 0.7, r * 0.8, r * 1.35, 0, 0, Math.PI * 2)
      g.fill()
    }
  })
  const t = new THREE.CanvasTexture(c)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.colorSpace = THREE.SRGBColorSpace
  skies.set(key, t)
  return t
}

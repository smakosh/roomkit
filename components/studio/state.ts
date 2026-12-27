"use client"

import * as React from "react"
import { toast } from "sonner"

import { saveHome, savePreview, shareHome } from "@/app/actions"
import { registerProducts } from "@/lib/catalog"
import type { RoomEdit } from "@/lib/edit"
import {
  composeDesign,
  newHome,
  nextFloorName,
  saveLayout,
  sizeOfRoom,
} from "@/lib/home"
import { compose, type Composition } from "@/lib/layout"
import { LIMITS } from "@/lib/limits"
import { drawPreview } from "@/lib/preview"
import { bestQuarter, type Quarter } from "@/lib/scene"
import type { PhotoResult } from "@/lib/server/render"
import type { Answers, Design, Floor, Home, RoomDesign } from "@/lib/types"
import { uid } from "@/lib/utils"

export interface Shot extends PhotoResult {
  id: string
  view: string
}

export interface RoomState extends Omit<RoomDesign, "layout"> {
  original: Composition
  composition: Composition
  quarter: Quarter
  photos: Shot[]
}

export interface Meta {
  id: string
  title: string
  country: string
  public: boolean
  slug: string
  floors: Floor[]
}

interface Moment {
  rooms: RoomState[]
  meta: Meta
  floorId: string
  activeId: string | null
}

const hydrate = (r: RoomDesign): RoomState => {
  registerProducts(r.design.products ?? [])
  const { original, composition } = composeDesign(r)
  const { layout, ...rest } = r
  return {
    ...rest,
    original,
    composition,
    quarter: bestQuarter(composition),
    photos: [],
  }
}

const strip = (r: RoomState) => {
  const { original, composition, quarter, photos, design, ...rest } = r
  const { products, ...slim } = design
  const layout = saveLayout(original, composition)
  return { ...rest, design: slim, ...(layout ? { layout } : {}) }
}

// Undo covers rooms and floors. The name, the country, sharing and photos stay as they are now.
function rewind(back: Moment, now: Moment): Moment {
  return {
    ...back,
    meta: { ...now.meta, floors: back.meta.floors },
    rooms: back.rooms.map((r) => {
      const later = now.rooms.find((q) => q.id === r.id)
      if (!later) return r
      const same = later.answers.room === r.answers.room
      return {
        ...r,
        photos: later.photos,
        quarter: same ? later.quarter : r.quarter,
      }
    }),
  }
}

export function useStudio(id: string, initial: Home | null, country: string) {
  const [first] = React.useState(() => initial ?? newHome(id, country))
  const [meta, setMeta] = React.useState<Meta>(() => ({
    id: first.id,
    title: first.title,
    country: first.country,
    public: first.public,
    slug: first.slug,
    floors: first.data.floors.length
      ? first.data.floors
      : [{ id: uid(), name: "Ground floor" }],
  }))
  const [rooms, setRooms] = React.useState<RoomState[]>(() =>
    first.data.rooms.map(hydrate)
  )
  const [floor, setFloorId] = React.useState(
    () => first.data.rooms.at(-1)?.floorId ?? meta.floors[0].id
  )
  const [active, setActiveId] = React.useState<string | null>(
    () => first.data.rooms.at(-1)?.id ?? null
  )
  const floorId = meta.floors.some((f) => f.id === floor)
    ? floor
    : meta.floors[0].id
  const here = rooms.filter((r) => r.floorId === floorId)
  const activeId = here.some((r) => r.id === active)
    ? active
    : (here.at(-1)?.id ?? null)

  const past = React.useRef<Moment[]>([])
  const [undoable, setUndoable] = React.useState(false)
  const latest = React.useRef<Moment>({ rooms, meta, floorId, activeId })
  React.useEffect(() => {
    latest.current = { rooms, meta, floorId, activeId }
  })

  const offer = React.useRef<string | number | null>(null)
  const remember = React.useCallback(() => {
    if (offer.current !== null) toast.dismiss(offer.current)
    offer.current = null
    past.current = [...past.current.slice(-39), latest.current]
    setUndoable(true)
  }, [])

  const undo = React.useCallback(() => {
    const back = past.current.pop()
    if (!back) return null
    const next = rewind(back, latest.current)
    latest.current = next
    setRooms(next.rooms)
    setMeta(next.meta)
    setFloorId(next.floorId)
    setActiveId(next.activeId)
    setUndoable(past.current.length > 0)
    return next
  }, [])

  const offerUndo = (text: string) => {
    offer.current = toast(text, {
      action: { label: "Undo", onClick: () => void undo() },
    })
  }

  const payload = React.useMemo(
    () =>
      JSON.stringify({
        id: meta.id,
        title: meta.title.trim() || "My home",
        country: meta.country,
        data: { floors: meta.floors, rooms: rooms.map(strip) },
      }),
    [meta, rooms]
  )
  const [stored, setStored] = React.useState(initial ? payload : "")
  const [failed, setFailed] = React.useState({ payload: "", why: "" })
  const saving =
    payload === stored
      ? "saved"
      : payload === failed.payload
        ? "failed"
        : stored || rooms.length
          ? "saving"
          : "new"
  // Before the save, not after it: a late change of the address cancels a click on a link.
  React.useEffect(() => {
    if (saving !== "saving") return
    const url = new URL(window.location.href)
    if (url.searchParams.get("home") === meta.id) return
    url.search = `?home=${meta.id}`
    window.history.replaceState(null, "", url)
  }, [saving, meta.id])
  const hurry = React.useRef(false)
  const told = React.useRef("")
  React.useEffect(() => {
    if (saving !== "saving") return
    const wait = hurry.current ? 0 : 900
    hurry.current = false
    const timer = setTimeout(async () => {
      const result = await saveHome(JSON.parse(payload)).catch(() => null)
      const why = result && !result.ok ? result.error : ""
      if (why && why !== told.current) toast.error(why)
      told.current = why
      if (!result?.ok) return setFailed({ payload, why })
      setStored(payload)
      const { slug } = result.home
      setMeta((m) => (m.slug === slug ? m : { ...m, slug }))
    }, wait)
    return () => clearTimeout(timer)
  }, [payload, saving])
  const retry = React.useCallback(() => {
    hurry.current = true
    setFailed((f) => ({ ...f, payload: "" }))
  }, [])
  React.useEffect(() => {
    if (saving !== "failed") return
    const timer = setTimeout(retry, 20_000)
    window.addEventListener("online", retry)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("online", retry)
    }
  }, [saving, retry])
  const unsaved = React.useRef("")
  React.useEffect(() => {
    unsaved.current = saving === "saving" || saving === "failed" ? payload : ""
  }, [saving, payload])
  React.useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (unsaved.current) e.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => {
      window.removeEventListener("beforeunload", warn)
      if (unsaved.current) void saveHome(JSON.parse(unsaved.current))
    }
  }, [])

  const picture = React.useCallback(async () => {
    const { rooms, meta } = latest.current
    const [first] = rooms
    if (!first) return
    const image = await drawPreview({
      title: meta.title.trim() || "My home",
      rooms: rooms.length,
      room: {
        composition: first.composition,
        quarter: first.quarter,
        palette: first.design.palette,
        lighting: first.design.lighting,
        ...(first.finish ? { finish: first.finish } : {}),
      },
    })
    await savePreview(meta.id, image)
  }, [])
  const [pictured, setPictured] = React.useState(
    initial?.pictured ? payload : ""
  )
  React.useEffect(() => {
    if (!meta.public || saving !== "saved" || pictured === payload) return
    const timer = setTimeout(() => {
      setPictured(payload)
      void picture().catch(() => {})
    }, 2500)
    return () => clearTimeout(timer)
  }, [meta.public, saving, pictured, payload, picture])

  const editOf = (r: RoomState): RoomEdit => ({
    answers: r.answers,
    design: r.design,
    ...(sizeOfRoom(r) ? { size: sizeOfRoom(r) } : {}),
    original: r.original,
    composition: r.composition,
    ...(r.finish ? { finish: r.finish } : {}),
  })

  const read = (id: string) => {
    const r = latest.current.rooms.find((q) => q.id === id)
    return r ? editOf(r) : null
  }

  const update = React.useCallback(
    (id: string, patch: Partial<RoomState>, record = true) => {
      if (record) remember()
      setRooms((list) =>
        list.map((r) => (r.id === id ? { ...r, ...patch } : r))
      )
    },
    [remember]
  )

  const apply = React.useCallback(
    (id: string, next: RoomEdit, record = true) =>
      update(
        id,
        {
          answers: next.answers,
          design: next.design,
          original: next.original,
          composition: next.composition,
          ...(next.size ? { size: next.size } : {}),
          ...(next.finish ? { finish: next.finish } : {}),
        },
        record
      ),
    [update]
  )

  const addPhoto = React.useCallback(
    (id: string, shot: Shot) =>
      setRooms((list) =>
        list.map((r) =>
          r.id === id ? { ...r, photos: [shot, ...r.photos] } : r
        )
      ),
    []
  )

  const addRoom = (answers: Answers, design: Design, replace?: string) => {
    const { rooms, meta, floorId: current } = latest.current
    const old = replace ? rooms.find((r) => r.id === replace) : undefined
    if (!old && rooms.length >= LIMITS.rooms) return null
    registerProducts(design.products ?? [])
    remember()
    const composition = compose(answers.room, design.items, answers.size)
    const asked = meta.floors.some((f) => f.id === floorId) ? floorId : current
    const room: RoomState = {
      id: old?.id ?? uid(),
      floorId: old?.floorId ?? asked,
      answers,
      design,
      ...(answers.size ? { size: answers.size } : {}),
      original: composition,
      composition,
      quarter: bestQuarter(composition),
      photos: old?.photos ?? [],
      createdAt: old?.createdAt ?? new Date().toISOString(),
    }
    setRooms((list) =>
      old ? list.map((r) => (r.id === old.id ? room : r)) : [...list, room]
    )
    setFloorId(room.floorId)
    setActiveId(room.id)
    return room.id
  }

  const removeRoom = (id: string) => {
    remember()
    setRooms((list) => list.filter((r) => r.id !== id))
    offerUndo("Room deleted")
  }

  const addFloor = () => {
    if (meta.floors.length >= LIMITS.floors) return
    remember()
    const floor = { id: uid(), name: nextFloorName(meta.floors) }
    setMeta((m) => ({ ...m, floors: [...m.floors, floor] }))
    setFloorId(floor.id)
  }

  const removeFloor = (id: string) => {
    const gone = meta.floors.find((f) => f.id === id)
    if (!gone || meta.floors.length < 2) return
    remember()
    setMeta((m) => ({ ...m, floors: m.floors.filter((f) => f.id !== id) }))
    setRooms((list) => list.filter((r) => r.floorId !== id))
    offerUndo(`${gone.name} deleted`)
  }

  const share = async (value: boolean) => {
    const result = await shareHome(meta.id, value).catch(() => null)
    if (!result?.ok) {
      toast.error(result?.error ?? "Sharing didn’t work. Try again.")
      return null
    }
    if (value) {
      setPictured(payload)
      await picture().catch(() => {})
    }
    setMeta((m) => ({ ...m, public: value, slug: result.home.slug }))
    return result.home.slug
  }

  return {
    meta,
    setMeta,
    rooms,
    floorId,
    setFloorId,
    activeId,
    setActiveId,
    saving,
    problem: failed.why,
    retry,
    stored: Boolean(stored),
    undoable,
    undo,
    offerUndo,
    remember,
    update,
    apply,
    editOf,
    read,
    addPhoto,
    addRoom,
    removeRoom,
    addFloor,
    removeFloor,
    share,
  }
}

export type StudioApi = ReturnType<typeof useStudio>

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

interface Snapshot {
  rooms: RoomState[]
  meta: Meta
}

const hydrate = (r: RoomDesign): RoomState => {
  registerProducts(r.design.products ?? [])
  const { original, composition } = composeDesign(r)
  const { layout: _, ...rest } = r
  void _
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
  void quarter
  void photos
  const { products, ...slim } = design
  void products
  const layout = saveLayout(original, composition)
  return { ...rest, design: slim, ...(layout ? { layout } : {}) }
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
  const [floorId, setFloorId] = React.useState(
    () => first.data.rooms.at(-1)?.floorId ?? meta.floors[0].id
  )
  const [activeId, setActiveId] = React.useState<string | null>(
    () => first.data.rooms.at(-1)?.id ?? null
  )
  const past = React.useRef<Snapshot[]>([])
  const [undoable, setUndoable] = React.useState(false)
  const latest = React.useRef<Snapshot>({ rooms, meta })
  React.useEffect(() => {
    latest.current = { rooms, meta }
  })

  const remember = React.useCallback(() => {
    past.current = [...past.current.slice(-39), latest.current]
    setUndoable(true)
  }, [])

  const undo = React.useCallback(() => {
    const back = past.current.pop()
    if (!back) return null
    latest.current = back
    setRooms(back.rooms)
    setMeta(back.meta)
    setUndoable(past.current.length > 0)
    return back
  }, [])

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
  const [failed, setFailed] = React.useState("")
  const saving =
    payload === stored
      ? "saved"
      : payload === failed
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
  React.useEffect(() => {
    if (saving !== "saving") return
    const wait = hurry.current ? 0 : 900
    hurry.current = false
    const timer = setTimeout(async () => {
      const result = await saveHome(JSON.parse(payload)).catch(() => null)
      if (result?.ok) {
        setStored(payload)
        setMeta((m) =>
          m.slug === result.home.slug ? m : { ...m, slug: result.home.slug }
        )
      } else setFailed(payload)
    }, wait)
    return () => clearTimeout(timer)
  }, [payload, saving])
  const retry = React.useCallback(() => {
    hurry.current = true
    setFailed("")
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
    unsaved.current = saving === "saving" ? payload : ""
  }, [saving, payload])
  React.useEffect(
    () => () => {
      if (unsaved.current) void saveHome(JSON.parse(unsaved.current))
    },
    []
  )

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

  const addRoom = (answers: Answers, design: Design, replace?: string) => {
    registerProducts(design.products ?? [])
    remember()
    const composition = compose(answers.room, design.items, answers.size)
    const old = replace ? rooms.find((r) => r.id === replace) : undefined
    const room: RoomState = {
      id: old?.id ?? uid(),
      floorId: old?.floorId ?? floorId,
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
    setActiveId(room.id)
    return room.id
  }

  const removeRoom = (id: string) => {
    remember()
    const left = rooms.filter((r) => r.id !== id)
    setRooms(left)
    if (activeId === id)
      setActiveId(left.filter((r) => r.floorId === floorId).at(-1)?.id ?? null)
  }

  const addFloor = () => {
    remember()
    const floor = { id: uid(), name: nextFloorName(meta.floors) }
    setMeta((m) => ({ ...m, floors: [...m.floors, floor] }))
    setFloorId(floor.id)
    setActiveId(null)
  }

  const removeFloor = (id: string) => {
    if (meta.floors.length < 2) return
    remember()
    const floors = meta.floors.filter((f) => f.id !== id)
    setMeta((m) => ({ ...m, floors }))
    setRooms((list) => list.filter((r) => r.floorId !== id))
    if (floorId === id) {
      setFloorId(floors[0].id)
      setActiveId(rooms.find((r) => r.floorId === floors[0].id)?.id ?? null)
    }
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
    retry,
    stored: Boolean(stored),
    undoable,
    undo,
    remember,
    update,
    apply,
    editOf,
    read,
    addRoom,
    removeRoom,
    addFloor,
    removeFloor,
    share,
  }
}

export type StudioApi = ReturnType<typeof useStudio>

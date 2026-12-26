import { readFileSync } from "node:fs"

import { registerProducts } from "@/lib/catalog"
import { ROOM_CATEGORIES } from "@/lib/rules"
import { isOutdoorRoom, type Product, type RoomType } from "@/lib/types"

export const CATALOG = JSON.parse(
  readFileSync("data/ikea/catalog.json", "utf8")
) as Product[]

registerProducts(CATALOG)

export const productsForRoom = (room: RoomType) =>
  CATALOG.filter(
    (p) =>
      ROOM_CATEGORIES[room].includes(p.category) &&
      Boolean(p.outdoor) === isOutdoorRoom(room)
  )

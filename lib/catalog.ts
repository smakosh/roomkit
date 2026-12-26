import { FIXTURES } from "./fixtures"
import type { Product } from "./types"

export const PRODUCTS = new Map<string, Product>(FIXTURES.map((p) => [p.id, p]))

export function registerProducts(products: Iterable<Product>) {
  for (const p of products) PRODUCTS.set(p.id, p)
}

export const sizeText = ({ w, d, h }: Product["dims"]) =>
  [w, d, h].map((v) => Math.round(v)).join(" × ") + " cm"

export function productText(p: Product) {
  return `${p.name}${p.type ? ` ${p.type.toLowerCase()}` : ""} — ${p.category.replace("-", " ")} for the ${p.rooms.join(", ")}. Styles: ${p.styles.join(", ")}. ${p.description} Materials: ${p.materials.join(", ")}. Size ${sizeText(p.dims)}. Price $${p.price}.`
}

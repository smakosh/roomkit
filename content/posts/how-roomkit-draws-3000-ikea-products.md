---
title: "How Roomkit draws 3,000 IKEA products to scale"
date: 2026-10-18
kind: blog
summary: "No 3D models from IKEA, no photos cut out by hand. Here is the pipeline that turns a product listing into an isometric sprite in four orientations."
---

*Update, 26 December 2026: this is how the first version worked. Pieces are now rebuilt one by one from their photo and measurements, see [what changed](/changelog).*

Every piece you see in a Roomkit room is a real product you can buy today. None of them came with a 3D model. This is how a product listing becomes a little isometric sprite.

## 1. Fetch the listings

IKEA's search endpoint returns up to a thousand products per query. We run about a hundred queries ("sofa", "bookcase", "sun lounger", "outdoor dining table"…) and dedupe by article number. That gives roughly 8,500 listings with name, type, price, colours, rating, a measurement string such as "180x90 cm" and a product page URL.

## 2. Classify

A list of regular expressions maps the product **type** ("3-seat sofa-bed", "Chest of 6 drawers", "Sun lounger") to one of 43 furniture categories. Anything that is a cover, a leg, a cushion or a spare part is dropped. Products whose type or category path mention "outdoor" are flagged so they only show up on balconies and in gardens.

## 3. Measure

The search result measurement string covers two dimensions at best. For the rest we read the product page, which embeds a JSON block with width, depth, height, length and diameter. Beds are special: the listing gives the mattress size, and we add the frame around it.

## 4. Pick a body

Each category maps to one or more models from Kenney's CC0 Furniture Kit. A corner sofa becomes `loungeSofaCorner`, a round dining table becomes `tableRound`, a sun lounger becomes `loungeChairRelax`. Within a category the product id picks deterministically between the alternatives so the same product always looks the same.

## 5. Scale and recolour

The model is scaled on each axis to the product's real width, depth and height. 200 cm equals one tile. Then materials are recoloured: the product's primary colour goes on its largest material group (fabric for a sofa, wood for a table, metal for a lamp), the second colour on the next group. Materials without a product colour fall back to CSS variables, so the room palette tints them.

## 6. Render four orientations

The model is rotated 0°, 90°, 180° and 270°, projected to dimetric isometric, flat-shaded with one light, and depth-sorted with a pixel A-buffer. Each orientation becomes an SVG `<symbol>` with its view box and real-world size; the four symbols go into one file per product (`public/ikea/<id>.svg`). The browser only downloads the files for products that were picked.

The whole pipeline, 3,063 products in four orientations, runs in under six minutes on a laptop.

## What this does not do

It does not reproduce the exact shape of a product. A KIVIK and a SÖDERHAMN look like two slightly different low sofas, not like their photos. That is the point: the question Roomkit answers is "does this fit and does the room hang together", and for that you need size and colour, not stitching.

---
title: "Whole homes, rotation, 28 countries and accounts"
date: 2026-10-18
kind: changelog
summary: "Roomkit now designs a whole house: floors, balconies and gardens. Rotate any piece, shop IKEA in your country, save and share homes with a link preview."
---

The biggest release since launch. Roomkit went from "one room at a time" to "the whole place".

## Whole homes

- **Floors.** A home starts with a ground floor; add a first floor, a basement, an attic or "Outside" with one click. Every floor holds as many rooms as you like.
- **Balcony and garden.** Two new outdoor room types with 191 outdoor IKEA pieces: loungers, outdoor sofas, dining sets, planters, outdoor rugs and lamps. Gardens get grass, a tree, bushes and a plank fence; balconies get a railing and the building wall with its door.
- **Home overview.** See every room of every floor on one page, with totals per room and for the whole home.

## Rotate anything

Hover a piece and press **R**, or click the rotate handle. Every product is now rendered in four orientations (12,000 sprites instead of 7,000), so chairs, tables, sofas and beds turn properly instead of flipping between two views. Things standing on a piece turn with it.

## IKEA in your country

Pick a country in the header and every card shows the local price, currency and a link to that country's IKEA page. Roomkit matches products by name and variant against 28 IKEA markets, from Morocco to Japan, and tells you when something is not listed locally.

## Accounts, saving and sharing

- Email and password accounts replace the preview password. Disposable email domains, "+" aliases and blocklisted domains are refused; signups back off exponentially per IP and Cloudflare Turnstile can be switched on with two environment variables.
- Homes save automatically as you work. "My homes" lists them all.
- Flip **Share publicly** and you get a link such as `/h/sunny-flat-k3x9a2`. Posting it anywhere shows a generated preview image with up to three of your rooms drawn as sprites.

## More sprites

The base sprite sheet grew from 236 to 624 symbols: stairs, doorways, corner cabinets, a TV with antenna, cardboard boxes, and 28 models from Kenney's Nature Kit (trees, bushes, flowers, pots, rocks, fences, a stone path).

## Also

- Explore page with homes people shared.
- This changelog and a blog.

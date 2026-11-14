# Roomkit

Furnish a whole home before buying a single chair. Answer five questions per room (room, style, palette, mood, priorities) for any of 14 spaces (living, bedroom, kitchen, bathroom, dining, home office, kids room, nursery, entryway, laundry, studio apartment, walk-in closet, balcony, garden). Roomkit picks pieces from about 3,000 real IKEA products, draws each one as an isometric SVG at its real size and colour in four orientations, composes the room, lets you drag and rotate pieces, stacks rooms into floors, shows prices and links for your IKEA country, saves everything to your account and gives each home a shareable link with a generated preview image.

## Run

```bash
npm install
export BETTER_AUTH_SECRET=$(openssl rand -base64 32)
export BETTER_AUTH_URL=http://localhost:3000
export NEXT_PUBLIC_APP_URL=http://localhost:3000   # public origin; makes og:image / og:url absolute on shared homes
export LLM_GATEWAY_API_KEY=llmgtwy_...   # embeddings, LLM, image and voice; the instant engine needs no key
npm run dev   # ploy dev: Next.js plus the Ploy emulator (SQLite in .ploy/, dashboard on :4000); applies migrations/ on start
```

Instead of exporting them, any of these can live in a git-ignored `.dev.vars` file (`KEY=value` per line); `next.config.ts` loads it in development, and exported variables win.

> **Temporary (2026-11-14):** `migrations/` is parked as `migrations-paused/` because Ploy's database provider is refusing reads, which fails every production deploy at the migration step. With no migration files the deploy skips that step. Move the folder back to `migrations/` once Ploy's databases answer again; the schema is already applied in production.

The database is Ploy's SQLite (binding `DB` in `ploy.yaml`). Schema lives in `lib/db/schema.ts`; after changing it run `npm run db:generate` and commit the new file in `migrations/`. Ploy applies pending migrations on production deploys from the default branch.

Optional:

- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` switch on Cloudflare Turnstile for signup and login.
- `BLOCKED_SIGNUP_EMAIL_DOMAINS=example.com,spam.net` refuses signups from those domains (and their subdomains). Disposable domains and `+` aliases are always refused; signups back off exponentially per IP (1 min, 2 min, 4 min… up to 24 h).

## How it works

- **Accounts** (`lib/auth.ts`): Better Auth with email and password on Ploy SQLite through Drizzle. Sessions last 30 days. Rate limits are stored in the database, so no Redis is needed. The signup guard lives in `lib/server/signup-guard.ts`.
- **Homes** (`lib/server/homes.ts`, `app/actions.ts`): a home is floors plus rooms; each room stores the brief, the design and only the layout changes you made (moves and rotations). Homes autosave, `/homes` lists them, `/explore` shows the public ones.
- **Sharing** (`app/h/[slug]`): flip "Share publicly" and the home gets a slug. The page is read-only; `opengraph-image.tsx` composes up to three rooms server-side (`lib/server/scene-svg.ts` flattens the CSS-variable palette into plain colours so Satori/resvg can draw the sprites) and renders a 1200×630 preview.
- **Countries** (`lib/countries.ts`, `lib/server/localize.ts`): 28 IKEA markets. Picked products are matched by name and variant against the chosen market's search API; price, currency and product URL are cached per country in `ikea_locale`. Products that are not listed locally say so and link to a local search.
- **IKEA catalog** (`scripts/ikea`): `npm run ikea:fetch` pulls about 8,500 products from IKEA's search API (indoor and outdoor queries), `npm run ikea:enrich` classifies them into 43 categories, flags outdoor products, keeps about 3,000 and reads real measurements from product pages, `npm run ikea:build` renders every product to `public/ikea/<id>.svg` in four orientations and writes `data/ikea/catalog.json`. Each product picks the closest Kenney model, scaled to its real width, depth and height and tinted with its real colours. The client loads only the SVGs of picked products.
- **Drag and rotate** (`components/room-scene.tsx`, `lib/layout.ts`): every piece can be dragged on the floor; things standing on a piece move with it, wall pieces slide along their wall, and a footprint turns red when it collides. Hover a piece and press R (or click the handle) to turn it; it keeps its centre and carries whatever stands on it. "Reset layout" restores the composed room.
- **Sprite** (`npm run sprite`): `public/room-sprite.svg` is generated from Kenney's Furniture Kit and Nature Kit OBJ models (CC0, `assets/kenney`, `assets/kenney-nature`). Each model is projected isometrically, flat-shaded, depth-sorted with a pixel A-buffer and written as `<symbol>`s in four orientations: 624 symbols including walls, windows, doors, railings, fences, grass, trees, bushes, flowers and light glows. Wood, fabric, wall, floor, leaf and trim colours are CSS variables, so one sprite renders any palette.
- **Outdoor rooms**: balconies get a railing, the building wall with its door and window, and pots; gardens get grass, a plank fence, a tree, bushes and flowers. Only products flagged outdoor are picked for them.
- **Engines** (header switch):
  - _Instant_: local scoring (style, palette colour distance, budget, ratings, how you'll use the room, notes), no API key needed.
  - _Embeddings_: the brief is embedded as three facets (use, style, mood) and every product is ranked by weighted cosine similarity, then filtered by room essentials and dependencies.
  - _LLM_: the model sees the room's categories, fetches the markdown guide for each one it considers (`lib/furniture/*.md`) with a `readCategoryGuide` tool, then returns products, a palette and reasons as structured output.
  - _Decisions_: guides are turned into yes/no and pick-one questions, answered in one `/v1/decisions` call with probabilities.
- **Assembly guides** (`lib/assembly.ts`, `lib/assembly-scene.ts`, `components/assembly/`): every buildable piece in a room gets a step-by-step build drawn in 3D on a turntable. `lib/assembly.ts` turns a product (category, type, real size, colours) into parts and steps with recipes for cabinets, wardrobes, dressers, shelving, tables, chairs, office chairs, sofas, beds, cribs, lamps, mirrors, carts and coat stands, including dowels, cam locks, shelf pins, nails, hinges and runners. Parts are convex solids posed per frame; `lib/anatomy/solid3d.ts` shades them with the [Anatomy](https://github.com/wheresryan22/anatomy) iso kit (`lib/anatomy/iso-kit.ts`, MIT) and sorts them by separating planes where their outlines overlap. `npm run demo:assembly` records `docs/assembly-demo.mp4` against a running dev server.
- **Voice studio** (`components/voice-studio.tsx`, `lib/voice.ts`, `lib/server/voice.ts`, `app/api/voice`): the full screen button on a room (or "Talk to the room") opens the scene edge to edge with a mic. `hooks/use-recorder.ts` records until you stop talking and resamples to 16 kHz WAV in the browser; the clip goes to `/api/voice` with the scene (every piece, its footprint centre and size), and one Gemini call through LLM Gateway returns the transcript, a spoken reply and a list of edits: move, rotate, remove, add, replace, tint, paint, texture, lighting, reset, undo. `applyVoiceAction` applies them on the client: moves snap to the nearest clear floor, added pieces are matched from the IKEA catalog by category, words, colour and height, furniture tints are an SVG filter per piece, and floor and wall finishes are SVG patterns projected onto the isometric planes. Tints and finishes are saved as `finish` on the room. `npm run demo:voice` records `docs/voice-demo.mp4` with spoken requests (macOS `say`).
- **Composition**: `lib/layout.ts` places products against walls, in corners, on surfaces, on walls and from the ceiling, adds kitchen counters, then depth-sorts the sprite `<use>`s. Lighting (daylight, golden hour, evening, night) is applied as blend overlays and lamp glows.
- **Photo render**: pick an image model; models that accept images get the rasterized sprite scene as a layout reference.
- **Changelog and blog** (`content/posts`): markdown with front matter, rendered at `/changelog`, `/blog` and `/blog/[slug]`.
- **Docs**: `docs/architecture.html` explains the flow; `bench/report.html` compares the engines (`npm run bench:run`, `bench:judge`, `bench:report`).

## Tests

```bash
npm run test:e2e   # Playwright: landing, signup guards, compose + rotate + floors + autosave, country prices, public share + OG image, assembly guide, voice studio (typed and spoken), changelog/blog
npm run assembly:audit   # builds every IKEA product and checks it against its listing: door and drawer counts, sliding/glass doors, racks, pedestals, chaises, lamp heads, 0 overlapping parts; --sheet writes contact sheets to /tmp/assembly-audit
```

The suite drives the real app against the local emulator database; it starts `ploy dev` itself unless something is already serving port 3000.

All model calls go through [LLM Gateway](https://llmgateway.io) using the AI SDK and `@llmgateway/ai-sdk-provider`. Embeddings use the gateway's OpenAI-compatible `/v1/embeddings` endpoint through `@ai-sdk/openai-compatible`.

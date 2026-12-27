# Contributing to Roomkit

Thanks for helping. Small fixes can go straight to a pull request. For anything bigger, [open an issue](https://github.com/smakosh/roomkit/issues/new/choose) first so we agree on the way before you spend your evening on it.

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md).

## Good first jobs

| Job                                          | Where to start                                                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Make a piece look more like the real one** | `npm run ikea:worst` lists the drawings that scored lowest against their photo, and says what is wrong with each.                |
| **Place something better**                   | `npm run layout:audit` composes 840 random rooms, `npm run edits:audit` makes 4,800 random edits. The rules are in `lib/layout`. |
| **Fix a build guide**                        | Open a piece, press Build, compare it with the linked IKEA manual. The steps are in `data/ikea/assembly.json`.                   |
| **Add a country**                            | `lib/countries.ts` is one line per market.                                                                                       |
| **Report a wrong piece**                     | [This form](https://github.com/smakosh/roomkit/issues/new?template=wrong_piece.yml) asks for the product link and what is off.   |

## Set it up

You need Node 22 or newer. That is all: the database is a local SQLite file.

```bash
git clone https://github.com/smakosh/roomkit.git
cd roomkit
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000), sign up with any address, and add an LLM Gateway key when it asks. No key yet? The tests run without one.

## How a piece is made

Every piece is a small JSON spec in `data/ikea/specs.json` plus its real size. This is the whole BEKVÄM step stool:

```json
{
  "family": "rack",
  "kind": "steps",
  "hooks": 1,
  "tiers": 2,
  "mats": { "body": ["#d9b48a", "wood"], "shelf": ["#ddba90", "wood"] }
}
```

`lib/model` turns the spec into named parts. The drawing, the 3D model and the build guide all use those parts, so one fix shows up everywhere.

1. Find the piece: `npm run ikea:worst`, or its number at the end of its ikea.com address.
2. Change its spec. The words you can use are in `scripts/ikea/schema.ts`.
3. Draw the catalog again: `npm run ikea:build` (about two minutes, no key needed).
4. Look at it in the app, then run `npm run manuals:audit`.

If the spec cannot say what you need, the family's builder in `lib/model` is the place to teach it.

## Before you open a pull request

```bash
npm run check       # types, lint, 840 rooms, 4,800 edits, 4,352 build guides
npm test            # the real app in a browser, and the audits again; starts everything it needs
```

- One topic per pull request, titled like `fix(layout): keep beds off the radiator`.
- Something visual changed? Add a before and an after picture.
- Something broke before? Add an end-to-end test that fails without your fix.
- Keep the code free of comments; pick names that make them unnecessary.
- Never put keys, addresses or other people's data in code, pictures or logs.

## Database changes

Edit `lib/db/schema.ts`, run `npm run db:generate` and commit the new file in `migrations/`. `npm run dev` applies it locally; Ploy applies it when `main` is deployed.

## License

Your contribution is released under the [MIT license](LICENSE). [NOTICE.md](NOTICE.md) says what belongs to IKEA.

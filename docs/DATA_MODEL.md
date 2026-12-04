# Data model

Schema lives in [`src/db/schema.ts`](../src/db/schema.ts) (Drizzle ORM, Postgres/Neon).
Every table is scoped by a `userId` column (Clerk user id) — there's no separate
`users` table since Clerk owns identity.

## `starter_trays`

A physical tray: a `rows × cols` grid. `date_planted` / `location` / `seed_source` /
`notes` are shared across every cell in the tray.

| column | notes |
|---|---|
| `rows`, `cols` | grid dimensions |
| `date_planted` | not null — inherited by starters created from this tray |

## `plant_starters`

One seed/starter. `tray_id` + `row_index` + `col_index` are set (and a
`starter_trays` row exists) when the starter is a tray cell; all three are `null` for a
standalone starter in the flat `/starters` list. `on delete cascade` on `tray_id` — 
deleting a tray deletes its starters (and their growth logs, transitively).

| column | notes |
|---|---|
| `status` | `starter_status` enum: `seed` → `germinating` → `seedling` → `transplanted` → `growing` → `harvested` / `dead` |
| `date_planted` | not null even for tray cells — copied from the tray at creation time (denormalized, not a live reference) |
| `photo_url` | nullable, a Vercel Blob URL — optional seed *package* photo, distinct from growth-log photos (see [FEATURES.md](./FEATURES.md#seed-package-photos)) |

## `growth_entries`

Dated history for one `plant_starters` row — this is what makes growth "monitored"
rather than a single current-status field. `on delete cascade` on `starter_id`.
Adding an entry with a `stage` also updates the parent starter's `status`.

## `seed_types`

Per-user bank of unique seed/variety names, unique on `(user_id, name)`. Every
starter-creation path (manual add/edit, table import, tray import/edit) upserts into
this table via `ensureSeedTypes()` — see
[`src/app/(app)/starters/seed-types/actions.ts`](<../src/app/(app)/starters/seed-types/actions.ts>).
The metadata columns are nullable, filled either by the seed metadata agent or by
hand on `/starters/seeds` (see
[FEATURES.md](./FEATURES.md#seed-metadata-agent)):

| column | intent |
|---|---|
| `days_to_germinate_min` / `_max` | expected germination window |
| `days_to_transplant_min` / `_max` | days from *planting* (not germination) until typically ready to move out of a tray — feeds the [replant order widget](./FEATURES.md#replant-order-widget) |
| `days_to_maturity` | days from planting to harvest |
| `sun_requirement` | free text, e.g. "full sun" |
| `spacing_cm` | recommended spacing |
| `notes` | free-form, e.g. agent-generated summary |
| `metadata_generated_at` | null until the agent has generated this row at least once; regenerating overwrites all metadata columns including manual edits |

## `user_settings`

One row per user (`user_id` is the primary key — no separate `id`). Currently just
`language` (`app_locale` enum: `en` | `he`), defaulting to `en`. This is the durable
per-account record; the `NEXT_LOCALE` cookie is what actually drives rendering on any
given request (see [FEATURES.md](./FEATURES.md#language-english--hebrew)). The two are
written together whenever the user changes their language on `/settings`, and
`src/proxy.ts` reads this table to (re)set the cookie on any request from a
browser/device that doesn't have it yet — so a fresh browser picks up the account's
saved language automatically instead of defaulting to English.

## `gardens` / `garden_shapes`

Support for multiple gardens per user (see
[FEATURES.md](./FEATURES.md#garden-planning-map--sun-exposure)). `gardens` holds the
geocoded center point (`lat`/`lng`, `numeric(9,6)`) and address label; `garden_shapes`
holds every drawn shape, `on delete cascade` on `garden_id`.

| column | notes |
|---|---|
| `gardens.overlay_image_url` | nullable `text` — Vercel Blob URL of an uploaded plan/blueprint image |
| `gardens.overlay_bounds` | nullable `jsonb`, `{sw: {lat,lng}, ne: {lat,lng}}` — the overlay's axis-aligned fit rectangle |
| `gardens.overlay_opacity` | nullable `numeric(3,2)`, 0–1 |
| `garden_shapes.type` | `garden_shape_type` enum: `boundary` \| `house` \| `tree` \| `vegetable_plot` \| `green_patch` |
| `garden_shapes.color` | nullable `text`, hex string — overrides the type's default color when set |
| `garden_shapes.points` | `jsonb`, `{lat, lng, heightM?}[]` — polygon vertices (trees store a single center point instead). A vertex's own `heightM` overrides `garden_shapes.height_m` for that one corner — used to model a sloped roof on a house; unset on every vertex behaves like a flat roof |
| `garden_shapes.height_m` | nullable, `numeric(5,2)` — only meaningful for `house`/`tree`; feeds the shadow simulation, and is the fallback for any vertex without its own `heightM` |
| `garden_shapes.radius_m` | nullable, `numeric(6,2)` — tree canopy radius, defaults to 1.5m if unset |

Sun exposure results aren't persisted — they're computed on demand from the current
shapes (`computeGardenSunExposure()` in
[`src/app/(app)/garden/actions.ts`](<../src/app/(app)/garden/actions.ts>)) since they're cheap to
recompute and would otherwise go stale every time a shape moves.

## Why not the `xlsx` package

Import parses `.xlsx` with `exceljs` and `.csv` with `papaparse` instead of the more
commonly-known `xlsx` (SheetJS) npm package. The npm-registry build of `xlsx` (0.18.5
at the time this was built) carries an unpatched high-severity prototype-pollution /
ReDoS advisory — SheetJS only ships the fixed build via their own CDN, not npm. Since
import parses untrusted user-uploaded files, that risk wasn't worth it.
`exceljs` pins an old `uuid` with its own moderate advisory; `package.json` has an
`overrides` entry pinning `uuid` to a patched version instead.

# Project Finance and Warehouse Layout integration — 2026-12-23

Branch: `staging` (ported from `9d2b816` after the user corrected the target branch). Contract: the delivered [Project Finance](https://booqable-staging.emi.web.id/swagger/index.html#/Project%20Finance) and [Warehouse Layout](https://booqable-staging.emi.web.id/swagger/index.html#/Warehouse%20Layout) Swagger definitions.

## Project Finance (`/finance`)

- GET `/v1/project-finance` supplies the table, counts, KPI summary, billing totals, next invoice, and pagination. Search, filter, sort and pagination run on the server. Contract `is_set` distinguishes an explicit zero contract from no contract. Average margin uses the server's aggregate percentage.
- GET `/v1/project-finance/export` downloads the entire filtered/sorted CSV, without page/limit. A separate hook uses an explicit download action so mounting the screen never starts an export.
- This overview no longer reads browser finance or derives totals from the rental/outsource lists. Loading/errors never masquerade as zero money. Existing event URLs lead to the integrated Event Finance tab.
- **Existing BE integrations preserved:** Event Detail → Finance is already server-backed on staging. Its eight existing mutation hooks also invalidate the new overview cache. Event Layout/Timeline/Parties/Checklist Settings remain integrated; no server data or existing API payload is overwritten.

## Warehouse Layout (`/warehouse-layout`, `/warehouse-layout/edit?wh=…`)

| Method | Endpoint | Integration |
|---|---|---|
| GET | `/v1/warehouse-layouts` | Physical warehouses, readiness counts, thumbnail, rack/slot summary; fetches every page |
| GET | `/v1/gudang/{warehouse_id}/layout` | Saved snapshot, version and server warnings |
| PUT | same | Atomic snapshot with current `version` and `schema_version: 1` |
| DELETE | same | Body `{ version }`; removes the layout without writing stock |
| GET | `/v1/gudang/{warehouse_id}/layout/items` | All catalogue pages for assignment, rack/slot contents and item attachments |
| POST | `/v1/gudang/{warehouse_id}/layout/photos` | Multipart `file`, `purpose: OBJECT / FLOOR_PLAN`; JPEG/PNG/WebP, max 2 MiB |
| DELETE | `/v1/gudang/{warehouse_id}/layout/photos/{photo_id}` | Best-effort file cleanup only after a successful snapshot save/delete has unlinked every reference |

Each endpoint/method has its own hook file in `src/hooks/api/`; shared DTOs live in `warehouseLayoutContract.ts`, and mapping in `src/lib/warehouseLayoutApi.ts`. Existing axios session headers and React Query provider are reused.

The adapter maps `placements` to rack/bay/level assignments, `attachments.items` to `bg:<barang_gudang_id>` references, server photo IDs/URLs to object photos, and `background` to the floor-plan image. Moving/editing shapes, presets, outline, prefix, equipment, capacity, captions, quantities and pins remain available. Map stock comes from the new live catalogue. Legacy localStorage layout helpers remain for compatibility but no active warehouse screen reads or saves through them.

A version conflict keeps the draft and blocks retrying against a newer revision. Explicit reload asks before discarding it. GET errors do not expose “start empty” over an unknown server snapshot. Catalogue failure blocks save; switching warehouses mounts a fresh editor. Upload/save operations block edits until the operation completes. Successful writes update detail cache and invalidate catalogue/list caches.

JSON import intentionally brings geometry only: placements, stock attachments, background and object-photo references must be added for the target warehouse. This prevents cross-warehouse references and local IndexedDB IDs from reaching the API. Existing browser layouts/photos are left intact, without automatic migration. Location CSV and JSON export still work from the draft. Pick routes remain approximate frontend routes derived from the existing event schedule, not a new backend routing service.

## Verification

- TypeScript: `npx tsc --noEmit` — passed.
- Production build: `npm run build` — passed (existing bundle-size warning).
- Unit/contract checks: `node --test tests/*.test.cjs` — 110/110 pass. New tests cover round trips, references, full pagination, versioned writes, CSV parameters, multipart limits, preservation of Event Layout photo URLs, and overview cache invalidation by existing Event Finance mutations.
- Lint baseline: 12 existing errors + 1 warning in unchanged JSX files.
- Browser: Playwright against the local Vite server with mocked Swagger-shaped responses. Covers server overview/filter/page/CSV; layout save and 409 draft preservation/reload; photo upload/unlink; slot placement and item quantity; floor plan background; warehouse switching; catalogue failure; delete/create. Desktop and 390px finance in light/dark, with no runtime errors or horizontal page overflow.
- No authenticated staging write was performed; actual tenant permissions, storage delivery and real calculations still require a staging smoke test with an authorized account. Test fixture data was never sent to staging.

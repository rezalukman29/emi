# API impact log

Every change that might affect the backend API contract is recorded here: endpoints,
request payloads, field names, query params, response parsing, React Query cache keys,
or behavior the backend relies on. When a change is close to the API but does **not**
affect it, record that too, so nobody has to re-check. Newest first.

Format: date — change — endpoints/fields touched — impact — action needed by backend.

---

## 2026-12-24 — QA inventory + event

- **No contract change**: no new endpoint, field or payload.
- Behaviour the backend will notice: `PUT /v1/fix-list-item/scan` is no longer sent for lines of a box that are already complete; `GET /v1/barang-gudang/detail` for a stock count is now read page by page (`limit=100`, `gudang_id`) instead of one call with `limit=99999`; `GET /v1/event-calendar/clashes` is called for every month of the event; a failed `GET /v3/fix-list-item-event` is retried once in the hub and item history.
- Stock count query key is now `['useGetBarangGudang', 'stock-opname', warehouseId]`.
- Backend still needed (already listed): E-1, E-2, E-5, R-1, R-2, R-3 and B-20.

## 2026-12-23 — Layout photo URL rendering (`getPhotoUrl`)

- **No API contract impact.** Endpoint, upload, response parsing, query/cache keys, ID foto dan payload save tidak berubah.
- Thumbnail/lightbox Event Layout + Warehouse Layout, foto barang lampiran, background canvas dan thumbnail daftar gudang menormalisasi sumber gambar saat render melalui `getPhotoUrl` existing. URL/path mentah BE tetap disimpan dan dikirim saat save.
- Helper mempertahankan `blob:` dan `data:image/…` untuk preview lokal. Tidak meminta perubahan BE atau memigrasikan data.


## 2026-12-23 — Project Finance dan Warehouse Layout pada staging

- GET `/v1/project-finance` (summary/counts/table, search/filter/sort/page/limit), GET `/v1/project-finance/export` (CSV tanpa pagination).
- GET `/v1/warehouse-layouts`; GET/PUT/DELETE `/v1/gudang/{warehouse_id}/layout`; GET `…/layout/items`; POST `…/layout/photos`; DELETE `…/layout/photos/{photo_id}`. Save/delete membawa revision; upload multipart OBJECT/FLOOR_PLAN, JPEG/PNG/WebP maksimal 2 MiB.
- Hook endpoint/metode terpisah. Cache detail/list/catalogue diperbarui setelah write. Delapan mutation Finance event existing kini juga menginvalidasi `['useGetProjectFinance']`; **endpoint/payload existing tidak berubah**.
- Integrasi Event Finance/Layout/Timeline/Parties/Checklist Settings di staging dipertahankan. Komponen attachment mempertahankan URL foto event, callback `onBusyChange`, dan metadata ID foto warehouse.
- Tidak memigrasikan browser data otomatis atau mengubah stok. Tidak ada API baru yang diminta BE. Rincian: `docs/integration-project-finance-warehouse-layout.md`.


## 2026-12-16 — Analisis dan requirement BE Warehouse Layout

- Dokumen berbahasa Indonesia: [api-requirement-warehouse-layout.md](api-requirement-warehouse-layout.md), berdasarkan editor, daftar layout, peta Warehouse Hub, Rack Elevation, dan AttachPanel existing.
- Membedakan lokasi utama barang gudang (rack/bulk/slot) dari lampiran barang dengan qty pada objek; keduanya tidak mengubah stok. Mencakup beberapa foto/caption per objek, background, katalog barang, statistik live, checks, dan kebutuhan ID untuk pick route.
- Usulan endpoint list/detail/save/delete, upload/delete foto, serta katalog barang. Save snapshot atomik dengan revision, pembatasan tenant/role, unassign eksplisit terhadap fallback rack legacy, dan cleanup foto agar draft/Cancel tidak merusak denah tersimpan. Backlog bagian 16 diperbarui.
- Denah/foto masih preview browser; stok existing tetap dari BE. Dokumentasi saja, tanpa perubahan runtime atau klaim endpoint tersedia. Validasi: parsing contoh JSON dan `git diff --check`.

## 2026-12-16 — Requirement BE Project Finance overview

- Dokumen berbahasa Indonesia: [api-requirement-project-finance.md](api-requirement-project-finance.md). Usulan GET `/v1/project-finance` dan `/v1/project-finance/export` untuk KPI, counts tab, tabel, search/filter/sort/pagination, serta CSV seluruh hasil filter.
- Memperjelas status: overview masih memakai browser untuk finance; **Finance pada Event Detail sudah BE**. Requirement memakai sumber Finance event yang sama, tanpa CRUD kedua atau migrasi otomatis data browser.
- Rumus mencakup biaya rental/outsource otomatis per event, invoice draft, overdue/due soon WIB, overpayment, dan margin tertimbang. Akses ADMIN diperiksa server. Backlog bagian 14 diperbarui.
- Dokumentasi saja; belum melakukan integrasi runtime atau mengklaim endpoint tersedia. Validasi: contoh JSON/formula dan `git diff --check`.

## 2026-12-16 — Migrasi empat commit UI dari daniel-staging-web ke staging

- Empat commit 15 Desember (`1d7732b`, `5414b26`, `5af9dfa`, `249cd37`) di-cherry-pick ke staging. Rincian, mapping commit, lokasi UI, dan batas integrasi: [source-migration-2026-12-16.md](source-migration-2026-12-16.md).
- Warehouse picker, panel barang terpadu/History, Add Items B, Event Summary, clash kalender, dan lima alternatif Inventory Detail dipindahkan. **Lima alternatif tetap Preview UI dengan data BE**, bukan data dummy. History memakai agregasi GET existing dan dapat lambat pada pemuatan awal.
- Hook, interface, service, serta integrasi staging Finance/Layout/Timeline/Parties/Checklist Settings dipertahankan. Konflik hanya dokumen log dan kedua riwayat disimpan. Tidak membuat requirement BE baru pada tahap ini.
- Verifikasi migrasi: build dan TypeScript lulus; 100/100 tes lulus. Lint tetap baseline 12 error/1 warning pada file lama yang tidak berubah. Belum diuji visual di browser atau memakai request tenant terautentikasi.

## 2026-12-15 — Inventory detail variants (preview)
- Endpoints: none changed (GET `/v1/barang/{id}` as before).

## 2026-12-15 — Add Items B, Event Summary list, clash cards
- Endpoints: none changed. Event Summary list reads existing fields of GET `/v2/event-filter`.

## 2026-12-15 — Item panel + sticky fix
- Endpoints: none changed. Butuh API (nice to have): one endpoint for an item's history (`GET /v1/barang-gudang/{id}/history`: events with qty/scan out/back, stock counts, stock changes) — today the web scans every event, which is slow the first time.

## 2026-12-15 — Warehouse Hub picker
- Endpoints: none. UI only (reads the same warehouse list).

## 2026-12-10 — Integrasi Checklist Settings

- GET dan PUT `/v1/event-checklist-settings` memakai hook terpisah, interface response, serta mapper 17 field sesuai Swagger. Nilai `false`, enum, dan batas foto 1–20 divalidasi.
- Pengaturan memakai server dan cache React Query per user; Save memperbarui cache lalu refetch. Discard mengembalikan data server; Reset hanya mengubah draft sampai Save. Draft dipertahankan jika gagal.
- Daftar penerima e-mail berasal dari response BE. Halaman memiliki loading, retry, dan form terkunci selama Save. Konsumen checklist memakai hook settings yang sama.
- **Masih preview:** tugas/template/sign-off checklist dan aksi pengiriman e-mail dari tugas. Data settings browser lama tidak dimigrasikan otomatis.
- Validasi: TypeScript, build, dan 6 tes integrasi lulus. Lint masih menghasilkan baseline 12 error dan 1 warning pada file lain. Belum diuji dengan request tenant terautentikasi atau browser visual.

## 2026-12-08 — Requirement API Checklist Settings (usulan)

- **Needs API — menunggu implementasi/konfirmasi BE.** GET/PUT `/v1/event-checklist-settings`; detail: [api-requirement-checklist-settings.md](api-requirement-checklist-settings.md).
- PUT menerima 17 field flat sesuai `ChecklistSettingsDTO`; response yang diusulkan membungkus DTO di `data.settings`, disertai metadata update dan penerima notifikasi khusus admin. Ini memperinci kontrak awal; adapter FE nantinya perlu membaca wrapper tersebut.
- BE perlu menerapkan konfigurasi pada aksi checklist dan queue e-mail transisi done. Tidak ada request/endpoint runtime yang diubah atau diuji langsung pada pekerjaan ini.

## 2026-12-07 — Event Layout (terintegrasi)

GET/PUT/DELETE `/v1/events/{event_id}/layout`; POST `/v1/events/{event_id}/layout/photos` (multipart `file`); DELETE `/v1/events/{event_id}/layout/photos/{photo_id}`. Setiap endpoint memiliki file hook sendiri. PUT mengirim `version` dan seluruh `spaces`, termasuk background, `area_assignments`, shapes, `photos`, dan `items`. Foto JPEG/PNG/WebP dibatasi 10 MB per file sesuai Swagger. Assignment menggunakan `event_item_id` dari barang event, bukan ID master barang. Refetch dilakukan setelah Save/Delete; 409 versi mempertahankan draft dan tidak otomatis mengganti base version.

Foto lama tidak dihapus sebelum Save sukses. Cleanup foto yang masih direferensikan dapat ditolak BE dengan 409 dan menghasilkan peringatan. Tidak menambah endpoint/field baru. Kontrak diperiksa dari salinan Swagger; request langsung ke staging belum diverifikasi karena koneksi gagal. Data preview lokal tidak dimigrasikan otomatis; copy plan lintas event belum diintegrasikan.

## 2026-12-05 — API contracts hand-off
- Docs only: proposed contracts in `docs/api-contracts-handoff-2026-12-05.md`.

## 2026-12-04 — Competitor feature analysis
- Docs only. Endpoints: none.

## 2026-12-04 — Layout UX, vendor sort/actions, product review
- Endpoints: none changed. Local data: none new.

## 2026-12-04 — RFID admin (preview)
- Endpoints: none new; reads GET `/v1/barang-gudang/detail`, GET `/v1/gudang`. New local data: `emi.rfid.v1` (settings, readers, tags). Butuh API: F-22.

## 2026-12-03 — Owner UX round + Event Parties
- Endpoints: none changed. New local data: `emi.eventParties.v1` (Parties preview). Butuh API: F-21.

## 2026-12-03 — PM rules (stock cut / scan / delete)
- Endpoints: none changed. Web reads `scan_type` from the event (already in the payload) and `is_finished` from the event list to block delete.
- Butuh API: R-1 (cut at stage), R-2 (scan per QR Type), R-3 (refuse delete + password override endpoint).

## 2026-12-02 — Responsive audit
- Endpoints: none. Local data: none.

## 2026-12-02 — Review + backend requirements doc
- Endpoints: none changed. Local data: IndexedDB `emi-layout-images` now cleaned of unused photos (>24 h, not referenced by `emi.whLayout.v1` / `emi.eventLayout.v1|v2`).
- Full backend list: `docs/backend-requirements-2026-12-02.md`.

## 2026-12-01 — Realistic layouts + attachments
- Endpoints: none changed, none added. Reads only data already fetched: warehouse stock (`GET /v1/barang-gudang/gudang/{id}` through the hub query `whHubStock`) and event lines (existing event-item GET via `useGetEventItem`). No writes.
- Local data: layout JSON gains optional `equipment`, `locZone`, `shape.attach { images[{id, caption}], items[{key, name, qty, unit?, photo?}] }`, kind `pin`. New IndexedDB `emi-layout-images` for photo blobs. Same localStorage keys; normalised on load.
- Butuh API: F-20 in backend-notes (layout storage + attachment fields + image upload).

## 2026-12-01 — Bug report v3 (reproduction steps)
- Endpoints: none changed (docs only).

## 2026-11-29 — E2E test on staging
- Endpoints: none changed. Modify item now calls `GET /v1/barang-gudang/{id}` before `PUT /v3/fix-list-item` when qty goes up. Writes made during the test were QA- data only, all deleted.
- Backend bugs E-1 … E-9 in backend-notes (stock integrity).

## 2026-11-29 — Logic audit
- Endpoints: none changed. Item history reads all pages of `GET /v1/stock-opname`. Local data: finance summary gains `overpaid` (computed, not stored).

## 2026-11-29 — QA: booking + inventory
- Endpoints: none changed. Item history / hub now read all pages of `GET /v2/event-filter` (more GETs when >100 events per status). Cart item gets local field `stockCap` (not sent to API).
- Butuh API: server-side over-booking check (B-25), paging fix (B-20).

## 2026-11-28 — QA round + fixes
- Endpoints: none. Local data: none.

## 2026-11-27 — Landing polish + feature review
- Endpoints: none. Local data: none.

## 2026-11-27 — Data kit: export, import, sort, search, row detail on every list module
- Endpoints: none new. Import calls existing POSTs (`addItemcategory`, `addSatuan`, `addArea`, `addSubArea`, `addGudang`) once per valid row, only after the user confirms the preview.
- Butuh API: bulk import (items, vendors, users) and export-all for server-paged lists — backend-notes F-18, F-19.
- Local data: none new.

## 2026-11-27 — PRD refresh

- **Endpoints touched:** none (docs + static page text).

## 2026-11-27 — Public landing page (/welcome)

- **Endpoints touched:** none (static page).

## 2026-11-27 — Event timeline (agenda), Event Agenda menu, timeline in the event report

- **Endpoints touched:** none. Reads `/v1/event/{id}` (dates) and `/v3/fix-list-item-event` (scan dates).
- **Needs API — waiting for backend:** agenda storage per event (backend-notes F-17).

## 2026-11-27 — Item history line (Warehouse Inventory)

- **Endpoints touched:** none changed. Reads `/v2/event-filter` (all lifecycles), `/v3/fix-list-item-event` per event (≈56
  calls, 6 parallel, once per 10 min), `/v1/stock-opname`, `/v1/barang-gudang-history/{id}`.
- **Needs API — waiting for backend:** item timeline endpoint (backend-notes F-16). Also: history endpoint returns empty.

## 2026-11-27 — Warehouse Layout as its own menu

- **Endpoints touched:** none. Same reads as before (warehouses, stock per warehouse, schedule). API need unchanged (§16).

## 2026-11-27 — Warehouse Hub design review (tidy layout)

- **Endpoints touched:** none (layout only).

## 2026-11-27 — Layout polish, empty warehouse handling, backend notes

- **Endpoints touched:** none. `GET /v1/barang-gudang/gudang/{id}` 400 is now treated as an empty list in
  `useGetWarehouseItems` too (Warehouse Detail). New doc `docs/backend-notes.md` lists every backend item outside
  the layout features.

## 2026-11-27 — Event layout v2: several spaces, round / free-form shapes, rotation

- **Endpoints touched:** none. **Needs API — waiting for backend:** §17 now stores a plan with several spaces.

## 2026-11-27 — Event layout map (tab "Layout" in Event Detail, preview)

- **Endpoints touched:** none. Reads `/v3/fix-list-item-event` (`area_name`, `sub_list_name`, `scan_out`, `scan_in`).
- **Needs API — waiting for backend:** event layout storage + item placement (api-backlog §17).

## 2026-11-27 — Layout editor v2 ("much more advanced and detailed")

- **Endpoints touched:** none. Reads `rack` and `level` from `/v1/barang-gudang/gudang/{id}` for placement.
- Found: `/v1/barang-gudang/gudang/{id}` answers **400** for a warehouse without items (ids 25, 26, 28 on staging)
  instead of an empty list. FE now treats it as empty; backend should return `200` with `[]`.
- **Needs API — waiting for backend:** §16 extended (slots, floor photo, export format).

## 2026-11-27 — Warehouse layout editor + floor map (preview)

- **Endpoints touched:** none. Reads existing `/v1/barang-gudang/gudang/{id}` (now also uses its `rack` field).
- **Needs API — waiting for backend:** layout storage per warehouse, capacity per block, item ↔ block placement
  (api-backlog §16). Until then layouts live in one browser only.

## 2026-11-27 — Warehouse Hub live monitor (motion, dashboard) + label warehouses

- **Endpoints touched:** none changed. Hub queries now re-poll every 2 minutes while the page is open
  (`/v1/barang-gudang/gudang/{id}` per physical warehouse, `/v2/event-filter`, `/v3/fix-list-item-event`).
- **Needs API — waiting for backend:** a field on `/v1/gudang` marking label/ownership buckets (e.g. `is_label` or
  `type: physical|label`) so the FE stops matching names (§13).

## 2026-11-27 — Tables: sort state, rows per page, no double "New", tidy Inventory

- **Endpoints touched:** none changed. Server-paginated lists now send `limit` = 10/20/50/100 (user choice) instead of a
  fixed value. Check: backend accepts `limit` up to 100 on these lists (verified on `/users`: 50 rows returned).

## 2026-11-26 — UX review outside the event pages (fixes)

- **Endpoints touched:** none changed. New client behaviour: any **401** response now logs the user out locally (removes
  localStorage `auth`) and goes to `/login?expired=1`. Check: does the backend ever return 401 for something other than an
  invalid/expired session? If yes, tell us and we narrow the rule.
- **Needs API — waiting for backend:** §15 (server validation of event dates, no negative stock).

## 2026-11-26 — Warehouse Hub + Project Finance (preview)

- **Endpoints touched:** none changed. Warehouse Hub reads `/v1/gudang`, `/v1/barang-gudang/gudang/{id}`, `/v2/event-filter`,
  `/v3/fix-list-item-event`, `/v2/barang-gudang/detail`, `/v1/stock-opname` and writes only through the existing
  `POST /v1/moving-order` (guided form, qty capped at the source stock in the UI). Finance reads `/v1/loan-items`,
  `/v1/outsource-items`, `/v2/event-filter`.
- **Needs API — waiting for backend:** warehouse schedule (§13) and the whole finance model (§14). Finance data is per browser.

## 2026-11-24 — AI Tools hub + 3 Star Protection (preview)

- **Endpoints touched:** none changed. Event Detail reuses data it already loads (event, item lines, clash report).
- **Needs API — waiting for backend (owner asked for a mock first):** settings, event brief, AI analyze endpoint,
  suggestion states, checklist hand-off. `docs/api-backlog.md` §12, contract `src/hooks/api/threeStarContract.ts`.
  Local data: localStorage `emi.threeStar.v1`; AI checklist tasks go into the checklist preview store (`emi.checklist.v2`).

## 2026-11-24 — Rental availability hints in Add Items (+ business rule)

- **Endpoints touched:** none changed. Read-only reuse of `GET /v1/event-calendar/clashes?month=` (the event's start
  and end month) in Event Detail; `useGetEventCalendarClashes` now skips the call while the month is empty.
- **Business rule recorded (owner):** inventory is lent to events; returning adds stock back; availability must be
  predicted by dates. **Needs API — waiting for backend:** availability for a date range and date-based checks when
  adding items (`docs/api-backlog.md` §11). Open question: the server refuses more than today's shelf stock even when
  items are back before the event — should it check by the event's dates?

## 2026-11-23 — PRD refresh

- **Endpoints touched:** none (documentation only). The PRD lists the same "Needs API" items as `docs/api-backlog.md`.

## 2026-11-23 — Event Checklist v2 (groups, assign, proof, admin e-mail, untick log, filter) + API backlog doc

- **Existing endpoints changed:** none. Read-only reuse of `GET /v1/get-all-user` (page 1, limit 200) for the
  assignee picker and the admin e-mail recipients (`is_admin = 1` or `user_type = ADMIN`, field `email`).
- **Needs API — waiting for owner / backend (preview stays in the browser, owner approved the mock preview
  2026-11-20):** everything in this change is stored in `localStorage['emi.checklist.v2']`, **e-mails are not
  sent**. The proposed contract was rewritten for v2 (`src/hooks/api/eventChecklistContract.ts`):
  - Groups replace stages: `event_status_id` removed from items/templates → `group_id`; new group endpoints
    (CRUD + reorder) for templates and for each event; sign-offs move to `…/groups/{groupId}/sign-offs`.
  - New fields: `requires_report` (template + item), `assignee_user_id` on create/update, activity actions
    `unchecked`, `assigned`, `edited`, `email_sent`; summary `required_open` (was `blocking_items`),
    `my_open_items`, filter `assignee_id`; settings `notify_admins_enabled`, `notify_admins_when`
    (`require_sign_off_before_next_stage` removed).
  - Server rules: refuse ticking without the required photo / report (422); allow unticking and log it;
    e-mail all admins when a task is ticked (setting); 423 when editing a locked group.
  - The stage-change gate from v1 is dropped (groups are not stages) — **question for the owner**, see
    `docs/api-backlog.md` §1.
- **New doc:** `docs/api-backlog.md` — one list of every API the backend still has to build (owner request).

## 2026-11-23 — Add Items stock tabs, default warehouse, version B

- **Endpoints touched:** none changed. Read-only reuse of `GET /v2/barang-gudang/detail` (same params:
  page, limit 30, search, categoryId, gudang_id). Default warehouse = highest `stok_gudang` in the item's
  `warehouses[]`; tabs split the loaded items by "any warehouse has stock". Add to cart / Save to Event unchanged.
- **Optional (not blocking) — backend could add:** a stock filter on `/v2/barang-gudang/detail`
  (e.g. `in_stock=1|0`) plus counts for both, so the Available / Out of Stock counts are exact and the
  frontend does not need to load extra pages. Today the counts cover only the items loaded so far ("+" shown).

## 2026-11-23 — Event Detail B v3, Events tab memory, delete confirm, Event History

- **Endpoints touched:** none changed. B v3 shows fields already in `GET /v1/event/{id}` (`event_start`,
  `event_end`, `address`, `PIC`, `event_code`). Delete still calls the same delete endpoint; the typed-name
  check is front-end only and uses `total_items` from `/v2/event-filter`. Tab memory is URL + sessionStorage
  (`emi.event.tab.v1`).
- **Question for backend:** what happens to an event's items (stock, scans) when an event that has items is
  deleted? The UI now only warns "cannot be undone"; if the server refuses or should refuse, tell the owner.
- **Needs API — waiting for owner / backend: Event History (activity log).** The page runs on **dummy data**
  (owner asked for it). Needed: `GET /v1/event/{id}/activity?page&limit&type&search` returning
  `{ id, event_id, type (event|stage|item|scan|file|checklist), action, message, changes[{field,from,to}],
  meta, user_id, user_name, created_at }`, newest first, and the backend writing one row for every change on
  an event (create/edit with before/after, stage moves, items added/removed/modified, ownership, scan in/out,
  checking started, broken reports, file upload/delete). Full contract: `src/hooks/api/eventHistoryContract.ts`.

## 2026-11-22 — Event Detail layout B v2

- **Endpoints touched:** none. Same requests; filters and *Refresh items* reuse the existing params and
  `refetchEventItems()`.

## 2026-11-22 — Event Detail layout B + A/B switcher

- **Endpoints touched:** none. Same queries and mutations in both layouts; B's refresh icon calls the existing
  `refetchEventItems()` and the ownership filter applies on change instead of on *Check* (same request params).
  Only new local state: localStorage `emi.ui.variant.v1`, `emi.ui.variantSwitcher.pos.v1`, `emi.ui.variantSwitcher.hidden.v1`.

## 2026-11-22 — PIC from users, Event Detail menu, item drawer, assistant hidden

- **Endpoints touched:** read-only reuse of `GET /v1/get-all-user` (page 1, limit 100, `search`) for the
  PIC picker. The event create/edit payload is unchanged: `PIC` is still a string (the user's full name).
  If PIC should later be a user id (to follow renames or filter "my events"), that needs a new field.
- Menu, print chooser, drawer and hiding the assistant: no API impact.
- **Waiting for owner / backend — rich text for Description and Note:** the fields stay the same but their
  content would become formatted text (HTML or Markdown). Everything that reads them as plain text
  (mobile app, event cards, print plan, summary, search) would show the markup unless it is changed too,
  and the backend should sanitise stored HTML (XSS). Options: (A) HTML + sanitising on the server + a
  renderer everywhere; (B) Markdown (stays readable as plain text in old clients); (C) keep plain text with
  line breaks. Needs a new editor dependency on the web.

## 2026-11-22 — Event list: Overdue chip, clickable cards, tooltips

- **Endpoints touched:** none. The Overdue chip reads the existing `event_start` / `event_end` /
  `date_event` of `/v2/event-filter` records.
- **Needs API — waiting for owner / backend:** an **Overdue tab** (events whose finish date has passed but
  are still Upcoming / On Going), with its count and pagination. Tabs and counts come from the server
  (`/v2/event-filter?status=<lifecycle>`), so the frontend cannot move events between tabs on its own.
  Options: (A) add lifecycle `overdue` to `/v2/event-filter` (status filter + count), or (B) add an end-date
  param, e.g. `end_to=<yyyy-mm-dd>` together with `status=upcoming|on-going`, so the frontend builds the tab.
  Also a product decision: should overdue events leave Upcoming / On Going, or stay there and also show in Overdue?

## 2026-11-22 — Sidebar foldable groups / nested menus

- **Endpoints touched:** none. Menu structure and local UI state only (`localStorage` `emi.sidebar.open.v1`).

## 2026-11-20 — Event Checklist in Event Detail (mock) + stage fix

- **Endpoints touched:** none changed. Read-only reuse of `/v2/event-filter` (overview list),
  `/v1/event/{id}` and `/v1/event-status/get-all` (stages). The Event Detail stage fix only waits for
  `/v1/event/{id}` before choosing the current stage; no request or parsing change.
- **Needs API — waiting for backend (owner chose a mock preview for now, 2026-11-20):** the whole
  checklist (templates per stage, items per event, status/photos/notes, sign-offs, settings) as written in
  `src/hooks/api/eventChecklistContract.ts`. Today it is stored per browser in
  `localStorage['emi.checklist.v1']`. Priority endpoints for "checklist inside every event":
  `GET /v1/events/{eventId}/checklist`, `PATCH …/checklist/items/{itemId}` (status, note),
  `POST …/items/{itemId}/photos`, `POST/DELETE …/stages/{eventStatusId}/sign-offs`,
  `GET/POST/PATCH/DELETE /v1/checklist-templates` (keyed by **real** `event_status_id`).
  Template ids and stage ids in the preview are local; they cannot be migrated to the server as-is.

## 2026-11-20 — Event Calendar filters

- **Endpoints touched:** none. Filters run in the browser on the existing responses of
  `GET /v1/event-calendar?month=` and `GET /v1/event-calendar/clashes?month=`.
- **Impact:** none.

### Needs API — waiting for owner / backend

Filters the owner may expect on the calendar but which the current responses cannot support:

| Filter | Needed in `/v1/event-calendar` → `days[].events[]` (or as query params) |
|---|---|
| Event stage (Event Status) | `status_id` (and name) per event; or `?status_id=` param |
| Lifecycle (On Going / Ready for Checking / …) | `lifecycle_status` per event; or `?lifecycle=` param |
| PIC | `pic` per event |
| Warehouse | warehouse(s) the event's items come from |
| Item category (clash table) | `category_id` / `category_name` per clash row in `/clashes` |

Option A (smallest): add the fields to each event / clash row, filtering stays in the browser.
Option B: accept the same params as `/v2/event-filter` (`status_id`, `location_id`, `status`) on both
calendar endpoints so the server filters and the summary counts stay server-side.

## 2026-11-20 — Event list cards: cover photo + item count

- **Endpoint touched:** `GET /v2/event-filter` — **read-only parsing**, no request change.
- **Fields read (optional):** `images` (also `image` / `cover_url`) for the card cover; `total_items` for the
  item count. Missing fields are handled (no cover / no count).
- **Assumption — please confirm:** does the list return `images`, and as a URL or raw base64 (the create/edit
  form uploads raw base64)? A URL is preferred for list performance.
- **Label only:** lifecycle `checking-inventory` is now *displayed* as "Ready for Checking"; the value sent to
  and read from the API is unchanged.
- **Not done, needs backend:** `partial-return` lifecycle status and partial transfer (see
  `docs/source-migration-53aaf50.md`).

## 2026-11-20 — Light / dark mode

- **Endpoints touched:** none. The theme choice is stored only in the browser
  (`localStorage` key `emi.theme.v1`: `light` | `dark` | `system`); nothing is sent to or
  read from the backend, and it is not part of the user/account data.
- **Impact:** none. If the theme should later follow the account across devices, that
  needs a new user-preference field/endpoint (not requested).

## 2026-11-20 — Sidebar redesign

- **Endpoints touched:** none. CSS, icons and markup only.
- **Impact:** none.

## 2026-11-20 — Event Checklist v2 (more NEW endpoints/fields)

- **Existing endpoints changed:** none (still mock data, no requests).
- **Changed in the proposed contract** (`src/hooks/api/eventChecklistContract.ts`), on top of the
  2026-11-20 checklist entry below:
  - Item: `is_done`/`done_by_name`/`done_at` replaced by `status` (`open|done|na|issue`),
    `status_by_name`, `status_at`; new `note`, `requires_photo`, `photos[]`.
  - Template: new `requires_photo`.
  - New: `POST/DELETE /v1/events/{eventId}/checklist/items/{itemId}/photos[/{photoId}]` (multipart),
    `GET …/items/{itemId}/activity`,
    `POST/DELETE /v1/events/{eventId}/checklist/stages/{eventStatusId}/sign-offs`,
    `GET/PUT /v1/event-checklist-settings`.
  - Summary: `done_items` → `resolved_items`, new `open_issues`.
  - Requested gate on the existing event status-change endpoint now also returns
    `open_issues` and `missing_sign_off_roles`.
- **Backend action:** file storage for photos (size limit, compression, retention, EXIF/GPS policy),
  signature images, lock rule (423 when a signed-off stage is edited), settings table per tenant.

## 2026-11-20 — Build info in the sidebars

- **Endpoints touched:** none. Data comes from git / Vercel env vars at build time.
- **Impact:** none.

## 2026-11-20 — Event Checklist module (NEW endpoints needed)

- **Area:** `src/pages/EventChecklistPage.tsx` (currently mock data, no requests sent).
- **Existing endpoints changed:** none.
- **New endpoints the backend must build** (full contract with DTOs:
  `src/hooks/api/eventChecklistContract.ts`):
  - Templates per stage: `GET/POST /v1/event-checklist-templates`,
    `PUT/DELETE /v1/event-checklist-templates/{id}`, `PUT /v1/event-checklist-templates/reorder`.
  - Checklist of an event: `GET /v1/events/{eventId}/checklist`,
    `POST /v1/events/{eventId}/checklist/items`,
    `PUT/DELETE /v1/events/{eventId}/checklist/items/{itemId}`,
    `POST /v1/events/{eventId}/checklist/sync-templates`.
  - Overview: `GET /v1/event-checklists/summary` (paginated, progress per event).
- **Behavior change requested on an existing endpoint (later):** the event status-change
  endpoint should refuse leaving a stage while required checklist items of that stage are
  open (HTTP 422 with `data.open_required_items`). Not wired in the front end yet.
- **Backend action:** build the endpoints above; on event creation, copy templates into the
  event checklist (`due_date = start_date + due_offset_days`).

## 2026-11-20 — Event Settings rule guide redesign

- **Area:** `src/pages/EventStatusPage.tsx` (Event Status / Event Settings page).
- **Endpoints touched:** none. `/v1/event-status/get-all`, create, update, delete and
  reorder calls are unchanged; the rule flags (`cutting_stock`, `stock_return`,
  `allow_add_item`, `allow_delete`, `check_ownership`, `production_item`, `borrow_item`,
  `outsource_item`, `action`) are read and sent exactly as before.
- **Impact:** none — UI, copy (i18n) and CSS only.
- **Backend action:** none.

## 2026-11-20 — App version in the sidebars

- **Endpoints touched:** none. Version is read from `package.json` at build time.
- **Impact:** none.

## 2026-11-26 — Perbaikan frontend

Login menggunakan `user_type` dari respons yang sudah ada. Pemulihan status memakai endpoint update event yang sudah tersedia dan mempertahankan data event, termasuk `location_id`; tidak ada endpoint baru. Edit barang tetap mengirim stok lama.

## 2026-12-07 — Integrasi Event Parties

Event Detail menggunakan GET/POST `/v1/events/{event_id}/parties` serta PUT/DELETE `/v1/parties/{id}`. Data preview lama di browser tidak dimigrasikan otomatis.

## 2026-12-07 — Timeline Event Detail

Menggunakan GET `/v1/events/{event_id}/timeline` dan `/timeline/calendar`, POST `/v1/event-timeline`, PUT/DELETE `/v1/event-timeline/{id}`; filter kind dan include_milestones dikirim ke server. Agenda lokal lama tidak dimigrasikan otomatis.


### Event Finance — 7 Desember 2026

Event Finance memakai GET /v1/events/{event_id}/finance; PUT contract; POST invoice-schedule, costs, extra-charges dan extra-charges/invoice; DELETE costs/{cost_id}; GET/PATCH /v1/invoices/{id}; POST /v1/invoices/{id}/payments. Biaya rental dan outsource berasal dari summary backend.

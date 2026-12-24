# AI hand-off log

Running log for AI agents (any model) so work can continue safely after a hand-off.
Standing rules are in [`/CLAUDE.md`](../CLAUDE.md). Newest entry first.
Each entry: what changed, files, why, state left behind, open items.

## 2026-12-24 — QA inventory + event

- Read the scan counters ONLY through `src/lib/scanMovement.ts` on warehouse-side screens (`scan_in` = left the warehouse, `scan_out` = back). GROUP events count one scan as the whole line.
- `fetchAllPages(..., strict = true)` throws instead of returning a half list; used by the hub, item history and stock count.
- Branch: owner decided `daniel-staging-web` is the target for all web work (CLAUDE.md updated).
- Tested with a fake stateful backend in a browser (not in the repo), not on live staging. Open items: see the QA report.

## 2026-12-23 — URL foto Event Layout dan Warehouse Layout

- Tetap di staging. `AttachPanel.Thumb` memakai `getPhotoUrl` untuk thumbnail dan lightbox kedua fitur; foto barang lampiran, background `LayoutCanvas`, dan thumbnail daftar Warehouse Layout memakai helper yang sama.
- Path `users/…` diarahkan ke storage Booqable, URL storage IP lama diganti host storage, dan path foto legacy mengikuti helper existing. `blob:` / `data:image/…` dipertahankan untuk preview lokal.
- Normalisasi hanya saat render; URL/ID foto asli dalam adapter, cache, draft dan payload save BE tidak diganti. Tidak ada endpoint baru.
- Validasi: TypeScript/build lulus; 113/113 tes lulus; lint tetap baseline 12 error + 1 warning. Tes URL mencakup storage lama/relatif, preview lokal dan round-trip payload. Uji browser lokal memuat gambar pada thumbnail/lightbox Event + Warehouse, foto barang, kedua background SVG serta preview blob/data; tidak menulis tenant staging.

## 2026-12-23 — Integrasi Project Finance + Warehouse Layout di staging

- Port commit `9d2b816` ke **staging** atas koreksi pengguna; jangan memakai branch daniel-staging-web untuk tugas ini. Integrasi Finance/Layout/Timeline/Parties/Checklist Settings existing dipertahankan.
- `/finance` sekarang memakai summary/counts, search/filter/sort/pagination dan CSV BE. **Finance per event sudah BE di staging**; mutation existing juga menginvalidasi cache overview agar total tidak tertinggal.
- Warehouse list/editor/map menggunakan API layout, katalog barang, primary rack/slot placement, lampiran barang, upload foto objek/background dan revision save/delete. Komponen foto memakai callback existing Event Layout; URL foto event dan `onBusyChange` dipertahankan.
- Browser preview lama tidak dimigrasikan otomatis; import layout membawa geometri saja. Event Layout/Finance tidak diturunkan menjadi preview.
- Validasi: TypeScript/build lulus; 110/110 tes lulus; lint tetap baseline 12 error + 1 warning. Rincian kontrak/QA: `docs/integration-project-finance-warehouse-layout.md`. Tidak melakukan write tenant ke staging untuk pengujian.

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

## 2026-12-10 — Integrasi Checklist Settings

- GET dan PUT `/v1/event-checklist-settings` memakai hook terpisah, interface response, serta mapper 17 field sesuai Swagger. Nilai `false`, enum, dan batas foto 1–20 divalidasi.
- Pengaturan memakai server dan cache React Query per user; Save memperbarui cache lalu refetch. Discard mengembalikan data server; Reset hanya mengubah draft sampai Save. Draft dipertahankan jika gagal.
- Daftar penerima e-mail berasal dari response BE. Halaman memiliki loading, retry, dan form terkunci selama Save. Konsumen checklist memakai hook settings yang sama.
- **Masih preview:** tugas/template/sign-off checklist dan aksi pengiriman e-mail dari tugas. Data settings browser lama tidak dimigrasikan otomatis.
- Validasi: TypeScript, build, dan 6 tes integrasi lulus. Lint masih menghasilkan baseline 12 error dan 1 warning pada file lain. Belum diuji dengan request tenant terautentikasi atau browser visual.

## 2026-12-08 — Requirement API Checklist Settings

- Dokumen BE: [api-requirement-checklist-settings.md](api-requirement-checklist-settings.md), mencakup GET/PUT konfigurasi tenant, 17 field/default dari UI, metadata penerima admin, validasi, dan acceptance criteria.
- Aturan endpoint checklist dijelaskan untuk foto/catatan, status N/A/Issue, sign-off/lock/reopen, planning, izin hapus, dan notifikasi e-mail berbasis transisi done.
- Dokumentasi saja; halaman settings tetap preview browser. Ketersediaan API belum diverifikasi dan tidak ada perubahan runtime.

## 2026-12-07 — Event Layout terintegrasi backend

Event Detail → Layout memakai hook terpisah: `useGetEventLayout`, `useUpdateEventLayout`, `useDeleteEventLayout`, `useUploadEventLayoutPhoto`, dan `useDeleteEventLayoutPhoto`. Adapter `eventLayoutApi.ts` menerjemahkan geometri, assignment barang event, serta beberapa foto per objek. Save mengirim seluruh space dengan versi GET saat mulai edit; konflik 409 mempertahankan draft dan meminta Cancel untuk memuat versi terbaru. Foto yang dilepas baru dibersihkan setelah Save sukses; Cancel membersihkan upload baru. Warehouse Layout tetap memakai penyimpanan lokal. Layout preview lama tidak dimigrasikan otomatis; copy lintas event dari browser tidak ditawarkan pada panel backend.

Validasi: TypeScript dan build lolos; tes adapter/attachment/layout standards lolos. ESLint repo belum mengonfigurasi file TypeScript sehingga pemeriksaan tersebut diabaikan. Request langsung ke staging belum diuji karena koneksi host gagal.

## Start here (updated 2026-11-27)

> **Dev hand-off (2026-12-05):** API contracts for every new feature, marked FE / BE and by status → `docs/api-contracts-handoff-2026-12-05.md` (PDF in `docs/qa/`).

**What EMI is.** EMI is event inventory for decoration companies. Items are *lent* to events and come back, so
availability depends on dates. The product truth is `docs/prd/PRD-2026-11-27.md`.

**Where things are**

| Need | File |
|---|---|
| What the product does (rules, questions) | `docs/prd/PRD-2026-11-27.md` |
| What backend must build or fix, with a check for each item | `docs/backend-notes.md` (B-xx bugs, R-xx assumptions, F-xx features) |
| API contracts per feature | `docs/api-backlog.md` §1–§17 |
| Screen map and UI changes | `docs/ui-changes.md` |
| API impact per change | `docs/api-impact-log.md` |
| Changelog | `docs/update-history.md` |

**Status integrasi staging (2026-12-16).** Finance, Event Layout, Event Timeline, Event Parties, dan Checklist Settings sudah memakai BE; baca entri integrasi Desember dan catatan migrasi terbaru.

**Masih preview/lokal:** tugas/template/sign-off Event Checklist dan notifikasi dari tugas, 3 Star, Warehouse Layout, RFID, serta Event History dummy. Lima alternatif Inventory Detail adalah preview desain dengan data BE, bukan seed dummy.

Real-data screens that are slow until an API exists:
- Warehouse Hub schedule;
- Item History.

**Main modules (code)**

| Module | Files |
|---|---|
| Warehouse Hub | `src/pages/WarehouseHubPage.tsx`, `src/components/warehouse/HubMonitor.tsx`, `src/lib/warehouseHub.ts` |
| Warehouse Layout | `src/pages/WarehouseLayoutsPage.tsx` (list + map), `src/pages/WarehouseLayoutPage.tsx` (editor), `src/components/warehouse/{LayoutCanvas,WarehouseMap,RackElevation,LayoutThumb}.tsx`, `src/lib/warehouseLayout.ts` (model, slots, routes, validation, shapes) |
| Event Layout | `src/components/event/EventLayoutPanel.tsx`, `src/lib/eventLayout.ts` (spaces, templates, zone matching) |
| Event Timeline | `src/components/event/EventTimelinePanel.tsx`, `src/pages/EventAgendaPage.tsx`, `src/lib/eventTimeline.ts` |
| Item History | `src/components/warehouse/ItemHistoryDrawer.tsx`, `src/lib/itemHistory.ts` |
| Landing | `src/pages/LandingPage.tsx`, `src/landing.css` (route `/welcome`, public) |

**Rules that bite**
- Every string goes into both `src/locales/en` and `src/locales/id`.
- Use CSS tokens so dark mode works.
- `src/service/axios.ts` and some pages use CRLF line endings. Keep them (patches need `git am --keep-cr`).
- Tenant routes go in the `/` block of `App.tsx`, not the `/superadmin` block. A merge once put them in the wrong
  block and caused 404s.
- "Admin" means `user_type === 'ADMIN'`.
- Staging writes are allowed only with QA- data, and must be cleaned up afterwards. Never use the production token in
  `src/service/axiosEmi.ts`.

**Checks before handing over**
- `npm run build`, `npx tsc --noEmit -p .`, `npm run lint`, `node --test tests/*.cjs`.
- Baseline: lint 12 errors / 1 warning (pre-existing), tests 40/40.
- Click through the screens you changed with Playwright, at 1440 px and 390 px.

**Delivery.** The owner works on branch `daniel-staging-web`. Changes arrive as `git format-patch` files (apply with
`git am --keep-cr`) or as a git bundle when a merge is involved.

---

## 2026-12-15 — Inventory detail: 5 layout proposals (preview, owner to choose)
- Who: Claude, on PM request ("buatkan 5 variasi detail page"). Status: kept as preview until the owner picks one; the chosen one replaces the current page and the rest are removed.
- `/inventory-detail?id=…&v=1..5` (`src/pages/InventoryDetailVariants.tsx`, `src/inventoryVariants.css`); a Preview 1–5 bar on top of the current page and of each variant. 1 Product page · 2 Dashboard · 3 Tabs · 4 Warehouse focus ("Can I book it now?", spot per warehouse, link to map) · 5 Profile + activity feed. All use the same real data (GET `/v1/barang/{id}`: stock summary, stock per warehouse) and the item history line.
- Also: master item panel now reads warehouse stock from `stok` (field name in the API) — it showed 0 before.
- API: none changed. Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 89/89, browser 1440 + 390 px. Photos fall back to initials when the image server is unreachable.

## 2026-12-15 — Add Items = version B; Event Summary list redesigned; calendar clash cards cleaned up
- Who: Claude, on PM request (head-of-product pass).
- Add Items: version B is now the only version (A/B switch for Add Items removed; Event Detail switch stays). `src/lib/uiVariant.ts` always returns B for `addItems`.
- Event Summary (`/event-report`): before = plain table of links + date. After = KPIs (running now, starting in 30 days, need attention = ended but units still out, units still out), search by event/location/PIC, sort (newest, oldest, name, most items), lifecycle chips with counts incl. "Need attention", one card per event (date block, name + status, dates + "in N days / N days ago" + location + PIC, item count, scan out / back bars), CSV export, loading skeleton, empty and error states. Uses the same GET `/v2/event-filter` fields (`lifecycle_status`, `total_items`, `scan_out_total`, `scan_in_total`, `PIC`, `address`).
- Event Calendar → Item clashes: card without the coloured left border; soft "Short N / Shared" pill; one thin meter; "Needed · In stock" on one line; events listed one per line with qty right-aligned. Event links in the side panel no longer default blue/underlined.
- API: none changed. Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 89/89, browser 1440 + 390 px (no sideways scroll, no errors). Not tested on a real phone.

## 2026-12-15 — One item panel (master, warehouse, event) with history; sticky panels fixed app-wide
- Who: Claude, on PM request (screenshots of Event Inventory / Inventory detail: raw database fields, no history; checklist event list not sticky).
- New `src/components/item/ItemDetailPanel.tsx` + `itemPanelData.ts` + `src/itemPanel.css`: same panel for Inventory (master item), Warehouse Inventory (stock row) and Event Inventory (booked line). Order: photo/initials + name + code + chips (event, status, warehouse, category, low/out of stock) → key numbers → scan progress bars (event line: out / back, units still at the event) → human details → "Latest activity" (3 newest history entries) → tabs Overview / History (full item history line, reused from Warehouse Inventory) → IDs folded under "Technical details". Event line with 0 booked shows a hint. Master item history combines all its warehouse rows.
- Warehouse Inventory: row click, the detail icon and the history icon all open the new panel (history icon opens the History tab); the old detail modal is removed.
- Sticky bug: `.main` had `overflow-y: auto` but the window is what scrolls, so every `position: sticky` inside pages silently did nothing (Event Checklist event list, layout editor side panels, …). Now `overflow: visible; overflow-x: clip`. Checked 12 pages at 390 and 1280 px: no sideways scroll.
- API: none changed (same GETs; history uses the existing event index, counts and stock changes).
- Checks: tsc 0, build OK, lint 12/1 (unchanged), browser checks with screenshots. Not tested on a real phone. History still loads by scanning events (slow the first time: "Checking events… x of y") — a per-item history endpoint would make it instant (see backend notes F-ITEM-HISTORY).

## 2026-12-15 — Warehouse Hub: new warehouse picker
- Who: Claude, on PM request (screenshot: native dropdown not wanted).
- Before: the browser's own dropdown; "Gudang C9" appeared 3× with no way to tell them apart; labels (Rent, Buy, Venue, Outsource…) mixed in the same long list.
- After: own picker (`src/components/warehouse/WarehousePicker.tsx`): button shows the chosen warehouse with city; panel with search (name, city or ID), "All physical warehouses" on top, each warehouse with city + item-type count ("empty" in red), ID shown only when names repeat, labels folded behind "Show N labels"; keyboard (↑ ↓ Enter Esc), closes on outside click, fits phone width. Panel is drawn on top of the page so the header card no longer cuts it.
- API: none. Local data: same key as before.
- Checks: tsc 0, build OK, browser at 1440 and 390 px (no sideways scroll, no errors). Not tested on a real phone.

## 2026-12-05 — API contracts hand-off for FE and BE devs
- Who: Claude. Why: PM asked for API contracts for all new features, clearly marked, so the FE and BE devs understand the hand-off.
- `docs/api-contracts-handoff-2026-12-05.md` + PDF `docs/qa/EMI-Kontrak-API-Handoff-2026-12-05.pdf`: conventions (headers, envelope, paging, error codes), feature index (route, FE files, local key, status 🟢/🟡/🔴/🆕, priority), P0 fixes to existing endpoints with error codes, new contracts with JSON examples (availability, warehouse schedule, item timeline, agenda, layouts, file upload, parties, finance, checklist/history/3 Star pointers, RFID, bulk import/export, delete with password), FE swap tasks per feature, browser-data migration plan, hand-off checklist.
- Code: none. API: none changed (proposal only).

## 2026-12-04 — Competitor feature analysis (deep research)
- Who: Claude. Why: owner asked for a feature-by-feature analysis against competitors.
- `docs/competitor-feature-analysis-2026-12-04.md` + PDF `docs/qa/EMI-Analisa-Fitur-Kompetitor-2026-12-04.pdf`: matrix of 30+ capabilities vs Goodshuffle Pro, Booqable, Rentman, Current RMS, TapGoods, Cvent Diagramming / AllSeated and Indonesian tools (MyRental, INVLY, Sewara, Mitra Inventory); strengths to keep, gaps, what not to copy, prioritised roadmap (Trust → Sell → Care → Team) with effort and backend need. Sources listed.
- Code: none. API: none.

## 2026-12-04 — Layout UX, vendor sort + actions, product review
- Who: Claude. Why: owner asked to tidy the layout mapping UX, add sort to vendor tables, actions per vendor, and a head-of-product review with competitor research.
- Event layout editor: full-screen while editing (z-index above the app header, below drawers/modals; "Exit full screen" toggle), toolbar on one line, venue shape/size/floor plan moved to the inspector when nothing is selected, Export/Import under "More", phone hint, space tabs fixed (were squashed). `EventLayoutPanel.tsx`, `warehouseLayout.css`, `layoutUx.*`.
- Vendors: sortable headers (SortTh + useClientSort) on Production, Rent, Outsource vendors and Outsource orders; new `src/components/vendor/VendorRowActions.tsx` (edit + ⋯ menu: open, call, WhatsApp, copy phone, see orders, delete with reason) on all three; `vendorActions.*`.
- Product review + competitor scan: `docs/product-review-2026-12-04.md`.
- API: none changed. Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 89/89; browser-verified sorting (asc/desc) and the action menu on 3 vendor pages, full-screen editor at 1440 px.

## 2026-12-04 — RFID admin (preview)
- Who: Claude. Why: owner wants RFID support in the admin menu.
- New admin-only menu Setup → **RFID** (`/rfid`, `src/pages/RfidPage.tsx`, `src/lib/rfid.ts`, `src/rfid.css`, strings `rfid.*` en + id). Tabs: Overview (status, how it works, set-up checklist), Tags (stock rows with tag coverage, generate EPC codes per missing unit / per box, register pre-printed tags, export tag list CSV for the printer/encoder), Readers & gates (door gate / handheld / desk per warehouse, direction, IP/serial, antennas), Test a read (paste/upload a reader export → repeats and weak reads dropped → items matched, unknown and invalid tags listed; dry run), Settings (on/off, UHF vs NFC, one tag per unit vs per box, EPC prefix, dedupe seconds, minimum RSSI, "gate read counts as scan").
- Browser-only preview (`emi.rfid.v1`); reads stock rows with the existing GET `/v1/barang-gudang/detail` and warehouses with GET `/v1/gudang`. **Butuh API (F-22)** for real readers, tag storage, and applying reads to events.
- Tests `tests/rfid.test.cjs` (7): EPC validation per tag type, EPC generation, export parsing, dedupe, resolve, coverage, tag conflicts. Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 89/89; browser: menu link, settings, add reader, generate 12 codes, test read (10 reads → 2 repeats, 6 matched, 1 unknown, 1 invalid), 390 px no overflow.

## 2026-12-03 — Owner UX round: menu, overlays, checklist bug, layout focus/history, Event Parties
- Who: Claude. Why: owner's 9-point list (screenshots on event-checklist, event detail, event layout).
- 1 Menu regrouped by job: Home · Events (Event, Calendar, Agenda, Checklist, Settings) · Warehouse (Hub, Warehouse Inventory, Event Inventory, Warehouse Layout, Sync) · Catalogue (Items, Category, Unit, QR Code) · Vendors (Production, Rent, Outsource — now its own section) · Finance · Report · AI Tools · Setup (Warehouses, Area, Sub Area) · System (Users, Log, Product Knowledge). `src/components/Sidebar.tsx`, `navigation.sections.*`.
- 2 Page behind drawers/modals no longer scrolls (`src/lib/scrollLock.ts`, used by Drawer + Modal; locks `main.main`, which is the real scroller).
- 3 Checklist drawer footer: Delete left, Close at the right edge (removed the 84 px padding); floating chat button hides while a drawer/modal is open.
- 4 Bug: after Done → proof dialog → Cancel, the task drawer was rendered twice and an invisible overlay blocked every click (same React key `item.id` on drawer and dialog). Keys prefixed. Reproduced and verified fixed.
- 5 Event ⋯ menu: Group Items and Bulk Assign Ownership disabled (with reason) when the event has no items.
- 6 Layout editors: left element list and right properties panel are sticky with their own scroll.
- 7 New elements no longer land exactly on the centre on top of each other (looked like "one click duplicates"): first free spot around the centre. Focus mode while editing hides the app menu (toggle "Show menu"); the warehouse layout editor always opens in focus mode.
- 8 Edit history panel in the event layout editor ("History (n)"): readable steps (added/removed/moved/changed/space…), "Go back here" to any step, later steps stay on Redo. `src/lib/layoutHistory.ts`.
- 9 Event Detail → new tab **Parties**: people involved with role (client, couple, planner/WO, venue, vendor, crew, MC, photo/video, music, security, other), role detail, company, phone (call / WhatsApp), e-mail, main contact, note; search, role filter, "no one yet for client/planner/venue" hints, undo on remove. Browser-only preview `emi.eventParties.v1` — **Butuh API** (backend-notes F-21).
- Tests: `tests/partiesHistory.test.cjs` (4). Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 82/82. Browser-verified 1, 2, 3, 4, 6, 7, 8, 9 (and Parties at 390 px); 5 verified by code only (no staging event with 0 items that is not blocked by the "select a new stage" dialog).

## 2026-12-03 — PM rules for stock cut / scan / delete, deeper test, report
- Who: Claude. PM decisions: stock is cut at the stage with `cutting_stock=true`; what one scan means follows the event's QR Type (GROUP = whole line, INDIVIDUAL = per unit); an event with bookings may not be deleted until finished (or with a password).
- Deeper E2E on staging (QA-R2/R3 data, all deleted): backend breaks all three rules → R-1, R-2, R-3 in backend-notes; report + reproduction: `docs/qa/EMI-Laporan-Uji-Lanjutan-2026-12-03.pdf`, `docs/qa/reproduce-rules-2026-12-03.md`.
- Web: (W-13) Event Detail honours QR Type — INDIVIDUAL lines count as scanned only when every unit is scanned (new `scanOutValue` on DisplayItem); (W-14) Events delete dialog blocks events that still have booked items and are not finished, with "Open the event" (`eventDelete.blocked*`, `.del-blocked`). Password override waits for the API.
- API: none changed. Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 78/78; both web changes verified in the browser with QA data.

## 2026-12-02 — Responsive audit of all screens
- Who: Claude. Why: owner asked to make sure every screen is responsive.
- Checked 49 routes × 5 widths (320, 390, 768, 1024, 1280 px): no horizontal page scroll anywhere. Checked 9 dialogs/drawers at 320 and 390 px (New Event, Add Items, Import, Export menu, row detail, item history, New Item, Add Warehouse Item, Finance): all fit inside the screen.
- Fix: on phones, stacked form rows (New Event: Finish date → Event date) had no space between them → `src/sourceResponsive.css`.
- Not covered: real phones (emulated widths only); Event Agenda "add" dialog could not be opened by the script (button name), checked visually earlier.

## 2026-12-02 — Review of the new features + backend requirements document
- Who: Claude. Why: owner asked to review all new features once more and to write the backend requirements.
- Review: 12 screens (Warehouse Hub, Warehouse Layout list + editor, Warehouse Inventory + item history, Event Agenda, Event Detail tabs, Event report, Finance, Category import, Inventory, landing, PRD) in light, dark and phone size: no errors, no 404, no sideways scroll; item history opens with entries.
- Fix: photos of deleted layout blocks stayed in the browser forever (gap from 0026) → `sweepOrphanImages()` in `src/lib/layoutImages.ts` removes photos no saved layout uses and older than 24 h, run when Warehouse Layout opens. Test added (tests 78/78).
- New doc: `docs/backend-requirements-2026-12-02.md` (+ PDF `docs/qa/EMI-Kebutuhan-Backend-2026-12-02.pdf`): priorities (P0 stock integrity → P1 new features → P2), per-feature tables/endpoints/fields, browser data to migrate, PM decisions, hand-over checklist.
- API: none changed. Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 78/78.

## 2026-12-01 — Realistic layouts + attachments (photos, items, pins)
- What: real-world standards for both layout editors and photo / item attachments on blocks and pins. Research, roast and open questions: `docs/layout-research-2026-12-01.md`.
- Files: `src/lib/layoutStandards.ts`, `src/lib/layoutAttachments.ts`, `src/lib/layoutImages.ts` (new); `src/lib/warehouseLayout.ts`, `src/lib/eventLayout.ts`, `src/components/warehouse/AttachPanel.tsx` (new), `LayoutCanvas.tsx`, `WarehouseMap.tsx`, `src/pages/WarehouseLayoutPage.tsx`, `src/components/event/EventLayoutPanel.tsx`, `src/warehouseLayout.css`, locales (`layoutAttach.*`, `whLayout.std.*`, `evLayout.std.*`).
- State: preview only. Photo bytes are in IndexedDB `emi-layout-images` (store `images`), never in localStorage; layout JSON keeps `attach.images[].id`. Deleting a photo in the panel deletes its blob; deleting a whole block does not yet clean its blobs (small leak, noted). Exported layout JSON carries photo ids but not the photos.
- Item keys: `bg:<barang_gudang id>` (warehouse) and `ev:<event line id>` (event). Event "unplaced" = booked line not linked by area/zone and not fully attached.
- Open: owner decisions in the research doc §4; Butuh API F-20.
- Checks: tsc 0, build OK, lint 12 errors / 1 warning (baseline), tests 77/77; Playwright screenshots desktop + 390 px, no horizontal scroll, no page errors.

## 2026-12-01 — Bug report v3: how to reproduce each backend bug
- Who: Claude. Why: owner asked that the PDF explains in detail how to reproduce the complex-workflow backend bugs.
- `docs/qa/EMI-Laporan-Bug-2026-11-29.pdf` v3 (11 pages): new section 6 with shared setup and, per bug E-1 … E-9: starting state, UI steps, exact API calls (curl with placeholder ids/headers, no secrets), expected vs actual values, direction of fix.
- Same content as text for copy-paste: `docs/qa/reproduce-backend-bugs-2026-11-29.md`. Also linked from `docs/backend-notes.md`.
- Code: none. API: none.

## 2026-11-29 — End-to-end test with real QA data on staging
- Who: Claude, approved by the owner ("tidak ada masalah kalau harus simpan data baru di staging"). Full cycle through the web screens: new item → warehouse stock → new event → booking → stages → scan in/out → close → check → For Return; plus API edge cases. All QA data deleted afterwards (5 events, 1 item, 1 stock row, lines).
- Backend bugs found (backend-notes E-1 … E-9): qty edit skips stock check + reservation (stock 6 → 55), Return puts back booked qty not scanned-back qty, line delete after return doubles stock (9 → 18), event delete keeps stock reserved, over-scan / qty ≤ 0 / end < start accepted.
- Web fixes: Modify item checks free warehouse stock before saving a higher qty (`qaFix.editCapped`); For Return dialog warns when fewer units were scanned back than booked (`qaFix.shortTitle/shortItem/shortHint`, `.lifecycle-short-warning`). Both verified in the browser with QA data.
- Report: `docs/qa/EMI-Laporan-Bug-2026-11-29.pdf` v2 (sections 6–7).
- API: none changed. Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 62/62.
- Open PM questions: 1 scan = 1 unit or 1 line? stock cut at booking or at "on preparing items"? must every event pass the "Postphone…" stage?

## 2026-11-29 — Logic audit + bug report PDF
- Who: Claude. Why: owner asked for deeper testing, "is the logic right", bugs written in a PDF → `docs/qa/EMI-Laporan-Bug-2026-11-29.pdf`.
- New tests `tests/logicAudit.test.cjs` (12): item state per event, finance (invoice state, DP + tax, margin), stage rules, timeline milestones, booking window, clash finder.
- Fixes: L-1 "today" now the local date (was UTC → wrong day in Indonesia before 07:00) in Hub, item history, timeline, agenda, finance, export file names; L-2 partly-returned after the end = late; L-3 Hub "overdue" only when something is still out; L-4 stock-count history reads all opname pages; L-5 timeline "late" rule same as Hub/history (day after end); L-6 overpayment shown as "overpaid" (`qaFix.overpaid`), receivable never negative.
- Not changed: L-7 clash finder ignores stock (function unused; fix when the clash feature is built).
- API: none. Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 62/62; browser smoke 22 pages OK.
- Open PM questions: over-booking not allowed? contract value incl. or excl. PPN (code assumes excl.)? late from the day after the event?

## 2026-11-29 — QA: event booking + inventory
- Who: Claude. Why: owner asked to check booking and inventory → `docs/qa-report-2026-11-29-booking-inventory.md`.
- Fixes: Add Items cart can no longer exceed warehouse stock (Add pressed repeatedly, or qty typed in the cart) — message `qaFix.cartCapped` (en + id); Item history + Warehouse Hub read every page of events (`src/lib/fetchAllPages.ts`).
- Backend data findings B-20 … B-25 added to `backend-notes.md` (paging loses 28 stock rows, 500 cap on event lines, impossible scans, over-booking).
- API: none changed. Assumption to confirm: booking more than stock is NOT allowed (the + button already stopped at stock; Borrow/Production cover the rest).
- Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 50/50. Not tested on a phone.

## 2026-11-28 — QA round + fixes (data kit)
- Who: Claude. Why: owner asked for retesting, complex cases and a report → `docs/qa-report-2026-11-28.md`.
- Fixes: Warehouse Inventory rows open a detail drawer; Inventory rows show a pointer; import result shows rows "not tried" after Stop (`dataKit.import.notTried`, en + id); new unit tests `tests/dataKit.test.cjs` (10).
- API: none. Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 50/50.

## 2026-11-27 — Landing polish + feature review
- Who: Claude. Why: owner asked for tidier motion, casual copy and empty image slots to fill later; and a review of what to build next.
- Landing (`/welcome`): headline rises in line by line, scroll progress bar, nav hides on scroll down / returns on scroll up, smoother easing, hover lift on tiles and buttons, scroll cue. Copy rewritten casual (en + id). New placeholder slots: 3 photos (after intro), 6 client logos, 1 testimonial with avatar — dashed boxes labelled "Image coming soon". Reduced-motion respected.
- Feature review: `docs/feature-review-2026-11-27.md` (12 ideas, top 3 recommended).
- API: none. Checked: build OK, no horizontal scroll at 390 px, no console errors.

## 2026-11-27 — Data kit: export, import, sort, search, row detail on every list module
- Who: Claude (branch `daniel-staging-web`). Why: owner asked that every module has export, import, sort, filter, search and a detail view on row click.
- New shared pieces: `src/lib/dataKit.ts`, `src/lib/useClientSort.ts`, `src/components/data/DataToolbar.tsx`, `AutoDetail.tsx`, `RecordDrawer.tsx`, `src/dataKit.css`; strings `dataKit.*` (en + id).
- Export (Excel / CSV of the rows on screen, after search/filter/sort) on ~25 list pages. Server-paged lists export only the loaded page and say so ("partial").
- Import (CSV with template, paste, preview, per-row checks, stop, failed-rows file) on Category, Unit, Area, Sub Area, Warehouse — uses each module's existing create endpoint, row by row. No new API.
- Row click opens a detail drawer (with link to the full detail page when one exists) on Category, Unit, Area, Sub Area, Warehouse, Users, Item Loan, Event Status, Log, Stock Opname, Inventory/Overview/Event-inventory/Sync reports, Inventory. Modules that already had detail pages keep them.
- "Sort by" picker on lists without sortable headers (Item Loan, Stock Opname, reports, Vendor, Loan, Log, Event Report, Finance).
- Not done (needs API, see backend-notes F-18/F-19): import of items, vendors, users; export of all pages of server-paged lists.
- Checked: tsc 0, build OK, lint 12/1 (same as before), tests 40/40; browser check on staging with writes blocked (Category import posted 1 valid row of 5, 4 rejected with reasons; export CSV 70 rows; detail drawer opens). Not tested on a phone.

## 2026-11-27 — PRD refresh + in-app PRD page + hand-off "Start here"

- New `docs/prd/PRD-2026-11-27.md`:
  - replaces 23 Nov, which is marked superseded and has its duplicate heading fixed;
  - new modules: §4.6 timeline, §4.7 event layout, §6 warehouse (Hub, Layout, Item History, tables), §7 finance,
    §10 landing;
  - §11 data quality, §12 preview stores, §13 open decisions.
- In-app `/prd` (`src/pages/PRDPage.tsx`) gets 8 new sections from `prdNew.*` (en + id), pointing to the full PRD and
  to backend-notes.
- `docs/ai-handoff.md` starts with "Start here": map of docs, modules, rules that bite, checks, delivery.

## 2026-11-27 — Public landing page (/welcome)

- Owner: a landing page in the spirit of units.gr, content written by us. The reference could not be rendered from the
  sandbox (assets blocked); a text read gave its structure: big two-line headlines with eyebrows, generous white space,
  looping feature strips, numbered alternating panels, icon grid, three values, warm premium tone. Built an original page
  with that rhythm, not a copy.
- `src/pages/LandingPage.tsx` + `src/landing.css`, route **`/welcome`** (public, outside the auth layout). Sections:
  sticky nav (EN/ID switch, Log in, Get started → `/register`), hero with a code-drawn floor map + floating cards, marquee,
  intro, steps 01–04 (Plan / Book / Pick / Bring back) with code illustrations, second marquee, 8 feature tiles, 3 role
  cards, 3 values, dark final CTA, footer. Scroll reveal (IntersectionObserver), marquee, route animation; all off under
  reduced motion. Own warm palette with EMI indigo accent, light + dark. Fonts from Google Fonts (Inter, Instrument Serif).
- No invented customer numbers; the numbers inside illustrations (1,248 units, 96% back) are drawn UI examples.
- Copy in `landing.*` (en + id). Checked 1440 EN and 390 ID: no sideways scroll, no console errors.
- Open: real contact / demo booking link and logo; whether `/` should show this page to logged-out visitors.

## 2026-11-27 — Event timeline (agenda), Event Agenda menu, timeline in the event report

- Owner: a menu to set up an event timeline (state, date, details; several items per date; list or calendar), and show
  the timeline in the event report from both the event side and the warehouse side.
- Roast: the report already exists (`/event-report` list → `/event-summary?id=` per event). An agenda per event belongs in
  Event Detail (where the event is managed); a cross-event view is useful for planners ("what is on this week") → a
  separate menu. Warehouse dates must come from real data, not typed again. A preparation template saves typing, but
  must skip steps already in the past.
- Store `src/lib/eventTimeline.ts` (localStorage `emi.eventTimeline.v1`): `AgendaItem { eventId, eventName, date, time,
  endTime, type client|vendor|internal|site|deadline|payment|other, title, detail, pic, location, status planned|done|
  cancelled }`; `PREP_TEMPLATE` (H-90 … H+1, 11 steps, only future ones are added); `warehouseMilestones(event, lines)`:
  load-in (`date_event`), start/end, first scan out, all out, first back, all back, return due (end + 1 day, "late" when
  passed with items still out) from `/v3/fix-list-item-event` scan dates.
- UI `src/components/event/EventTimelinePanel.tsx` (+ `AgendaForm`, `AgendaCalendar`), `src/eventTimeline.css`:
  Event Detail tab **Timeline** (`?view=timeline`): list grouped by date with H-n / D-day, "Next" banner, type filters,
  warehouse milestones toggle, done check, click to edit, "+" per date; Calendar view (Monday first, event days shaded,
  click a day to add). Report: `/event-summary` new tab **Timeline** (two lanes Event | Warehouse, printable).
  Menu **Event Agenda** (`/event-agenda`, `src/pages/EventAgendaPage.tsx`, sidebar under Events): KPIs (this week,
  overdue, upcoming, events), calendar of all events' agenda, overdue + this-week lists; items link to the event.
- Verified on staging (writes blocked), event 65 "261205 | BIMA + CLARA" (5 Dec): template → 4 future steps (7 skipped),
  two agendas + the template's step on 28 Nov (3 on one date), calendar, report lanes, agenda page KPIs; 390 px no
  sideways scroll; no console errors.
- Needs API: backend-notes F-17.

## 2026-11-27 — Item history line (Warehouse Inventory)

- Owner: in Warehouse Inventory, see an item's history: which events used it and when, as a history line.
- Roast before building: the existing `GET /v1/barang-gudang-history/{id}` returns `data: null` for every row tried (even a
  row used by 64 events), so it cannot be the source. Event lines (`/v3/fix-list-item-event`) carry `barang_gudang_id`,
  qty, scan out/in counts + dates, returned/transferred flags → usable, but there is no "events per item" endpoint, so all
  events must be read (56 with items on staging; 44 s one by one).
- Built: `src/lib/itemHistory.ts` (`buildEventIndex`: every lifecycle of `/v2/event-filter`, then lines of each event, 6
  at a time, merged per event when an item sits in several areas; react-query key `itemHistoryIndex`, staleTime 10 min →
  first open ≈ 12 s on staging with a progress bar, later opens instant), `fetchCounts` (stock-opname lines matched by name
  + warehouse id, they have no stock-row id), `fetchChanges` (the history endpoint, shown if it ever returns rows).
  `usageState`: planned / out / back (everything that left came back) / part back / late / moved to other event / not
  scanned (planned, date passed, never scanned out).
- UI: `src/components/warehouse/ItemHistoryDrawer.tsx` + `src/itemHistory.css`; Warehouse Inventory row → clock button
  "History" → drawer: summary (events, pcs booked, last used, next booking), "now at event X / late" banner, filter
  (All / Events / Stock counts / Stock changes), "Upcoming" then months, newest first; event names link to Event Detail.
- Needs API (backend-notes F-16): `GET /v1/barang-gudang/{id}/timeline` (events + scans + moves + counts + edits). Moving
  orders are not in the line (the list has no item lines).
- Verified on staging (writes blocked): Tealight Holder Lama Tinggi 10cm (Bali 70) → 6 events, stock count Nov 2026 20 → 19,
  states correct after fixes (merge duplicate event lines, "0 not back" banner, "late" vs "not scanned").

## 2026-11-27 — Warehouse Layout as its own menu

- Owner: "layouting is better separate, not tied to Warehouse Hub; review it again".
- New sidebar item **Warehouse Layout** (`/warehouse-layout`, under the Warehouse Hub section, same plan feature
  `warehouse_management_price`) → `src/pages/WarehouseLayoutsPage.tsx`: list of physical warehouses grouped "With a plan"
  (thumbnail `LayoutThumb.tsx`, racks · slots, updated date) / "Not set up yet" (compact), progress "N of M have a plan",
  and the selected warehouse's live map (`WarehouseMap` with `embedded`, title/edit handled by the page; "Open in
  Warehouse Hub" button sets the Hub's warehouse). Selection in `?wh=`; plans first, then biggest warehouse.
- Editor moved to `/warehouse-layout/edit?wh=`; old `/warehouse-hub/layout?wh=` redirects (`LegacyLayoutRedirect`), back
  link goes to the list. `useAllLayouts()` added to `src/lib/warehouseLayout.ts`.
- Warehouse Hub: floor map removed; header action "Floor map" links to `/warehouse-layout?wh=<selected>`.
- Verified on staging (writes blocked): redirect works, 10 cards (2 with thumbnails), Hub without map, 1440/390 no sideways
  scroll, no console errors. build OK, tsc 0, lint 12/1 (pre-existing), tests 40/40.

## 2026-11-27 — Warehouse Hub design review (tidy layout)

- Owner (as head of design): review Warehouse Hub again, tidy the layout.
- Problems found: two headers (page title + "Live warehouse monitor"); five equal-weight buttons, some underlined;
  map card at the top with 13 warehouse chips (labels, duplicates); "Coming up" repeated "Out & back"; "Stock to fix"
  40 rows tall (an old `flex: 1 1 160px` on the name made each row ~160 px high); 16 warehouse cards with 3 buttons
  each. Page 4,508 px desktop / 8,019 px mobile.
- New order: one header (`HubMonitor` parts `hero` + `tiles`: title, subtitle, Live/updated/refresh, warehouse picker,
  primary Move stock + Receive / Stock count / Layout setup, "Classic warehouse menu →" as a text link) → KPI tiles →
  work grid 2 columns (Out & back with range toggle in the header | Stock to fix, 8 rows + "Show all N", one-line rows,
  text actions) → insights (`HubMonitor` part `panels`: health, 14-day chart, stock per warehouse full width; "Coming
  up" removed) → floor map only when one warehouse is selected → compact warehouse list in 2 columns (duplicate badge,
  "Move from here" disabled when empty, labels folded into one line) → "Data to tidy" callout.
- Result: desktop 2,090 px (−54%), mobile 4,573 px (−43%). build OK, tsc 0, lint 12/1 (pre-existing), tests 40/40.
  Checked at 1440 and 390 on staging (writes blocked). Not checked on a real phone.

## 2026-11-27 — Layout polish, empty warehouse handling, backend notes

- Owner: (1) perfect the event stage setup and warehouse mapping, (2) handle the empty-warehouse case, (3) write
  backend notes for everything else discussed → **`docs/backend-notes.md`** (bugs B-01…B-16 with checks,
  assumptions R-01…R-05, features F-01…F-15, open decisions, parked security items, Done table).
- Re-checked staging (read-only) after the dev said "all fixed": only event 85's date is fixed; negative stock, stock
  totals, duplicate C9, 400 on empty warehouses, orphan moving orders, outsource flag, ownership column are still
  there (details in backend-notes "Still").
- Empty warehouse: `useGetWarehouseItems` treats 400 as `[]` and its query key now includes the id (it was shared
  across warehouses → could show another warehouse's items); Warehouse Detail empty state with actions; Hub card
  "X has no items yet" (Move stock here / Receive / All warehouses); Move Stock modal says the source is empty.
- Canvas polish (shared by both layouts): Ctrl/⌘ + wheel or trackpad pinch zooms around the cursor, wheel pans when
  zoomed, minimap (click to jump) when zoomed, native tooltip per block (size, rotation, seats, items, %), chairs drawn
  around tables (`showSeats`, event only). `alignShapes` moved to `src/lib/warehouseLayout.ts`.
- Event editor: multi-select panel (align, distribute, same size, rotate each ±15°, move to another space), Ctrl+C /
  Ctrl+V (also into another space), Ctrl+A. View: role legend. Warehouse map: search lists matches with slot code
  (e.g. `A01-03-2`), click to select the rack.
- Verified on staging (writes blocked): Gudang C9 (25) → Hub empty card, Move modal opens with "to" preset; Warehouse
  Detail 25 shows the empty state; event 91 pinch-zoom keeps the cursor point, minimap shows, 320 seats drawn.
  build OK, tsc 0, lint 12/1 (pre-existing), tests 40/40.

## 2026-11-27 — Event layout v2: several spaces, round / free-form shapes, rotation

- Owner: "think more realistically — an event never has just one area; arrangements are not always square, can
  be round".
- Event plan = several **spaces** (`EventPlan { spaces: [{ id, name, layout }] }`, localStorage `emi.eventLayout.v2`;
  v1 single layouts migrate to one space "Main venue"). Start screen suggests spaces from the event areas (ceremony
  area → Akad room, foyer/photo → Foyer, always Ballroom); each area becomes a zone in the space that fits its role,
  in a free spot inside the venue. Space tabs (rename, duplicate, delete, add), "move to another space", area search
  across spaces, per-space progress.
- Shapes (shared model `src/lib/warehouseLayout.ts`): `form` rect | ellipse | semi | arc | L | U | hex | oct | tri |
  poly (`points` relative 0..1), `rot` degrees; `shapePolygon`, `pointInPolygon`, `shapesOverlap`, `isOutside`;
  layout `outline` (venue walls polygon, presets rect/round/oval/oct/L/T or drawn); grid routing blocks cells outside
  the outline and rasterises shapes by polygon.
- Canvas: polygons/ellipses, rotate handle (15° steps, Alt = 1°, key R), draw tool (click corners, click first point
  / double-click / Enter to finish, Backspace, Esc), venue outline with darkened outside, small chairs unlabeled.
- Templates: Ballroom (semicircle stage, staggered round tables, dance floor), Round ballroom (round outline, rings
  of tables), Garden (oval, curved altar, chairs in arcs, ring of tables around a hexagon gazebo), Akad room (curved
  chair rows), Foyer (L-shaped), Empty. Table generator: grid, staggered, ring, half ring facing the stage, curved
  theatre rows; table shape round/rect/hex/oct; seats; chairs (1 seat) counted apart.
- Verified on staging (writes blocked), event 91: 4 spaces created, 0 problems in each; free shape drawn + rotated
  30°; round ballroom view; mobile 390 px no sideways scroll; warehouse template still 0 problems and routes OK.
  Not checked on a real phone or with a real venue photo.

## 2026-11-27 — Event layout map (tab "Layout" in Event Detail, preview)

- Owner: "use the same concept for an event layout map, reachable from every event detail".
- New tab **Layout** in Event Detail (`?view=layout`, all users) → `src/components/event/EventLayoutPanel.tsx`.
  Store `src/lib/eventLayout.ts` (localStorage `emi.eventLayout.v1`, per event id). Same `Layout`/`Shape` model and
  `LayoutCanvas` as the warehouse; new kinds `stage | table | decor`, `round`, `seats`, event zone roles
  (ceremony, reception, foyer, photo, buffet, vip, backstage, loading); canvas gains mode `progress` + `badges`.
- Items: real event lines (`GET /v3/fix-list-item-event`). An item belongs to a zone by manual assignment
  (`assign[eventItemId]`) or by its **event area / sub-area name = zone name or code** (zones first; never doors,
  walls, walkways). Templates (Ballroom, Garden, Empty) add one zone per event area with the same name, so all lines
  link at once; role guessed from the area name.
- View modes: Areas & items (count bubbles, area list with %), Setup progress (scan_out / qty, fill + colour),
  Return progress (scan_in / qty), Load-in route (from the loading door through areas not fully set up; walking grid
  with stage/tables/decor/walls/pillars blocked), item search, Print (print CSS shows only the plan).
- Editor: same tools as the warehouse editor (select/pan, box select, undo/redo, zoom, venue photo, export/import,
  floor size, checks: overlap, outside, no entrance, event area missing), event-area quick add, elements, zones,
  table generator (rows × cols, seats, round/long), link a zone to an event area, place items manually,
  copy a layout from another event (same venue), keyboard shortcuts.
- `pickRoute` got options `blocking`, `startAt`, `endAt`; `buildGrid(layout, blockingKinds)`.
- Verified on staging (writes blocked), event 91 (6 lines, 4 areas): Ballroom template → 6 of 6 lines placed,
  0 problems; views and route render; 1600 px and 390 px without sideways scroll, no console errors. Scan progress
  shows 0% because this event has no scans; progress colouring with real scans not seen yet.

## 2026-11-27 — Layout editor v2 ("much more advanced and detailed")

- Still PREVIEW (browser storage `emi.whLayout.v1`; same key, model extended, old layouts still load).
- Model (`src/lib/warehouseLayout.ts`): new kinds aisle / wall / column; racks have `bays` × `levels` = slots with codes
  `<rack>-<bay 2 digits>-<level>`; `locked`, `note`; layout `bg` (floor plan photo, data URL ≤ 1.5 MB).
  Placement: manual `assign[bgId] = shapeId | shapeId@bay.level`, else item `rack` = rack code (uses item `level`
  as shelf level) or `rack` = full slot code.
- Routing: grid Dijkstra (4-way, walls/racks/bulk/columns blocked, aisles cheaper), nearest stop by walking
  distance, entrance → stops → staging/shipping. Fixed a precision bug (Float32 → Float64) that made every cell
  unreachable. `validate()`: overlap, outside floor, duplicate code, rack blocks an aisle, aisle < 2 m, no entrance,
  unreachable from entrance. Template validates clean.
- Editor (`WarehouseLayoutPage.tsx`): toolbar (Select/Pan, undo/redo, zoom, floor photo + transparency, export /
  import JSON), rack row generator (prefix, count, size, gap, bays, levels, back-to-back; starts at a free spot),
  layers panel with search + lock, checks panel (click → selects the blocks), multi-select (Shift+click or box drag;
  dragging on an unselected aisle/zone starts a box), align/distribute/same size, snap guides, size label, rulers,
  status bar (cursor m, floor, storage %, racks/slots, items placed, problems), overview KPIs, rack front view
  (`RackElevation.tsx`) to put items in a slot, keyboard shortcuts (listed in the panel).
- Hub map: uses the same canvas; detail panel shows the rack front view; routes follow aisles.
- `fetchWarehouseStock`: API returns **400** for a warehouse with no items → treated as empty (was a console error).
- Verified on staging (writes blocked) at 1500–1600 px: template 0 problems; generator 10 racks, 0 problems; box select
  10 racks; slot assignment; save → Hub map front view. Route drawn with a **test-only fake outgoing event**
  intercepted in Playwright (staging has none): 2 stops, ± 94 m, follows aisles. Not checked on a phone or a real
  floor plan photo.

## 2026-11-27 — Warehouse layout editor + floor map (preview)

- Owner showed WMS references (2D floor plan with pick route, 3D heatmap) and asked for a layout setup feature.
- Data check first: `barang_gudang` already has `lantai, lorong, asile, rack, level, internal_location`, but on staging
  floor/aisle/internal are 0% filled and rack/level ~30%, mostly "TBC" or junk. So the map needs (a) a stored layout
  and (b) clean item locations.
- Built (PREVIEW, browser storage `emi.whLayout.v1`, per warehouse):
  - `src/lib/warehouseLayout.ts`: shapes (rack, bulk, zone with role, entrance), template, `shapeForItem` (manual
    assignment first, else item `rack` text = shape code, placeholders like TBC ignored), `statsByShape`, `pickRoute`
    (nearest-neighbour from entrance to staging/shipping, right-angle lines; approximate, aisles not modelled).
  - `LayoutCanvas.tsx` (SVG, 1 unit = 1 m, zoom/pan, drag/resize, arrow keys, heatmap/issues/route/search classes).
  - `WarehouseLayoutPage.tsx` at `/warehouse-hub/layout?wh=` (admin only): template or blank start, add blocks,
    properties (name, code, type, zone use, levels, capacity, x/y/w/h, rotate, duplicate, delete), assign items to a
    block, undo, unsaved-changes warning.
  - `WarehouseMap.tsx` on top of Warehouse Hub when one warehouse is selected: Stock heatmap (units/capacity, or
    relative to the fullest block when capacity is 0), Issues (low/out badges), Pick route for an event going out
    (stops numbered, animated path), item search highlight, block detail panel.
  - Floor plan is always dark (control-room look, as in the references); the rest follows the theme.
- Verified on staging (writes blocked), Bali 70: template → codes 1/2/5 → 3 of 2061 lines placed (data quality),
  issues badge on Rack A, search highlight, route bar shows "no event going out" (none in 14 days). 1440 and 390:
  no sideways scroll, no console errors. Route drawing not seen with real data (no outgoing events on staging).

## 2026-11-27 — Warehouse Hub live monitor (motion, dashboard) + label warehouses

- Owner: Warehouse Hub should look futuristic/modern with motion and a monitoring dashboard, same style.
- New `src/components/warehouse/HubMonitor.tsx` replaces the 4 action cards at the top of `/warehouse-hub`:
  hero with "Live" pulse + last updated + refresh (stock and schedule queries now `refetchInterval: 120_000`);
  6 tiles with count-up (units on hand, out of stock, low, units going out 14 d, returns overdue, open stock counts;
  clicks keep the old actions); stock-health ring (ok/low/out); 14-day out/back diverging bar chart (tap → schedule);
  "Coming up" timeline; "Stock per warehouse" bars (only for "all warehouses", tap = focus that warehouse).
- All numbers come from data the Hub already loaded (no new API). CSS `.whm-*` in `warehouseHub.css`, tokens +
  `color-mix` so dark mode works; all motion off under `prefers-reduced-motion`. Strings `whHub.monitor.*` en + id.
- Label warehouses (owner decision): `LABEL_NAME` in `warehouseHub.ts` treats Rent/Buy/IHP/Printing/Venue/Outsource as
  labels (not places): kept out of stock checks, schedule and totals; shown under "Labels (not a place)". Matched by
  NAME — Butuh API: a flag on `/v1/gudang` (api-backlog §13).
- Verified on staging (writes blocked) at 1440 light, 1440 dark, 390 mobile: no sideways scroll, no console errors.
  Not checked on a real phone.

## 2026-11-27 — Tables: sort state, rows per page, no double "New", tidy Inventory

- Owner feedback with screenshots (Sub Area, Inventory).
- `SortTh`: active column gets `.sorted` + `aria-sort`; icon shows only the active direction (`.is-asc` / `.is-desc`),
  other columns faded (`.is-none`). Keyboard Enter/Space sorts. All 81 uses benefit; pages must pass `sortCol` +
  `sortAsc` (they already do).
- Rows per page: `src/lib/pageSize.ts` (`usePageSize(default)`, localStorage `emi.pageSize.v1` per path, options
  10/20/50/100). 24 list pages renamed their `PAGE_SIZE` constant to `DEFAULT_PAGE_SIZE` and call the hook; Pagination
  shows "Show [n]" only on pages that opted in, and goes back to page 1 on change. Server lists send it as the existing
  `limit` param (query keys include params, so they refetch). Prev/Next now have text labels; on mobile the labels and
  first/last buttons hide.
- Double "New" button removed (kept the header button with the clear label): Sub Area, Area, Category, Unit,
  Warehouse, Users, Inventory; Borrowed Items keeps the toolbar button only when embedded in a vendor page.
- Inventory table: `.inv-table` (min width 1240 px, scrolls sideways inside the card, name column wider, numbers right
  aligned, Action column sticky on the right). "Updated at" format bug fixed: `HH:MM` showed the month as minutes →
  `HH:mm` (also in Warehouse Inventory).
- Verified on staging (writes blocked): Sub Area 1 New button, sort arrow flips desc/asc, Show 20 → 20 rows, Users
  Show 50 → 50 rows from the server, Inventory 1 New button, 390 px no sideways scroll. build OK, tsc 0, lint 12/1
  (pre-existing), tests 40/40.
- Owner decisions recorded: warehouses Rent/Buy/IHP/Printing/Venue are **labels only** (not places); the three
  "Gudang C9" are **probably duplicates** → backend cleanup (api-backlog §15). Warehouse Hub still lists the labels as
  warehouses; switching them to labels is the next UI task (no API needed).

## 2026-11-27 — Fix: new menus showed 404 after the staging merge

- Cause: when the routes were re-added during the merge they landed in the `/superadmin` route block instead of the
  tenant `/` block, so `/warehouse-hub`, `/finance`, `/ai-tools`, `/ai/three-star` hit the FE dev 404 page (seen by
  owner on emi-dan.vercel.app). Moved them back into the tenant block in `src/App.tsx`.
- Verified: all four pages open in the preview build with a staging login; build OK, tsc 0.

## 2026-11-27 — Merge from `staging` (FE dev commit e3e915c "fix feedback doc")

- Conflicts in 4 files: `App.tsx`, `Layout.tsx`, `PageErrorBoundary.tsx`, `service/axios.ts`. Both sides built the same
  three fixes (page error boundary, 404 page, 401 → login). **Owner decision: take the FE dev version.**
- Removed ours: `NotFoundPage.tsx`, our `PageErrorBoundary`, our 401 interceptor, our Login toast, `uxFix.*` strings,
  `.page-crash` CSS. Re-added our routes in App.tsx: ai-tools, ai/three-star, warehouse-hub, finance.
- Kept ours: Pagination NaN fix, Event Report date "—", lazy inventory photos, Warehouse Hub, Finance, docs.
- Note from staging: "admin" is now only `user_type === ADMIN` (`is_admin === 1` no longer counts). Finance tab/menu
  follow this automatically.
- Checks after merge: build OK, tsc 0, lint 12 errors / 1 warning (same as before), tests 40/40.
- The 2026-11-26 entry below mentions our own boundary/404/401 code; that code is replaced by FE dev's.

## 2026-11-26 — UX review outside the event pages (fixes)

- Owner: "roast the features outside Event, make sure UX is good, fix; if there is no API, mark it".
- Sweep of 31 routes, desktop 1440 + mobile 390 (live staging, writes blocked): no sideways scroll anywhere.
- Fixed: `PageErrorBoundary` around `<Outlet />` in Layout (reset on path change); tenant `*` route → `NotFoundPage`
  (was a silent jump to /event); axios 401 interceptor → `/login?expired=1` + toast (skips /login and /superadmin);
  Pagination coerces total/page (category list showed "NaN"); Event Report date falls back to `event_start` and shows "—"
  instead of "NaN-NaN-NaN"; Inventory images `loading="lazy"` (page took 13–16 s mostly downloading photos).
- Strings: `uxFix.*` (en + id). CSS: `.page-crash` in index.css.
- Not changed, data/backend: negative stock on Dashboard (-97), invalid `date_event` on events 85/73 → api-backlog §15.
- Needs API (status "Butuh API: waiting for backend"), all in api-backlog §15:
  - validate `date_event` / `event_start` / `event_end` as YYYY-MM-DD (422) and repair events 85 and 73;
  - stock must never go below 0: moving order, item-out and opname adjustments refuse with 422; report existing rows < 0.
- Behaviour change for backend to confirm: every 401 now logs the user out locally (removes `auth`) → `/login?expired=1`.
  If the API ever returns 401 for something other than an invalid/expired session, the rule must be narrowed.
- Not done yet (next):
  - merge the one-item sidebar sections "Warehouse Hub" and "Finance" into one "Operations" / "Operasional" section;
  - Dashboard: label negative stock as a data error, add links to Warehouse Hub and Finance;
  - re-measure Inventory load time after lazy photos (was 13–16 s, not re-measured).
- Checks: build OK, tsc 0 errors, ESLint 0 errors on the new files; full lint/test not re-run (last baseline: lint 12
  errors / 1 warning, tests 38/40 — all pre-existing).
- Verified in browser (staging, writes blocked): unknown address shows the not-found card; `/login?expired=1` shows the
  message. The error boundary itself was not triggered by a real crash.
- Delivery: patches made with `git format-patch`; `src/service/axios.ts` uses CRLF line endings, so apply with
  `git am --keep-cr` or the patch fails.
- Open owner questions:
  - warehouses "Rent", "Buy", "IHP", "Printing", "Venue": real places or ownership labels?
  - three warehouses named "Gudang C9": duplicates?

## 2026-11-26 — Warehouse Hub + Project Finance (preview)

- Owner: build a new warehouse menu without changing the old ones; security fixes out of scope for now; start the rest.
- Warehouse Hub: `src/lib/warehouseHub.ts` (fetchers, `stockLevel`: critical = stock ≤ 0, low = stock ≤ stok_minimum,
  `fetchSchedule(14)` = active events × lines grouped by `gudang_id`; out = date_event, back = event_end, overdue = ended and
  lifecycle not checking-inventory). Selected warehouse in localStorage `emi.whHub.warehouse.v1`. Virtual = `is_out_source`
  or name "Outsource".
- Finance: `src/lib/financeStore.ts` (localStorage `emi.finance.v1`; `summarize()` = contract + extras − (vendor + manual)),
  `fetchAutoCosts()` aggregates real loan/outsource costs by event_id. Event Detail `?view=finance` (admins). Invoice due dates
  never in the past. Print opens a new window and calls print.
- Checks: build OK, tsc 0, lint 12/1, tests 38/40. Live staging (writes blocked): hub loads (all physical ~8 s, one
  warehouse fast), Bali 70: 16 out of stock / 6 low, 2 overdue returns, move modal caps qty ("Only 257"), finance list 65
  events, event 67 outsource Rp5.000 automatic; contract → 2 invoices with VAT, payment → Paid; 390 px no sideways scroll.
- Open: staging has warehouses "Rent", "Buy", "IHP", "Printing", "Venue" — ownership buckets or real places? (owner question).

## 2026-11-24 — 3 Star v3 (second review)

- `Handling.fp` = JSON of the suggestion params when handled; `analyzeEvent` treats a handling with a different fp as
  open and sets `changedSinceHandled`. Risks need a note to be marked done (`dismissing.mode = 'done'`).
- `action: 'rent'` on chairsShort / tablesShort / stockClash → panel `onRent` (EventDetail passes `setBorrowOpen(true)`
  when `loanEnabled && !addLocked`). AI checklist tasks carry activity detail `ai:<taskKey>` for de-duplication.
- Checks: build OK, tsc 0, lint 12/1, tests 38/40; Playwright: rent action shown, risk done needs note, tile
  "1 confirmed by the team", guests 200→260 reopens chairs (110 short), re-adding checklist in Indonesian adds 0.

## 2026-11-24 — 3 Star v2 (UX roast fixes)

- Store `emi.threeStar.v1` now also has `scores` (per event `{earned, risks, open, at}`, written by the panel) and
  `pendingBriefs` (keyed `pendingBriefKey(name, start)`, claimed in EventDetail by `claimPendingBrief`); `handled` values
  are `Handling {state, reason?, by, at}` (old string values are migrated on load).
- `analyzeEvent(..., handled)` marks suggestions with `handled` and scores only unhandled ones; brief star also passes
  when `brief-missing` was handled. Suggestions carry `itemName` (grouping) and `altSearch` ("kayu").
- Panel: setup mode when no brief; groups per item; `Alternatives` reads `/v2/barang-gudang/detail?search=` (reuse) and
  filters by the word client-side; dismiss needs a reason; checklist due ≥ today; `onOpenItems(name)` sets the Items
  keyword search. EventPage: optional brief section (`BriefFields`), `.event-card-stars`, `.event-star-filter`.
- **Checks:** build OK, tsc 0, lint 12/1, tests 38/40. Playwright (mock): setup mode → after brief 2/3 (was 1→0 before),
  handling all suggestions → 3/3 "Nothing to fix"; item link filters Items; no overdue AI tasks; card stars + filter;
  form brief section; off state; 390 px no sideways scroll; no page errors.

## 2026-11-24 — AI Tools hub + 3 Star Protection (mock)

- **Engine:** `analyzeEvent(event, items, brief, settings, today, clashes)` in `src/lib/threeStar.ts` returns stars,
  suggestions `{id, star, severity, key, params, action}` (texts in `threeStar.sug.<key>.title/detail`) and checklist
  task keys (`threeStar.tasks.*`). Keyword KB (`KB`) for round tables, chairs, glass, fabric, lights, flowers, wood,
  stage, electronics (ID + EN words). Store `useThreeStar()` (localStorage `emi.threeStar.v1`: settings, briefs, handled).
- **UI:** `ThreeStarPanel` (Event Detail `?view=stars`), `StarRow`, `STAR_ICON`; `AiToolsPage` `/ai-tools`;
  `ThreeStarSettingsPage` `/ai/three-star`. Sidebar renders section "AI Tools" as `.sidebar-ai-card` unless the menu
  search is active. Tab hidden for non-admins when audience = admins.
- **Checklist hand-off:** adds group "3 Star · AI" (order 0) with tasks into `checklistStore`; re-running only adds
  missing titles.
- **Checks:** build OK, tsc 0, lint 12/1 baseline. Playwright (mock): sidebar card, hub → settings, brief filled
  (outdoor, grass, no rain plan, no power, 200 guests) → 12 suggestions incl. round table on grass, chairs short,
  setup 3 h; checklist added; turning off shows the off state; 390 px no sideways scroll; no page errors.
- **Open:** advisory only vs blocking (PRD §5b question); real LLM + item material fields.

## 2026-11-24 — Rental model + clash hints in Add Items

- **Rule to remember:** EMI inventory is LENT. Add to event → out; return → stock back; availability = by dates
  (shelf now + returns due before the event − overlapping bookings). Never treat it like a sales inventory.
- **Code:** EventDetailPage computes `clashesByItem` from `useGetEventCalendarClashes(start month)` and `(end month)`,
  filtered to clashes overlapping `event_start..event_end`; `clashNote(barangId)` renders `.inv-clash` in A and B rows;
  `.inv-avail-note` above the list. Hook now `enabled: Boolean(month)`.
- **Assumption:** `clash.item_id` = `barang_id` (same id space as `/v2/barang-gudang/detail`). Verify on staging data
  with a real clash.
- **Checks:** build OK, tsc 0, lint 12/1 baseline; Playwright mocked clash on item 103 shows pill in A and B, note with
  count; no page errors. Staging had no clashes in Nov 2026, so not seen with real data.
- **Needs API:** `docs/api-backlog.md` §11.

## 2026-11-23 — PRD refresh (docs only)

- `docs/prd/PRD-2026-11-23.md` is now the current product PRD; older PRDs point to it. Technical schema PRD got a
  banner: it documents the old localStorage prototype; business rules in its §0 / §3.11 still hold.
- Open business questions were sent to the owner (roles, lifecycle meanings, over-stock adding, delete with items,
  checklist stage gate / notifications, A/B winners). Record answers in the PRD (§9) and remove the [QUESTION] marks.
- No code change; checks not needed beyond a build sanity run.

## 2026-11-23 — Event Checklist v2 (groups, assign, proof, e-mail, untick log, filter) + docs

- **Sync check:** `origin/daniel-staging-web` still `e9fe796`, `main` unchanged (previous patches not pushed yet).
  Branch `add-items-b`, new commit on top of the Add Items commit.
- **Model:** `src/data/eventChecklistMock.ts` now only types + sample template groups. Store
  (`src/lib/checklistStore.ts`) v2: key `emi.checklist.v2`, state `templateGroups, templates, groups, items,
  signOffs, outbox, nextId, templatesSeeded`. `seedTemplates()` / `ensureEventChecklist(event)` no longer take
  stages; `summarizeEvent(eventId, items, today, me?)` → `blocking` = required open (all groups), `mine`.
  `isMine(item, {id,name})` compares `assigneeId` with `currentUserId()` (auth `id`), name as fallback.
- **Panel:** `EventChecklistPanel` (no `stages` prop): filter `all|todo|done` + mine; groups CRUD/reorder;
  add-task form with Options (SearchableSelect of users, date, flags); `quickToggle` opens `CompleteTaskModal`
  when `needsForm`; `setStatus` logs `unchecked` on untick and calls `queueAdminEmail` on done (outbox + toast +
  `emailQueued` activity). Drawer gained assignee / group / due / requirement flags (`onAssign`, `onEdit`).
- **Settings:** `notifyAdmins {enabled, when}`; `signOff.requiredBeforeNextStage` removed (groups ≠ stages).
  Settings page shows recipients and the outbox. Admins/users from `useChecklistUsers()` (`/v1/get-all-user`).
- **i18n:** removed `eventChecklist.scope*`, `hideDone`, `current`, `*InStage`, `noStages`, `stageUnknown`,
  `currentStage`, `photoRequired`, `checklistSettings.signOff.gate*`; added `filter.*`, `assign.*`, `groups.*`,
  `complete.*`, `email.*`, activity `unchecked/assigned/edited/emailQueued`, `notifyAdmins.*`.
- **Docs:** new `docs/api-backlog.md` and `docs/ui-changes.md` (owner asked for both); `CLAUDE.md` table lists them.
- **Checks:** build OK, tsc 0, lint 12/1 (baseline), node tests 38/40 (same 2). Playwright (mocked API incl.
  users): 4 sample groups; report-required task refuses empty report then ticks; photo-required task ticks after
  upload; toast "E-mail to 2 admins queued"; untick logged; assign → history; Done filter shows 1 row; new group
  + task with assignee/flags; settings outbox lists 2 e-mails; Event Detail checklist tab same groups; 390 px no
  sideways scroll; no page errors. Not tested on a real phone.
- **Open:** owner to decide whether required tasks should block a stage change (needs an optional group→stage
  link); e-mail template/sender; whether assignees should be notified.

## 2026-11-23 — Add Items A/B + stock tabs + default warehouse, responsive pass

- **Sync check:** origin `daniel-staging-web` still `e9fe796` (previous patches not pushed yet); `main` unchanged.
  Branch `add-items-b` on top of `f71553f`. Owner gets a combined patch (5 commits) and a this-commit-only patch.
- **A/B scopes:** `useUiVariant(scope)` / `setUiVariant(next, scope)`; scopes `eventDetail` (key
  `emi.ui.variant.v1`, unchanged) and `addItems` (`emi.ui.variant.addItems.v1`). `VariantSwitcher` takes
  `rows: {scope,label}[]`; default position bottom-left. Add a scope there for the next A/B test.
- **Picker (EventDetailPage):** module helpers `itemHasStock`, `defaultItemWarehouse`, `PICKER_MIN_ROWS` (12),
  `PICKER_AUTO_PAGES` (6). `pickerMatched` (search) → `pickerFiltered` (stock tab); `pickerStockCounts`;
  effect auto-fetches next pages while the tab shows < 12 rows (max 6 auto pages per tab/search change);
  `cartQtyByBarang`; state `pickerStock`, `pickPane`, `isAddB`. `getSelectedItemWarehouse` falls back to
  `defaultItemWarehouse`. B rows are a separate JSX branch inside the same map (same setters /
  `addInventoryItem`). Rent / Request Production from an out-of-stock row first closes the picker
  (those modals render earlier in the DOM, so they would sit under it); `cart` is not reset by closing.
- **Responsive:** `sourceResponsive.css` end block; `EventPage` tab bar got class `event-tab-bar`.
  Audit script: every route at 390/768, page-level `scrollWidth > clientWidth` → none. Pages
  `/warehouse-detail`, `/inventory-report`, `/upgrade` threw with the generic mock (mock shape, not checked
  against the real API) so they were not fully rendered in the audit.
- **Checks:** build OK, tsc 0, lint 12/1, node tests 38/40 (same 2). Playwright: A and B tabs Available 4 /
  Out of Stock 3; default warehouse = Gudang Bali (12) over Gudang Utama (4); B stepper 3 → "3 in cart",
  cart "3 pcs" + area warning; out-of-stock actions Rent Item / Request Production; phone Browse/Cart switch;
  dark OK; previous Event Detail / Events / History tests still pass; no page errors.
- **API impact:** none (reuse of `/v2/barang-gudang/detail`). Optional: a stock filter param for exact tab counts.

## 2026-11-23 — B v3, Events tab memory, delete-by-name, Event History preview

- **Sync check:** `origin/daniel-staging-web` still `e9fe796`, `main` unchanged. Local branch `event-ux-v3`
  on top of the two unpushed A/B commits (`845901d`, `64c6cb4`); owner gets one combined patch.
- **B v3 (EventDetailPage):** card children wrapped in `.ed-b-hero` / `.ed-b-body` for B and `.ed-contents`
  (`display: contents`) for A, so A's layout is unchanged. New B-only JSX: `.ed-b-meta` (date range from
  `event_start`/`event_end`, `address`, `PIC`, `event_code`), `.ed-b-stage-label`, `.ed-b-hint` (`bNextHint`
  from `stageScanEnabled`/`unscannedCount`/`hasNextStage`), `.ed-b-stats` (`bStats`; checked count replaces
  scanned-in while `backendCheckingEvent`). CSS grid puts the next-stage buttons on the right of the stage panel.
  ⋯ menu got **History** (A and B).
- **EventPage:** `activeTab` initialised from `?tab=` → sessionStorage `emi.event.tab.v1` → `upcoming`, and
  written back to both (URL with `replace`). Delete modal: `delNeedsTyping` unless `total_items` is known and 0;
  `deleteConfirmed` gates the button, Enter and `confirmDelete`. History icons navigate to `/event-history`.
- **EventHistoryPage:** route `event-history`; reads `/v1/event/{id}` + `/v1/event-status/get-all` (read-only),
  builds entries with `buildEventHistory()` (seeded by event id, so stable). Contract in
  `eventHistoryContract.ts` (`GET /v1/event/{id}/activity`).
- **Wording check:** the delete warning does not claim what the backend does with the items (unknown).
- **Checks:** build OK, tsc 0, lint 12/1, node tests 38/40 (same 2). Playwright (mocked API): tab
  `on-going` → open event → Back to Events → `/event?tab=on-going` with On Going active; delete of an event
  with 5 items shows the name box and stays disabled until "event b" is typed; 0 items → simple confirm;
  History icon → `/event-history?id=1`, 17 entries, type filter works; B v3 desktop/dark/390 px OK; A/B
  switcher checks unchanged; no page errors.
- **Open:** Event History needs the backend activity log (Needs API).

## 2026-11-22 — Event Detail layout B v2 (simpler)

- **Owner:** "B is still too complicated, improve it." Follow-up commit on `ab-version` (first B commit not
  pushed yet; owner gets a combined patch plus a v2-only patch).
- **EventDetailPage:** Request ▾ dropdown and Files icon removed from the header; in B those entries are the
  first group of the existing ⋯ menu (same setters). `requestMenu*` state replaced by `filterOpen`/`filterRef`
  (click-outside ignores `.ss-menu`, because SearchableSelect renders its menu in a portal). Area/ownership
  selects and the view toggle extracted to `areaSelect`, `ownershipSelect`, `viewToggle` consts (A renders them
  where it did); `activeFilterCount` = area + applied ownership. B refresh icon → *Refresh items* inside the
  popover. `ItemCard` calls `useUiVariant()`: B renders `.ed-b-progress` pills instead of indicator/scan rows
  and hides an empty PIC line.
- **CSS (`src/edLayoutB.css`):** continuous stage bar, popover, pills, `.stage-tabs-row:has(.stage-tab:only-child)`
  hidden, `.summary-text` hidden in B.
- **i18n:** `edB.files|filter|area|ownership|clear` (en/id).
- **Checks:** build OK, tsc 0, lint 12/1, node tests 38/40 (same 2). Playwright: header = Add Item + ⋯;
  ⋯ lists Outsource/Rent/Request Production/Files first and Outsource opens its modal; picking an area keeps
  the popover open and shows "Filter 1"; outside click closes it; switcher/drag/staff checks unchanged;
  dark + 390 px OK; no page errors.

## 2026-11-22 — Event Detail layout B + floating A/B switcher

- **Base:** `origin/daniel-staging-web` `e9fe796` (owner pushed patches 0001–0007). Local branch `ab-version`.
- **Owner asked:** floating draggable switcher to test version A/B, and a cleaner B for Event Detail with
  every feature kept ("think as head of design").
- **Pattern (reuse for other pages):** `useUiVariant()` from `src/lib/uiVariant.ts` (localStorage
  `emi.ui.variant.v1`, `useSyncExternalStore`, cross-tab `storage` sync). In the page: `const isB = useUiVariant() === 'B'`,
  add a scope class (`ed-b`) and put B-only CSS in a scoped file (`src/edLayoutB.css`, imported in `main.jsx`
  before `theme-dark.css`). Keep JSX branches minimal (`{!isB && …}`) so A is untouched.
  `<VariantSwitcher label="…" />` is mounted in `Layout.tsx` for admins on `/event-detail`; extend that
  condition for more pages. Switcher keys: `emi.ui.variantSwitcher.pos.v1`, `emi.ui.variantSwitcher.hidden.v1`
  (`?ab=1` un-hides).
- **EventDetailPage B changes:** `requestMenuOpen`/`requestMenuRef` (Request ▾ dropdown calling the same
  setters as A's buttons), Files icon button, ownership `onChange` also sets `appliedOwnershipFilter`,
  refresh icon → `refetchEventItems()`, zero-count stage chips hidden in B.
- **Checks:** build OK, tsc 0, lint 12/1, node tests 38/40 (same 2). Playwright (mocked API): B header =
  Request / Files / Add Item / ⋯; Request menu opens each modal; switcher toggles live; drag persists after
  reload; staff do not see the switcher; dark + 390 px screenshots OK; no page errors.
- **API impact:** none. **Open:** owner to pick A or B after testing; then remove the losing branch + switcher.

## 2026-11-22 — Event Detail menu/print chooser, item drawer, PIC users, assistant hidden

- **Sync check:** origin still `a25b133`; main nothing new. Patch 0007 on top of local `9be82db`.
- **Owner asked 6 things:** (1) rich text editor for Description and Note → **stopped** (changes the content
  format of existing API fields; mobile, cards, print and summary would show raw HTML; needs sanitising and a
  new dependency) — waiting for the owner; (2) PIC from users → `useGetUsers` (`/v1/get-all-user`, limit 100,
  server search via `SearchableSelect.onSearchChange`), value = fullname (string, same field); fallback
  `TextInput` on error; (3) "⋯" menu rebuilt (icons, `white-space: nowrap`, separators `.more-menu-sep`),
  `printChooserOpen` modal (Print Plan → `setPrintPlanOpen`, This page → `window.print()` after the modal
  closes); Request Production icon; (4) drawer rebuilt with `.idr-*` classes; (5) `SHOW_ASSISTANT = false`;
  (6) drawer footer = Remove + Go to item detail (`/inventory-detail?id=barangId`, hidden when no barangId);
  other actions in `drawerMenuOpen` dropdown (`.idr-more-menu`, opens upwards) — **not removed**, since
  Modify / Report broken have no other entry point.
- **Checks:** build OK, tsc 0, lint 12/1, node tests 38/40 (same 2). Playwright: menu entries all 32 px high
  (one line); chooser shows Print Plan / This page; drawer footer Remove · ⋯ · Go to item detail, ⋯ = Modify
  item, Report broken item; Go to item → /inventory-detail?id=77 renders; PIC lists users and selects
  "Anto Wijaya"; no chatbot; 390px drawer OK; no page errors.
- **Mock gotcha:** `/inventory-detail` needs arrays from `/v1/kategori-barang-all` and `/v1/satuan`, and
  `/v1/barang/{id}` as an object.
- **API impact:** none (rich text = decision pending).

## 2026-11-22 — Event list: clickable cards, Overdue chip, tooltips, Events default-open

- **Sync check:** origin still `a25b133`, main nothing new. Patch 0006 on top of local `d569d55`.
- **Owner asked (4 items):** (1) one group open by default, e.g. Events → `DEFAULT_OPEN` in Sidebar.tsx;
  (2) click the whole card → `cardOpenProps()` on `EventCard` and `PastEventRow` (ignores clicks inside
  button/a/input/label; role=link, tabIndex 0, Enter/Space); (3) "past finish date → overdue": the **tab**
  needs the server lifecycle (stopped, logged as Needs API); built only the chip `EventDateChip`
  (`isEventPast` → Overdue · days since `eventLastDate`; started-not-finished → In progress; else the old
  `CountdownChip`); (4) tooltips: CSS-only `[data-tip]::after` in `eventUpgrade.css`, titles replaced
  by `data-tip` + `aria-label`; edit uses `aria-disabled` (a `disabled` button gets no hover; `openEdit`
  already refuses past events with a toast). Faded state is on the svg, not the button (opacity would
  fade the tooltip). Removed `overflow: hidden` from `EventCard` (clipped tooltips); `.event-card-cover`
  has its own top radius.
- **Pre-existing, not changed:** `CountdownChip` strings ("Today!", "Tomorrow", "Nd away") are hard-coded
  English; the History icon has no action.
- **Checks:** build OK, tsc 0, lint 12/1, node tests 38/40 (same 2). Playwright: Events open on /dashboard;
  chips Overdue · 1108d / Overdue · 454d / In progress / 9d away; edit tooltip visible (opacity 1),
  forced click → toast, no navigation; Summary icon → /event-summary; card body → /event-detail?id=2;
  row Enter → /event-detail?id=9; no page errors. Playwright refuses normal clicks on aria-disabled → use force.
- **API impact:** none (Overdue tab = Needs API).

## 2026-11-22 — Sidebar: foldable groups + nested menus

- **Sync check:** origin `daniel-staging-web` still `a25b133` (owner has not pushed patches 0001–0004);
  main nothing new. This is patch 0005 on top of local `7b52bb5`.
- **Owner:** "sidebar … nested menu if possible so it is not so crowded". UI only, no API.
- **Sidebar.tsx:** entries are `NavLeaf {to,label,icon}` or `NavParent {key,label,icon,children}`.
  Parents: `vendors` (Production/Rent/Outsource in Master Data), `event-settings` (`SETTINGS_PARENT()`,
  admin only, appended to Events). Feature filtering runs per leaf; an empty parent is dropped.
  Open state `Record<key,bool>` in `localStorage['emi.sidebar.open.v1']`; default = open if it holds the
  current route (`isOnRoute`: equal, `to/…` or `to-…`, so `/event-detail` counts as `/event`); a
  `pathname` effect re-opens a group/parent explicitly closed when you navigate into it; search forces
  open. Enter in search goes to the first leaf.
- **Checks:** build OK, tsc 0, lint baseline 12/1. Playwright: first visit only the active group open
  (3 visible rows on /dashboard); open/close persists after reload; /loan re-opens Master Data + Vendors
  with Rent active; search "outs" → Outsource, Enter → /outsource; "settings" → both settings links;
  Staff sees no Settings parent; dark + 390px slide-over OK; no page errors.
- **API impact:** none.

## 2026-11-20 — Event Checklist reachable from Event Detail (mock store) + stage race fix

- **Owner:** "event checklist ok outside, but it must also be in every event / accessible from event
  detail". Needed the checklist API (not built) → asked first; owner chose **mock data for now**.
- **Store:** `src/lib/checklistStore.ts` — module store + `useSyncExternalStore`, persisted to
  `localStorage['emi.checklist.v1']` (`{version, templates, items, signOffs, nextId, templatesSeeded}`),
  `storage` event sync between tabs, `storageFull` flag on quota errors. `seedTemplates(stages)` copies
  the sample templates (`eventChecklistMock.ts`) onto the real stages once (name match → partial name →
  relative position). `ensureEventChecklist(event, stages)` copies templates for an event the first time
  (status open, due from the event start). Photos are downscaled JPEG data URLs (`photoToDataUrl`).
  `INITIAL_EVENTS / INITIAL_ITEMS / INITIAL_SIGNOFFS` in the mock file are no longer used.
- **UI:** `EventChecklistPanel` (moved out of the page; mount with `key={event.id}`) is used by the
  overview page (right side) and by Event Detail (`?view=checklist`, switch `.ed-view-switch` inserted
  before the item toolbar; the item area is wrapped in `detailView === 'items'`). Overview list = real
  events from `/v2/event-filter` for 4 lifecycles (limit 100 each), `?event=<id>` selects one.
- **Stage race (pre-existing):** the current-status effect in `EventDetailPage` ran when statuses were
  present but `eventDetail` was not yet, fell back to the first stage and locked (`currentStatusId !== null`).
  Reproduced with a 400 ms slower `/v1/event/{id}`; fixed with `!eventDetail` in the guard.
- **Checks:** build OK, tsc 0, lint baseline 12/1, node tests 38/40 (same 2 pre-existing). Playwright
  (mocked API): overview lists real events; tick a task → *Open in event* → same task ticked, 1/15 in the
  switch, survives reload; Items view unchanged; *All checklists* returns with the event selected;
  templates on the 7 real stages; 390px dark OK; stage shows step 2 with the slow detail response.
- **Mock gotcha:** Event Detail needs arrays from `/v2/package`, `/v3/production-requests`,
  `/v1/events/{id}/borrowed-items|outsource-items`, `/v1/kategori-barang-all`, `/v1/event-files`, and
  items need `sub_list_id`, `is_checking`, `is_ware_house_item` as `{…, Valid}` objects.
- **API impact:** none (checklist still needs its backend — see api-impact-log).

## 2026-11-20 — Event Calendar filters + "stop when it needs the API" rule

- **Sync check:** origin `a25b133` (owner has not pushed the two patches yet); main nothing new.
- **Owner asked:** features for Event Calendar, "make sure there is a filter"; and a standing rule:
  if a request needs the API, stop and tell the owner first, and write it down for the devs.
  Rule added to `CLAUDE.md` (also in the `tendersystem` repo's CLAUDE.md).
- **API check first:** `/v1/event-calendar` returns per event only `id, name, location, booking_from,
  booking_to`; `/clashes` returns item rows (item, from/to, demand, stock, shortage, events). So
  search / location / events / items / only-with-clashes / shortages are client-side; stage, lifecycle,
  PIC, warehouse, category filters need API fields → **not built**, logged as "Needs API".
- **Code:** `src/lib/calendarFilters.ts` — `filterCalendar(days, clashes, filters, month)` returns kept
  event ids, kept clash rows, events per day, distinct clash/short items per day (expanded from row
  from/to within the month) and a summary. Search rule: if the text matches an item name, only those
  item rows are kept; otherwise rows of the matched events. Page uses server numbers when no filter
  is active (`isFiltering`), local numbers otherwise. Drawer reuses `Drawer` + `SearchableSelect multiple`
  + `.event-list-filter` button like the Event page; all strings i18n (en + id).
- **Tests:** `tests/calendarFilters.test.cjs` (6, pass). `node --test tests/*.test.cjs` = 38/40; the 2 failures
  are pre-existing on `a25b133` (checked in a clean worktree). vm-context objects need a JSON copy
  before `deepStrictEqual`.
- **Checks:** build OK, tsc 0, lint baseline 12/1. Playwright (mocked calendar API, 5 events, 3 clash rows):
  defaults match server numbers; Location Bali → 2/2/2/1; search "led par" → 1 clash row; dark + 390px OK.
- **API impact:** none (see api-impact-log for the "Needs API" list).

## 2026-11-20 — Port from emi-source (Event list) + dark-mode inline colour fixes

- **Sync check:** `daniel-staging-web` = `a25b133` + local dark-mode commit (owner applying the patch);
  main nothing new.
- **Source:** `sandmanzz/emi` = emi-source (found by code search; read-only clone, owner confirmed).
  Unported after the 11–12 Nov migration: `53aaf50` (Round 44) and two docs-only commits. Owner sent a
  screenshot of the emi-source Event page.
- **Done:** `EventPage.tsx` — `eventCoverSrc()` + `EventCardCover` (cover from optional `images`/`image`/
  `cover_url`, tolerant parsing, hides on error), card `overflow: hidden`, item-count badge from
  `total_items`; `.event-card-cover` in `eventUpgrade.css`; i18n `lifecycle.checking-inventory` →
  "Ready for Checking"/"Siap Diperiksa" (+ `prdBody`).
- **Dark-mode follow-up:** inline `#fff`/greys in `EventPage`, `InventoryPage`, `WarehousePage`,
  `WarehouseInventoryPage`, `EventDetailPage`, `Loading.tsx`, `AiMaterialAnalyzerPage` → `var(--white)` or
  `var(--dk-…, <original>)`; the `--dk-*` vars exist only in `theme-dark.css` (dark), so light mode is
  pixel-identical. Pattern documented in `CLAUDE.md`.
- **Round 44 review + what needs backend:** `docs/source-migration-53aaf50.md`.
- **Checks:** build OK, tsc 0, lint baseline 12/1. Playwright with mocked `/v2/event-filter` (6 events:
  2 valid covers, 1 invalid image string, counts 0–174) in light and dark; no page errors.
  Note: the generic mock must return an **array** for `/v1/location` or `/event` crashes in the mock.
- **API impact:** response parsing only (reads optional `images`, `total_items`) — see api-impact-log.

## 2026-11-20 — Light / dark mode (tenant app)

- **Sync check:** fetched `daniel-staging-web` + `main`; local = origin `a25b133`, main has
  nothing new.
- **Why:** owner asked to bring the mobile app's light/dark mode (built today in the
  `tendersystem` repo, branch `daniel-staging`, React Native) to the web as today's update.
  There is no general Settings page on the web, so the switcher sits in the header next to
  the language switcher (the existing place for per-user preferences). Options and default
  match mobile: Light / Dark / System, default Light.
- **How it works:**
  - `index.html` sets `html[data-theme]` before first paint from `localStorage['emi.theme.v1']`.
  - `src/lib/theme.ts`: module store + `useTheme()` (`useSyncExternalStore`), writes the
    attribute, listens to `prefers-color-scheme` (only while "system") and `storage` (other tabs).
    Imported in `main.jsx`.
  - `src/theme-dark.css` (imported last in `main.jsx`): `:root[data-theme="dark"]` token
    values copied from `.sa-theme`, wrapped in `@media screen` so print stays light; then
    ~80 selector fixes for hard-coded light colours found by scanning all CSS files
    (`#fff` surfaces → `var(--white)`, grey hovers → white alpha, tints → `--*-bg`, solid
    buttons with white text keep the light-mode 600 shades for contrast).
  - `ThemeSwitcher.tsx` reuses the `.lang-switcher*` dropdown classes + `.theme-switcher-*`
    (end of `style.css`).
- **Not covered:** `Login.tsx` (24 inline colours; stays light, readable), inline hex in
  `AiMaterialAnalyzerPage`, `InventoryPage`, `EventPage`, `PrintPlanModal` (print) — checked
  the analyzer and event pages in dark, they read fine with empty data. Pages were checked
  with mocked **empty** API data; tables with rows, modals and drawers with real data still
  need a look in dark mode.
- **Gotcha:** `src/index.css` (Vite template leftovers, pulled in by `Loading.tsx`) has its
  own `prefers-color-scheme: dark` block and `color-scheme: light dark`. Checked: with OS dark
  and theme Light, the app still renders light. Not touched; candidate for cleanup.
- **Checks:** `npm run build` OK, `npx tsc --noEmit -p .` 0 errors, lint at baseline 12/1.
  Playwright: pick Dark from the menu → applied + saved, survives reload; System follows
  OS dark/light live; print media → body white/dark text; screenshots in dark at 1440px
  (Event Checklist, Event Settings, Dashboard, Calendar, Inventory, Loan, Material Analyzer,
  Event) and 390px (Event Checklist, Event Settings); Owner panel unaffected.
- **API impact:** none.

## 2026-11-20 — Sidebar redesign (minimal)

- **Sync check:** main had nothing new; branch still 2 commits ahead of origin (owner has not
  pushed the build-info + checklist v2 patch yet).
- **CSS (`src/style.css`, SIDEBAR block + `.sidebar-search*` + `.sidebar-footer`/build-info block):**
  width 240px, padding on the sidebar (10px) instead of on items; no divider lines between
  sections (14px spacing instead); nav items are rounded pills (8px radius, 7px 10px),
  weight 500; icons 16px in `--text-muted`, brand color when active; active = `--brand-bg`
  background without the old left border; hover = `--bg`; focus-visible outline; long labels
  ellipsis; thin scrollbar that only shows on hover. Search is a borderless filled pill.
  Footer: Owner Panel is now a `.nav-item` (muted); build info is one small card
  (`--bg`, radius 8px) with version on top (+ label on the right in the owner panel).
  Only design tokens are used, so the dark `.sa-theme` works without changes.
- **`Sidebar.tsx`:** Event Calendar, Event Report and Stock Opname Report used text glyphs
  (▦ ▤) as icons — replaced with SVGs like the other items. Owner link gets `nav-item`.
- **`BuildInfo.tsx`:** version + optional label in one row (`.sidebar-version-top`).
- **API impact:** none. **Checks:** build OK, tsc 0, lint baseline 12/1; screenshots tenant
  desktop, owner (dark), mobile slide-over.

## 2026-11-20 — Event Checklist v2: field features + Checklist Settings

- **Sync check:** fetched `daniel-staging-web` + `main`; main had nothing new. Local branch was
  1 commit ahead (build-info commit `5715e8b`, not pushed yet by the owner) — this work sits on top.
- **Why:** owner asked to "roast" the checklist for field use (photos, sign-off) and to make every
  feature controllable from a settings menu. Roast table + open items: `docs/prd/event-checklist.md` (Round 2).
- **New files:**
  - `src/lib/checklistSettings.ts` — settings type, defaults, store (`useSyncExternalStore`,
    persisted to `localStorage` key `emi.checklistSettings.v1`, wrapped in try/catch).
  - `src/lib/tenantUser.ts` — `isTenantAdminUser()`, `currentUserName()` from `localStorage.auth`.
  - `src/pages/EventChecklistSettingsPage.tsx` — `/event-checklist-settings`, admin only, grouped
    switches, sticky save bar (Save / Discard), reset to defaults.
  - `src/components/checklist/ChecklistItemDrawer.tsx` — task view (status picker, photos with
    lightbox, note, history); validation: Done needs a photo when `requiresPhoto`; N/A / Issue need a note.
  - `src/components/checklist/SignOffModal.tsx` + `SignaturePad.tsx` (pointer events, PNG data URL).
- **Changed:** `EventChecklistPage.tsx` (statuses, photos, notes, sign-off, lock, settings-driven
  UI, Settings link for admins), `src/data/eventChecklistMock.ts` (status/photos/notes/activity,
  `requiresPhoto` on templates, `INITIAL_SIGNOFFS`, placeholder photo + signature SVGs),
  `src/eventChecklist.css`, `Sidebar.tsx` (admin-only "Checklist Settings" under Events),
  `App.tsx` (route), i18n `eventChecklist.*` + `checklistSettings.*` + nav key (en + id),
  `src/hooks/api/eventChecklistContract.ts` (statuses, photos, activity, sign-offs, settings).
- **Rules implemented in the UI** (must be mirrored by the backend): resolved = done | na;
  sign-off only when required items are resolved and no Issue is open; lock after sign-off;
  admin reopen removes all sign-offs of that stage.
- **Checks:** build OK, `tsc` 0 errors, lint at baseline 12/1, no page errors. Playwright flow
  tested: Issue without note blocked → with note OK; quick tick on photo-required task opens the
  drawer; upload photo → Done; sign-off with drawn signature → stage locked; settings saved
  (signer = both); mobile drawer.
- **API impact:** new endpoints/fields only (see `docs/api-impact-log.md`).

## 2026-11-20 — Build info in the sidebars + "sync with main first" rule

- **Sync check done before this change:** `origin/main` (783b3d5, 3 "first init" commits)
  is fully contained in `daniel-staging-web` → nothing to merge.
- **New standing rule** (owner's request) in `CLAUDE.md` → "Team flow": at the start of
  every task fetch + pull `daniel-staging-web` and merge `origin/main` if it has commits
  the branch lacks.
- **Build info:** `vite.config.js` defines `__BUILD_INFO__` (Vercel `VERCEL_GIT_COMMIT_REF/
  SHA/MESSAGE/AUTHOR_LOGIN` first, then local `git`, then `unknown`; commit date only from
  git, otherwise the build time is shown as "built …"). `src/components/BuildInfo.tsx`
  renders version, branch, short commit and date (full details in the hover tooltip);
  used by `Sidebar.tsx` and `SuperAdminSidebar.jsx`. Type: `src/types/build-info.d.ts`.
  i18n `buildInfo.*` in en + id. CSS: `.sidebar-build-*` in `src/style.css`.
  `vite.config.js` imports `process` from `node:process` (ESLint `no-undef` otherwise).
- **Note:** the info is the commit at **build time**; a deploy shows the commit it was
  built from, which is the point.
- **API impact:** none.

## 2026-11-20 — New module: Event Checklist (UI on mock data)

- **Route/menu:** `/event-checklist`, sidebar Events → "Event Checklist" (after Event),
  gated by `event_management_price` in `ROUTE_FEATURES` (`src/components/Sidebar.tsx`),
  route in `src/App.tsx`.
- **Decision:** one checklist per event, grouped by stage, generated from per-stage
  templates; required items will block leaving a stage. Full reasoning and open questions:
  `docs/prd/event-checklist.md`.
- **Files:**
  - `src/pages/EventChecklistPage.tsx` — two tabs: *Event checklists* (event list with
    progress/overdue/blocking + detail grouped by stage, tick, add, delete with Undo
    toast, current/all stages, hide completed; mobile = list → detail with back button)
    and *Stage templates* (per stage: add, required toggle, delete with Undo).
  - `src/eventChecklist.css` — all `.ck-*` styles (separate file, imported by the page).
  - `src/data/eventChecklistMock.ts` — stages, templates, events, items. Dates are
    relative to today. State lives in `useState`; reload resets it.
  - `src/hooks/api/eventChecklistContract.ts` — **contract only** (comments + DTO types),
    no requests. Implement hooks from it when the backend exists.
  - i18n: `eventChecklist.*` and `navigation.items.eventChecklist` in en + id
    (plural keys use i18next `_one` / `_other`).
- **Mock stages are hard-coded** (`CHECKLIST_STAGES`). When wiring the API, take stages from
  `/v1/event-status/get-all` instead.
- **API impact:** new endpoints required (see `docs/api-impact-log.md`); nothing existing changed.
- **Checks:** build OK, lint at baseline (12/1), no console errors; screenshots at 1440px
  and 390px (list, detail, all stages, templates, add form).

## 2026-11-20 — Event Settings rule guide redesign

- **Why:** owner said the "What do the rules mean?" button (an unstyled native button, class
  `link-btn` had no CSS) and the guide content looked bad.
- **What:**
  - Header of `src/pages/EventStatusPage.tsx` now uses `.es-header` with an actions group:
    a **"Rule guide"** toggle button (info icon + chevron, `aria-expanded`/`aria-controls`)
    next to **New Status**.
  - Guide panel (`section#es-rule-guide.card.es-guide`): title + one-line explanation,
    close button, 4 group cards (Scanning / Stock / Items / Requests) with colored top
    border, a one-line hint per group, and per rule: chip, tag (`1 stage only` for unique
    rules, `Shown when off` for restrictive ones), short description.
    Footer explains the colored dots in the stage bar (previously unexplained).
  - New i18n keys `eventSettingsRules.guide.*` in **en** and **id**. Old
    `eventSettingsRules.*.description` keys are untouched — the New/Edit Status modal
    switches and chip tooltips still use them.
  - CSS: new `.es-header*`, `.es-guide*` rules in `src/style.css`; removed unused
    `.es-legend` and `.es-legend-row`; `.es-legend-title` is kept (used by the form).
    Responsive: 4 → 2 columns ≤1100px, 1 column ≤640px.
- **API impact:** none (see `docs/api-impact-log.md`).
- **Checks:** build OK; lint at baseline (12 errors / 1 warning, pre-existing).
  Screenshots checked at 1440, 1000 and 390px with a mocked API.

## 2026-11-20 — App version at the bottom of the sidebars

- `src/style.css`: `.sidebar` is a flex column so the footer/version is pinned to the bottom;
  removed a `margin-top: 16px` that overrode `margin-top: auto` on `.sidebar-version`.
- `src/components/SuperAdminSidebar.jsx`: shows `v{version}` from `package.json`.
- On GitHub as `7bb734f` (pushed by the owner via patch).

## Open items

- Cloud sessions cannot push: the Claude GitHub App is not installed on
  `rezalukman29/emi` (the owner is only a contributor; connected GitHub account is
  `sandmanz26`). Workaround used: `git format-patch origin/daniel-staging-web`, send the
  patch, the owner runs `git am` + `git push` on their Mac. After they push, `git fetch`
  and `git reset --hard origin/daniel-staging-web` only if `git diff HEAD origin/daniel-staging-web`
  is empty (git am rewrites hashes). Permanent fix: repo owner installs the app.

## 2026-11-26 — FE reliability and access fixes

Login persists the backend role; missing roles require login again. Admin-only navigation/actions are guarded, expired sessions return to login, and a missing event stage requires admin recovery. Inventory editing preserves stock; error handling and recovery screens were improved.

## 2026-12-07 — Event Parties API

Event Detail Parties now reads and writes the event parties API. Timeline, Layout and Finance remain preview implementations; browser-only Parties data is not migrated automatically.

## 2026-12-07 — Event Detail Timeline API

Event Detail Timeline reads list/calendar and uses backend create/update/delete. The separate Event Agenda menu and timeline report still use browser preview data; no migration of locally saved agendas is performed. Event Layout and Event Finance remain previews.


### Event Finance — 7 Desember 2026

Event Finance pada Event Detail menggunakan API backend; Project Finance masih menggunakan penyimpanan preview lokal.

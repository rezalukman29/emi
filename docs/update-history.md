# Update History — EMI (Event Management Inventory)

This file is a running changelog of functional changes made to the app, written so a
developer picking up the project cold can understand **what changed, why, and where** —
not just a diff summary. Entries are newest first. No calendar dates are attached to
older entries below because they weren't tracked at the time; treat the ordering as
chronological ("Round 1" happened before "Round 2", etc).

If you're new to this codebase, read **"Context every dev should know"** first — it
explains a few non-obvious conventions that the entries below assume you already know.

---

## 2026-12-24 — QA inventory + event: 14 perbaikan

- Siapa: Claude, atas permintaan PM ("lakukan QA fitur inventory dan event, complex test case"). Laporan lengkap: [qa-report-2026-12-24-inventory-event.md](qa-report-2026-12-24-inventory-event.md).
- **Arah scan disatukan** di `src/lib/scanMovement.ts`: `scan_in` = masuk event (keluar gudang), `scan_out` = kembali ke gudang. Sebelumnya Warehouse Hub, riwayat barang, Timeline, Event Summary, progres Event Layout dan panel barang membacanya terbalik, sehingga barang telat tidak pernah muncul.
- Stock Opname: crash saat "Start Counting" (hook setelah early return), hanya 86-100 barang pertama yang tampil, dan kolom kosong terkirim sebagai 0.
- Event Detail: scan box, batas stok keranjang, checkout gagal sebagian, qty di bawah jumlah ter-scan, cek stok gagal, peringatan bentrok (load-in dan bulan tengah).
- Form: stok bulat >= 0, qty pindah gudang bulat, tanggal event tidak setelah tanggal selesai.
- File: `scanMovement.ts` (baru), `warehouseHub.ts`, `itemHistory.ts`, `eventTimeline.ts`, `fetchAllPages.ts`, `itemPanelData.ts`, `useGetEventCalendar.ts`, `EventDetailPage`, `EventPage`, `EventReportPage`, `StockOpnamePage`, `WarehouseInventoryPage`, `WarehouseHubPage`, `HubMonitor`, `ItemHistoryDrawer`, `EventLayoutPanel`, `EventLifecycleModal`, `EventBorrowItemModal`, `TextInput`, locales, `tests/scanMovement.test.cjs`.
- Dua tes lama di `logicAudit.test.cjs` mengunci arah scan yang terbalik; datanya dikoreksi.

## 2026-12-23 — Perbaiki tampilan foto kedua layout

- Event Layout dan Warehouse Layout sekarang menggunakan `getPhotoUrl` pada thumbnail, lightbox, foto barang lampiran dan background; thumbnail daftar gudang juga memakai helper yang sama.
- Sebelumnya URL/path mentah BE dapat menghasilkan foto rusak. Sekarang storage lama dan path relatif mengikuti pemetaan storage existing. Preview `blob:` / data gambar lokal tetap berfungsi.
- Perubahan hanya URL tampilan; endpoint, payload save, ID dan URL asli foto BE tetap dipertahankan. TypeScript/build serta 113 tes lulus; lint tetap baseline.


## 2026-12-23 — Project Finance + Warehouse Layout terintegrasi pada staging

- Memindahkan integrasi dari commit `9d2b816` ke branch yang diminta pengguna: **staging**. Semua integrasi BE existing tetap dipertahankan.
- Overview Project Finance kini memakai total server, filter/search/sort/pagination dan CSV seluruh hasil. Mutation Finance event existing memperbarui cache overview; endpoint/payload lama tidak berubah.
- Warehouse Layout memakai list/detail/katalog/foto dan snapshot versioned. Primary placement rak/slot, lampiran barang, caption, background, conflict/retry, serta cleanup foto tersedia. Foto Event Layout existing tetap berfungsi.
- Validasi: TypeScript/build lulus; 110/110 tes lulus; lint tetap baseline 12 error + 1 warning. Import geometri tidak membawa referensi barang/foto lintas gudang. Ringkasan dan batas pengujian: `docs/integration-project-finance-warehouse-layout.md`.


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

## 2026-12-10 — Integrasi Checklist Settings

- GET dan PUT `/v1/event-checklist-settings` memakai hook terpisah, interface response, serta mapper 17 field sesuai Swagger. Nilai `false`, enum, dan batas foto 1–20 divalidasi.
- Pengaturan memakai server dan cache React Query per user; Save memperbarui cache lalu refetch. Discard mengembalikan data server; Reset hanya mengubah draft sampai Save. Draft dipertahankan jika gagal.
- Daftar penerima e-mail berasal dari response BE. Halaman memiliki loading, retry, dan form terkunci selama Save. Konsumen checklist memakai hook settings yang sama.
- **Masih preview:** tugas/template/sign-off checklist dan aksi pengiriman e-mail dari tugas. Data settings browser lama tidak dimigrasikan otomatis.
- Validasi: TypeScript, build, dan 6 tes integrasi lulus. Lint masih menghasilkan baseline 12 error dan 1 warning pada file lain. Belum diuji dengan request tenant terautentikasi atau browser visual.

## 2026-12-08 — Requirement API Checklist Settings

- Menambahkan spesifikasi berbahasa Indonesia berdasarkan UI Checklist Settings dan kontrak DTO existing: [api-requirement-checklist-settings.md](api-requirement-checklist-settings.md).
- Mendefinisikan konfigurasi singleton per tenant, GET/PUT, payload/default, response realistis, penerima e-mail dari admin tenant, aturan validasi, dan perilaku Save/Discard/Reset.
- Tidak mengubah UI, hook, atau integrasi API. Pemeriksaan: konsistensi field/default dan JSON contoh, serta diff whitespace.

## 2026-12-07 — Integrasi Event Layout

- Panel Layout memuat plan dari API, menyimpan seluruh space dan geometri, serta menghapus plan melalui backend.
- Assignment memakai ID baris barang event; banyak foto dapat di-upload per objek dan sebagai background, lalu dipakai kembali melalui ID/URL dari server.
- Save dilindungi versi revisi; draft tetap tersedia bila gagal. Editor dinonaktifkan sementara upload/save agar request tidak menimpa edit baru. Foto terlepas dihapus setelah Save; Cancel mempertahankan foto plan tersimpan.
- Loading/error/retry menggantikan tampilan preview. Data lokal lama tidak dimigrasikan; editor Warehouse Layout tetap lokal.
- TypeScript, build, dan tes adapter/attachment/layout lolos; belum ada pengujian langsung ke staging.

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

## 2026-12-01 — Layouts match the real world + photo / item attachments
- Who: Claude. Why: owner asked to make Warehouse Layout and Event Layout realistic (research in `docs/layout-research-2026-12-01.md`) and, as extra scope, to attach photos and needed items to spots on both maps.
- New pure modules: `src/lib/layoutStandards.ts` (aisle minimum per equipment, rack presets, facing-gap check, location codes + CSV, table presets, 1.5 m table clearance, capacity per m², exits needed), `src/lib/layoutAttachments.ts` (attachment model, normalise / migrate, totals, over-attached, unplaced booked lines), `src/lib/layoutImages.ts` (compress ≤ 1280 px JPEG 0.75, IndexedDB `emi-layout-images`).
- Model: `Shape.attach?`, new kind `pin`, `Layout.equipment?`, `Layout.locZone?` — all optional, old data loads unchanged; stored layouts are normalised on load and on import. Keys unchanged (`emi.whLayout.v1`, `emi.eventLayout.v2`).
- Warehouse: `validate` gains `tightAisle`; `narrowAisle` now uses the equipment minimum (was fixed 2 m). Template bulk lanes moved apart. Editor: rack presets, equipment + location prefix, Location list (CSV), pin, attach panel, over-stock list. Hub map: read-only attach panel, bottom sheet on phones.
- Event: table presets (`TableSpec.length` for banquet tables), real sizes in templates (Ø1.8 / Ø1.5 m) + emergency/side exits, checks `tightTables`, `fewExits`, `crowded`, capacity in the status bar, buffet / photo booth / pin elements, attach panel, "Not on the map yet" list.
- Tests: `tests/layoutStandards.test.cjs` (9), `tests/layoutAttachments.test.cjs` (6). Checks: tsc 0, build OK, lint 12/1 (unchanged), tests 77/77.
- API: none called new; item search uses data already loaded by GETs (`/v1/barang-gudang/gudang/{id}` via the hub, event lines via the existing event-item GET). Butuh API: F-20.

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

## 2026-11-27 — PRD refresh

PRD-2026-11-27 (replaces 23 Nov), in-app /prd sections, hand-off "Start here".

---

## 2026-11-27 — Landing page

Public marketing page at /welcome (EN/ID). See ai-handoff.md.

---

## 2026-11-27 — Event timeline, Event Agenda, report timeline

Agenda per event (list + calendar), cross-event agenda menu, two-lane timeline in the event report. Preview (F-17).

---

## 2026-11-27 — Item history line

Warehouse Inventory → History per item (events, counts, changes). Built from existing APIs; backend endpoint requested.

---

## 2026-11-27 — Warehouse Layout menu

Floor plans moved out of Warehouse Hub into their own menu. See ai-handoff.md.

---

## 2026-11-27 — Warehouse Hub tidy-up

One header, work lists first, charts after, compact lists. Page height −54% on desktop. See ai-handoff.md.

---

## 2026-11-27 — Layout polish, empty warehouse, backend notes

See ai-handoff.md and the new docs/backend-notes.md.

---

## 2026-11-27 — Event layout v2

Several spaces per event, round/free-form/rotated shapes, venue outlines, table arrangements. See ai-handoff.md.

---

## 2026-11-27 — Event layout map

Layout tab in every Event Detail: venue plan with areas, items, setup/return progress, load-in route. Preview (§17).

---

## 2026-11-27 — Layout editor v2

Slots, aisle-aware routes, validation, row generator, multi-select, floor photo, import/export. See ai-handoff.md.

---

## 2026-11-27 — Warehouse layout editor + floor map (preview)

Layout setup per warehouse and a live floor map in Warehouse Hub. Layouts stored in the browser until API §16.

---

## 2026-11-27 — Warehouse Hub live monitor

Monitoring dashboard with motion on top of Warehouse Hub; label warehouses kept apart. See ai-handoff.md.

---

## 2026-11-27 — Table sort state, rows per page, double buttons, Inventory table

See ai-handoff.md for files and checks.

---

## 2026-11-27 — Fix 404 on Warehouse Hub, Finance, AI Tools

Routes were in the superadmin block after the merge; moved back to the tenant block.

---

## 2026-11-27 — Merge from staging

FE dev versions kept for error page, 404 page and session-expired redirect; ours removed. See ai-handoff.md.

---

## 2026-11-26 — UX review fixes outside Event

Not-found page, page error boundary, session-expired redirect, pagination NaN fix, Event Report date fallback, lazy
inventory photos. See ai-handoff.md for files; backend items in api-backlog §15.

---

## Context every dev should know

- **No backend.** Everything is a static React SPA (Vite, plain JSX, no TypeScript).
  All "data" lives in `src/data/*.js` as exported arrays/consts and is seeded into
  `useState` on each page. Refreshing the browser resets any in-session edits —
  this is expected, not a bug.
- **Mock "today".** `src/data/events.js` exports `TODAY = new Date('2026-04-09')`.
  Every days-until / overdue / recency calculation across the app (Dashboard,
  Item Loan, Event countdowns) is computed against this constant, **not** the real
  system clock. If dates in the UI look "wrong", check this constant first.
- **Styling.** Plain CSS with custom properties in `src/style.css` — no Tailwind/CSS
  framework. The superadmin panel reuses the same variable *names* but overrides
  their values inside a `.sa-theme` scope for its dark theme.
- **Two separate apps in one router.** Tenant-facing pages (`/dashboard`, `/event`,
  `/inventory`, …) and the **SaaS Owner ("superadmin") panel** (`/superadmin/*`) live
  side by side in `App.jsx`. The superadmin panel has its own mock, localStorage-based
  auth (`src/lib/superAdminAuth.js`) — there is no real backend/session behind it.
  - Login: `/superadmin/login`
  - Demo credentials: `owner@emi-saas.com` / `Owner@123`
  - Discoverable in the tenant UI via the small **"Owner Panel"** link in the sidebar
    footer (added in Round 2 below) — before that it was only reachable by typing
    the URL directly.
- **Dev server port:** 3100 (`vite.config.js` → `server.port`, `strictPort: true`).
  Also configured in `.claude/launch.json` for the in-editor preview browser.
- **Reusable pieces worth knowing about:** `Modal.jsx` (size presets `md`→`4xl`),
  `Stepper.jsx` (event-level status stepper), `Pagination.jsx`, `SortTh.jsx`,
  `GlobalSearch.jsx`, `RequireAuth.jsx`.

---

# 2026-11-26 — New menus: Warehouse Hub and Project Finance (preview)

- **Warehouse Hub (`/warehouse-hub`, sidebar "Warehouse Hub" / "Gudang"):** a task-first page; the old warehouse menus are
  unchanged. Pick a warehouse (or all physical ones): action cards (out of stock, low stock, returns overdue, open stock
  counts), "Out & back" for today/tomorrow or 14 days with a pick list per event (derived from event dates and event lines),
  "Stock to fix" with other warehouses that hold the item and a one-click "Move here", warehouse cards (virtual
  warehouses last), and "Data to tidy" (duplicate names, empty warehouses). Guided "Move stock" (existing moving-order API,
  qty capped at the source stock).
- **Project Finance (`/finance`, admins) + Event Detail → Finance tab (preview):** contract value and client, real vendor costs
  (rentals, outsource) plus manual costs, margin, payment schedule (DP %, final payment H-x, VAT 11%), payments, extra
  charges (broken / lost / late) invoiced together, invoice print/PDF, overview with receivables and overdue. Stored per
  browser until the finance API exists (`docs/api-backlog.md` §14).
- **Files:** new `src/lib/warehouseHub.ts`, `src/pages/WarehouseHubPage.tsx`, `src/components/warehouse/MoveStockModal.tsx`,
  `src/warehouseHub.css`, `src/lib/financeStore.ts`, `src/components/finance/EventFinancePanel.tsx`, `src/pages/FinancePage.tsx`,
  `src/finance.css`; changed `src/App.tsx`, `src/components/Sidebar.tsx`, `src/pages/EventDetailPage.tsx`, translations
  (`whHub.*`, `fin.*`, navigation).

---

# 2026-11-24 — 3 Star Protection v3 (second review)

- **Risks need proof:** marking a *Risk* as Done asks "What was done?" (e.g. "Genset 5 kVA booked with Vendor X");
  the star tile shows how many items the team confirmed manually ("1 confirmed by the team").
- **No stale ticks:** a handled suggestion reopens when its facts change (e.g. guests 200 → 260 makes "110 chairs
  short"), with "Reopened: the details changed after it was handled."
- **Act on shortages:** chairs / tables short and stock clashes offer "Rent the shortfall", which opens Rent Item
  (only when the stage allows rentals).
- **No duplicate AI tasks:** tasks remember their AI key, so adding again (also after switching language) only adds
  missing tasks.
- **Card stars show when they were checked** (tooltip "checked 24 Nov").
- **Files:** `src/lib/threeStar.ts`, `src/components/ai/ThreeStarPanel.tsx`, `src/pages/EventDetailPage.tsx`,
  `src/pages/EventPage.tsx`, `src/threeStar.css`, translations.

---

# 2026-11-24 — 3 Star Protection v2 (after the UX review)

- **Fair stars:** suggestions marked *Done* or *Not relevant* no longer count against the stars, so a team can reach
  3 stars. *Not relevant* asks for a short reason; handled items show who handled them, when and why.
- **Brief first:** a new event opens the 3 Star tab in setup mode (no score yet, brief form on top,
  "Save and analyze", or "Skip, show suggestions"). The tab badge says "Set up" until a brief exists.
- **No overdue AI tasks:** AI checklist due dates are never before today.
- **Less noise:** suggestions about the same item are grouped ("Meja Bulat Kaca · 4 notes"); the top 5 show, the rest
  behind "Show N more". Severity "Check" renamed "Confirm" / "Perlu dipastikan".
- **Actionable:** "Show in items" opens the Items tab filtered to that item; material suggestions list alternatives in
  stock from the inventory (e.g. wooden items) with links to the item.
- **Honest updates:** the fake "Analyze again" button is gone; the panel says "Updates automatically".
- **Visible outside the event:** star badge on event cards (last score) and a "Below 3 stars (n)" quick filter on the
  Events list; on phones the Event Detail tabs wrap so the 3 Star tab is visible.
- **Brief in the event form:** New / Edit Event has an optional "Brief for the AI" section; for a new event the brief is
  attached when the event is first opened.
- **Settings:** shows what the numbers mean ("too tight below N days with this strictness"); members see who can turn
  the feature on.
- **Files:** `src/lib/threeStar.ts`, `src/components/ai/ThreeStarPanel.tsx`, new `src/components/ai/BriefFields.tsx`,
  `src/pages/EventDetailPage.tsx`, `src/pages/EventPage.tsx`, `src/pages/ThreeStarSettingsPage.tsx`, `src/threeStar.css`,
  translations.

---

# 2026-11-24 — AI Tools hub + 3 Star Protection (preview on mock AI)

- **Sidebar:** AI Tools is now a highlighted card (not a plain group) linking to the new **AI Tools hub** (`/ai-tools`)
  with 3 Star Protection and Material Analyzer.
- **3 Star Protection settings** (`/ai/three-star`): explains the three stars, master On/Off, checks per star,
  strictness, minimum prep days, setup hours, checklist suggestion, who sees the tab, example suggestions.
- **Event Detail → 3 Star tab:** star score in the tab; hero with stars and per-star status; suggestions with Risk /
  Check / Tip (e.g. "Meja Bulat Kaca on grass may wobble", "50 chairs short for 200 guests", "Only 9 days to
  prepare", "Lights need power"); Done / Not relevant; an AI checklist that adds tasks (with photo/report
  requirements and due dates) to the Event Checklist group "3 Star · AI"; a structured **Event brief** form.
- **Mock:** `src/lib/threeStar.ts` (rule engine + small item knowledge base), stored per browser. Contract for the
  real AI: `src/hooks/api/threeStarContract.ts`; API needs in `docs/api-backlog.md` §12.
- **Files:** new `src/lib/threeStar.ts`, `src/components/ai/ThreeStarPanel.tsx`, `src/pages/AiToolsPage.tsx`,
  `src/pages/ThreeStarSettingsPage.tsx`, `src/threeStar.css`, `src/hooks/api/threeStarContract.ts`; changed
  `src/components/Sidebar.tsx`, `src/App.tsx`, `src/pages/EventDetailPage.tsx`, translations (`aiTools.*`, `threeStar.*`).

---

# 2026-11-24 — Inventory is lent to events: rental availability hints in Add Items

- **Business knowledge (owner):** items go out to an event and come back to the warehouse; a return adds stock
  again. Availability therefore depends on dates, and stock checks must predict when running events return items.
  Recorded in `docs/prd/PRD-2026-11-23.md` §1b.
- **Add Items (A and B):** a note says the stock is what is on the shelf now and that items at other events come back
  when returned; items that clash with other events on this event's dates get an orange pill
  "Clash 24 Dec–26 Dec: short 40 · Other event" (data from the Event Calendar clash report, no new API).
- **Needs API:** a real "available for these dates" number and date-based checks when adding items
  (`docs/api-backlog.md` §11).
- **Files:** `src/pages/EventDetailPage.tsx`, `src/hooks/api/useGetEventCalendar.ts`, `src/eventUpgrade.css`,
  `src/locales/{en,id}/translation.json` (`rentalAvail.*`), docs.

---

# 2026-11-23 — PRD updated to the current product

- New `docs/prd/PRD-2026-11-23.md`: the product as it is now (platform on the real API, navigation, Events list,
  Event Detail A/B, Add Items A/B, Event History, Event Checklist groups model, calendar, A/B process) with
  [RULE] / [ASSUMPTION] / [QUESTION] / [PREVIEW] / [NEEDS API] marks and a table of open owner decisions.
- `docs/prd/event-checklist.md`: Round 3 (groups, assignees, proof on tick, admin e-mail, untick history) replaces the
  stage model; Rounds 1–2 kept as history.
- `docs/prd/PRD-TECHNICAL-SYSTEM-SCHEMA.md`: status banner (what is outdated since the move to the real API), notes for
  Event History and a new §3.21 Event Checklist.
- Docs only: no code, UI or API change.

---

# 2026-11-23 — Event Checklist v2: free groups, assign to users, photo/report proof, admin e-mail, untick history, filter

Owner request; applies on the **Event Checklist** page and in **Event Detail → Event Checklist** (same panel).
Still a **preview**: data stays in the browser, e-mails are not sent (the backend list is in `docs/api-backlog.md`).

- **Groups instead of stages:** tasks live in free groups (add, rename inline, move ↑ ↓, delete with Undo).
  New events get a copy of the **template groups** (Templates tab, same tools). The "Current stage / All stages"
  switch and the stage gate setting are gone; the event's stage still shows as a pill in the event list.
- **Assign:** a task can be assigned to a user from the tenant's user list (`/v1/get-all-user`), when adding
  the task (*Options*) or in the task drawer. Rows show the person (or *Unassigned*). Filters *Assigned to me*
  (panel) and *Only events with tasks for me* (event list); event cards show "N for me".
- **Proof when ticking:** each task (and template task) can need a **photo** and/or a **report**. Ticking such
  a task opens *Complete task* (upload photo(s), write the report); *Mark as done* refuses until they are
  filled. Tasks without requirements are ticked straight away. Requirements can be changed in the drawer.
- **E-mail to admins:** new setting *Notifications → E-mail admins when a task is ticked* (every task or required
  only). Preview: a toast says how many admins would get it, the task history logs it, and Checklist Settings
  lists the last e-mails that would be sent (recipients = admins with an e-mail in the user list).
- **Untick:** allowed; photos and report are kept; history records "unticked the task (was Done)".
  The drawer history notes that every change is recorded.
- **Filter:** All / Not done / Done with counts (plus *Assigned to me*).
- **Preview data reset:** new storage key `emi.checklist.v2`; v1 data (by stage) is no longer read.
- **Docs:** new `docs/api-backlog.md` (every API the backend still has to build) and `docs/ui-changes.md`
  (UI map per screen + UI change log), both requested by the owner.
- **Files:** `src/data/eventChecklistMock.ts`, `src/lib/checklistStore.ts`, `src/lib/checklistSettings.ts`,
  `src/lib/tenantUser.ts` (`currentUserId`), `src/components/checklist/EventChecklistPanel.tsx`,
  `ChecklistItemDrawer.tsx`, new `CompleteTaskModal.tsx`, new `useChecklistUsers.ts`,
  `src/pages/EventChecklistPage.tsx`, `EventChecklistSettingsPage.tsx`, `EventDetailPage.tsx`,
  `src/hooks/api/eventChecklistContract.ts`, `src/eventChecklist.css`, `src/locales/{en,id}/translation.json`.

---

# 2026-11-23 — Add Items: A/B switch + version B, stock tabs, default warehouse; responsive pass

- **A/B switcher has two rows now:** *Event Detail A|B* and *Add Items A|B*, switched independently
  (admins only, on Event Detail). Its default spot moved to the bottom-left so it no longer covers
  *Save to Event*; it can still be dragged anywhere.
- **Add Items from Inventory — both versions:**
  - Tabs **Available (n)** / **Out of Stock (n)** under the search; *Available* is open by default. The counts
    cover the items loaded so far (a "+" means more pages exist); more pages load automatically while a tab
    shows few rows, and a **Load more items** button is at the bottom.
  - **A warehouse is always pre-selected**: the one with the most stock for that item (was: the first one in
    the list). An item that is in no warehouse says "Not in any warehouse" instead of an empty dropdown.
- **Add Items — version B:** one clean row per item (photo · name, SKU · category, warehouse · stock number
  in green/orange/red · − qty + stepper · Add). Rows already in the cart show "3 in cart". Out-of-stock rows
  offer **Rent Item** / **Request Production** (when the stage allows them; the picker closes and the cart is
  kept). Cart panel shows the total pcs and a warning when items still need an area. On phones: a
  *Browse inventory | Cart (n)* switch instead of two stacked panels.
- **Responsive pass:** all 34 main pages checked at 390 px and 768 px for sideways scrolling (none).
  Fixed on phones: Events tab labels no longer break into 2–3 lines (the tab bar scrolls); Event Detail
  (A) ownership + Check use the full row, the stage chips and the cards/list toggle share one row, and the
  Items / Event Checklist tab labels stay on one line.
- **Files:** `src/lib/uiVariant.ts` (scopes), `src/components/VariantSwitcher.tsx`, `src/components/Layout.tsx`,
  `src/pages/EventDetailPage.tsx`, `src/pages/EventPage.tsx`, `src/edLayoutB.css`, `src/eventUpgrade.css`,
  `src/sourceResponsive.css`, `src/locales/{en,id}/translation.json` (`addItemsB.*`).

---

# 2026-11-23 — Event Detail B v3, Events tab remembered, safer delete, Event History (preview)

- **Event Detail layout B v3** (owner: "fresher, better UX; layout may change"). Version A is unchanged.
  - **Hero card:** breadcrumb, event name + status, **date range · venue · PIC · event code** (A did not show
    these), and a "Current stage" panel with the stage menu, a progress bar and the next action
    (Next / Start Checking / For Return) on the right. Under it a one-line hint: green "All set at this stage.
    Next: …" or orange "N item(s) still need scanning before moving to …".
  - **Stat tiles:** Items · Scanned in (or Checked during inventory checking) · Scanned out · Event Checklist,
    with small progress bars. Items and Checklist tiles switch to their tab.
  - **Work area:** Items / Event Checklist tabs, search + one Filter button + cards/list toggle, chips only for
    stages with items, item cards with a bigger photo and one row of status pills. Header actions are
    *Add Item* and *⋯* (Outsource, Rent, Request Production, Files, History, Summary, Rentals, …, Print…).
- **Events list remembers its tab:** the tab is kept in the URL (`/event?tab=on-going`) and in the browser
  tab's session, so *Back to Events*, the browser back button and the sidebar link return to the same tab.
- **Delete event:** if the event has items (`total_items` > 0, or the count is unknown) the user must type the
  event name (not case-sensitive) before *Delete* is enabled; an event with 0 items keeps the simple confirm.
- **Event History (preview, dummy data):** the History icon on event cards/rows (it had no action) and a new
  *History* entry in the Event Detail ⋯ menu open `/event-history?id=<event>`: a timeline grouped by day
  (event edits with before → after, stage moves, items, scans, files, checklist), search and type filters.
  The entries are **generated sample data** with a "Preview · dummy data" badge; the real log needs the
  backend (see `docs/api-impact-log.md`, "Needs API").
- **Files:** new `src/pages/EventHistoryPage.tsx`, `src/data/eventHistoryMock.ts`,
  `src/hooks/api/eventHistoryContract.ts`, `src/eventHistory.css`; changed `src/pages/EventDetailPage.tsx`,
  `src/pages/EventPage.tsx`, `src/App.tsx`, `src/edLayoutB.css`, `src/eventUpgrade.css`,
  `src/locales/{en,id}/translation.json` (`edB.*`, `eventDelete.*`, `eventHistory.*`).

---

# 2026-11-22 — Event Detail layout B + floating A/B switcher

- **What:** a second, calmer layout ("B") for **Event Detail**, and a floating **A / B switcher** so the owner
  can compare both on real data. A stays exactly as before and is the default.
- **Switcher:** small dark pill (bottom right) with *Event Detail · A | B* and ×. Drag it by the grip
  anywhere; the position is remembered. × hides it; open any page with `?ab=1` to bring it back.
  Shown only to **tenant admins** and only on `/event-detail`. The chosen version is per browser
  (localStorage), not per account.
- **Layout B v2 (same features, much less on screen)** — the owner found the first B still too busy:
  - Header: only **Add Item** and **⋯**. Outsource Item, Rent Item, Request Production and Files (with count)
    are the first group of the ⋯ menu, above Summary, Rentals, Group Items, Bulk Assign Ownership, Print….
  - Stage: one quiet row — stage name ▾ · "Step 3 of 10", one thin continuous progress bar, *Next* on the right.
  - Items / Event Checklist as underline tabs.
  - Toolbar: keyword search, one **Filter** button (Area + Ownership in a small popover, applied immediately,
    with *Clear* and *Refresh items*; the button shows how many filters are on) and the cards/list toggle.
  - Stage chips: only stages that have items; the row is hidden when only *All* would show. The
    "N item(s) with status … in area …" sentence is hidden (the chip and tab counts say the same).
  - Item card: one line of small status pills (Checking · Scan In · Scan Out; green ✓ when done, scan time
    as tooltip) instead of three rows; the PIC line only when there is a PIC; shorter image.
  - Works in dark mode and on phones.
- **Not changed:** data, actions, modals, permissions and API calls are the same in A and B.
- **Files:** new `src/lib/uiVariant.ts`, `src/components/VariantSwitcher.tsx`, `src/edLayoutB.css`;
  changed `src/pages/EventDetailPage.tsx`, `src/components/Layout.tsx`, `src/main.jsx`,
  `src/locales/{en,id}/translation.json` (`edB.*`, `abSwitcher.*`).

---

# 2026-11-22 — Event Detail menu + print chooser, Item details drawer, PIC from users, assistant hidden

- **"⋯" menu (Event Detail):** every entry has an icon and fits on one line; grouped with thin separators
  (Summary, Rentals | Group Items, Bulk Assign Ownership, Cross Check | Print…). *Print Plan* and *Print*
  are now one **Print…** entry that opens a small chooser: *Print Plan* (packing list) or *This page*.
  *Request Production* in the header got an icon like the other buttons; header labels stay on one line.
- **Item details drawer:** compact header (small photo, name, SKU · category, badges), a Qty / Status /
  Ownership strip, *Location* (area, sub area, warehouse, PIC), *Progress* (Checking, Scan In, Scan Out as
  ✓/○ chips with the scan time as tooltip), and the note only when there is one (the empty orange "—"
  box is gone). Footer: **Remove** and **Go to item detail** (opens `/inventory-detail?id=<item>`).
  *Modify item*, *Report broken item*, *Create production* and *Scan* moved into the footer's **⋯** menu,
  because the drawer is the only place for them.
- **PIC (New / Edit Event):** chosen from the tenant's users (`/v1/get-all-user`, searchable). Saved as the
  user's name in the same `PIC` field, so the API is unchanged; an older PIC that is not a user stays
  selectable ("not a user"). If the user list cannot load, PIC falls back to free text.
- **EMI Assistant** chatbot is hidden (`SHOW_ASSISTANT = false` in `Layout.tsx`).
- **Not done, waiting for a decision:** rich text for Description / Note (see api-impact-log).
- **Files:** `src/pages/EventDetailPage.tsx`, `src/pages/EventPage.tsx`, `src/components/Layout.tsx`,
  `src/eventUpgrade.css`, `src/locales/{en,id}/translation.json` (`eventForm.*`, `eventDetailMenu.*`, `itemDrawer.*`).

---

# 2026-11-22 — Event list: clickable cards, Overdue chip, instant tooltips; Events open by default

- **Sidebar:** the *Events* group is open by default (until the user folds it), even when the current
  page is in another group.
- **Clickable cards:** an event card (grid) or event row (Ready for Checking, Returned & Completed,
  Transferred, past list) opens Event Detail when clicked anywhere; the icons keep their own action.
  Keyboard: Tab to the card, Enter or Space.
- **Overdue chip:** a card whose **finish date** has passed showed a negative countdown ("-1128d away").
  It now shows **Overdue · N d** (red; tooltip "Ended on 10 Nov 2023 but not closed yet"); an event that
  started but has not finished shows **In progress**. The event still sits in its current tab: moving it
  to an *Overdue* tab needs the backend (see `docs/api-impact-log.md`, "Needs API").
- **Tooltips:** card and row icons (Detail / Cart, Summary, Edit, Delete, History, item count) show an
  instant styled tooltip on hover and keyboard focus, instead of the slow browser tooltip. The Edit icon of
  a finished event is now `aria-disabled` (was `disabled`, which blocked its tooltip); clicking it still
  shows "This event has ended and can no longer be edited."
- Event cards no longer use `overflow: hidden` (it clipped tooltips); the cover photo rounds its own corners.
- **Files:** `src/pages/EventPage.tsx` (`cardOpenProps`, `EventDateChip`, `daysSinceEnd`, tooltips),
  `src/eventUpgrade.css` (`.event-card-link`, `.event-chip-*`, `[data-tip]`), `src/components/Sidebar.tsx`
  (`DEFAULT_OPEN`), `src/locales/{en,id}/translation.json` (`eventCard.*`).
- **Reusable:** `data-tip="text"` (+ `data-tip-align="start|end"`, `data-tip-pos="below"`) works on any element.

---

# 2026-11-22 — Sidebar: foldable groups and nested menus

- **Groups fold:** Events, Inventory, Master Data, Report and System have a chevron and can be folded.
  On a first visit only the group of the current page is open, so the sidebar shows a short list of
  headers instead of 26 links. Each user's open/closed choice is remembered in the browser
  (`localStorage` `emi.sidebar.open.v1`). One-link sections (Home, AI Tools) do not fold.
- **Nested menus:** *Events → Settings* holds Event Settings and Checklist Settings (admins only, as before);
  *Master Data → Vendors* holds Production, Rent and Outsource. A folded parent turns brand-coloured
  when the current page is inside it.
- Opening a page inside a folded group (link, search, back button) opens that group again.
  **Menu search** still works: results show expanded, including nested links; Enter opens the first one.
- Same component for desktop and the phone slide-over; dark mode uses the existing tokens.
- **Files:** `src/components/Sidebar.tsx`, `src/style.css` (foldable/nested block after `.nav-item`),
  `src/locales/{en,id}/translation.json` (`navigation.items.vendors`, `navigation.items.settings`).
- **API:** none. Route/feature gating (`ROUTE_FEATURES`) is unchanged and also applies to nested links.

---

# 2026-11-20 — Event Checklist inside every event (preview on mock data)

- **Event Detail** has a new switch under the stage bar: **Items | Event Checklist**. The Checklist
  view shows that event's checklist (progress, current stage, tasks, photos, notes, sign-off); the
  switch shows progress (e.g. 1/15) and how many required tasks block the stage. Link:
  `/event-detail?id=<id>&view=checklist`. "All checklists" goes back to the overview.
- **Event Checklist menu** stays as the overview, now with the **real events** (upcoming, on-going,
  ready to close, ready for checking) instead of sample events, and an **Open in event** button.
  Both places show the same checklist.
- **Stage templates** now use the **real stages from Event Settings**. The sample tasks are copied
  onto them once (matched by stage name, else by position). A new event gets a copy of the templates
  the first time it is opened.
- **Still a preview (owner approved mock data):** tasks, ticks, photos and sign-offs are saved in
  **this browser only** (`localStorage` `emi.checklist.v1`), not on the server; other users and devices
  do not see them. The badge says so. Backend contract: `src/hooks/api/eventChecklistContract.ts`.
- **Bug fix (Event Detail stage):** when the stage list arrived before the event's own data (cache or a
  faster response), the page picked the first stage ("Created by admin, step 1") and kept it, so the
  stage bar and *Next* could be wrong. It now waits for the event data. No API change.
- **Files:** `src/lib/checklistStore.ts` (shared store), `src/components/checklist/EventChecklistPanel.tsx`
  (one event's checklist), `src/pages/EventChecklistPage.tsx` (overview, real events/stages),
  `src/pages/EventDetailPage.tsx` (switch, checklist view, stage fix), `src/eventChecklist.css`,
  `src/locales/{en,id}/translation.json` (`eventChecklist.*`).

---

# 2026-11-20 — Event Calendar: search and filters

- **Toolbar** under the intro: a search box (event name, location or clashing item), a **Filter**
  button with the number of active filters, and **Shortages only** (moved here from the header).
- **Filter panel:** Location (multi), Events (multi), Items (multi, only items that clash this month;
  picking items keeps the events that book them) and *Only events with item clashes*.
- Active filters show as removable chips with "Showing N events" and **Clear all**. The calendar
  cells, the four summary cards, the day panel and the clash table all follow the filters.
  Without filters the numbers are the server's, exactly as before. Filters stay when you change month.
- Works on the data the calendar already loads: **no API change.** Filters that would need new API
  data (stage, lifecycle status, PIC, warehouse, item category) were not built; they are listed in
  `docs/api-impact-log.md` as "Needs API".
- **Files:** `src/lib/calendarFilters.ts` (pure filter logic), `src/pages/EventCalendarPage.tsx`,
  `src/style.css` (`.cal-toolbar`, `.cal-active-filters`, `.cal-filter-*`),
  `src/locales/{en,id}/translation.json` (`calendarUi.filter.*`), `tests/calendarFilters.test.cjs`.
- **New team rule** (`CLAUDE.md`): when a request needs the API, the AI stops and asks the owner first,
  and records it in the API impact log.

---

# 2026-11-20 — Event list: cover photos, item count, "Ready for Checking"; dark-mode fixes

- **Event cards** now show the event's **cover photo** (16:9, cropped to fit) when the event has one,
  and the **number of items** next to the cart icon. Events without a photo look as before.
- The lifecycle tab, summary card and badges say **Ready for Checking** (ID: *Siap Diperiksa*)
  instead of "Checking Inventory", matching emi-source and the Event Detail popup. The API status
  value (`checking-inventory`) is unchanged.
- **Dark mode fixes:** event cards, inventory/warehouse cards, the loading overlay, tab chips,
  scan-pending text in Event Detail and the AI Material Analyzer advisories used hard-coded light
  colours and stayed white in dark mode. They now use `var(--dk-…, <original colour>)`: identical
  in light mode, themed in dark mode.
- Ported from emi-source; what was already covered, what still needs the backend (Partial Return,
  partial transfer) and the open API questions: `docs/source-migration-53aaf50.md`.

---

# 2026-11-20 — Light / dark mode for the tenant app

- **Where:** new **Theme** button in the header, between the user name and the language
  switcher. It shows a sun or a moon (what is on screen now) and opens a menu with
  **Light**, **Dark** and **System** (follows the computer/phone; the menu shows
  "now light/dark"). Labels in English and Indonesian.
- **Default is Light**, so nothing changes until a user picks Dark or System.
- The choice is saved **per browser** (`localStorage` key `emi.theme.v1`), not per account,
  and is applied before the page draws (script in `index.html`), so there is no white flash.
  It also syncs between open tabs and follows the OS live while System is selected.
- **Dark colours** are the same as the SaaS Owner panel's dark theme, so both panels match.
  The Owner panel itself is unchanged (it was already dark).
- **Not themed (by design or for later):** the tenant Login page stays light (its colours
  are inline in `Login.tsx`); printed pages and PDFs always stay light.
- **Files:** `src/lib/theme.ts` (store + hook), `src/components/ThemeSwitcher.tsx`,
  `src/components/Layout.tsx`, `src/components/icons.tsx` (sun, moon, monitor),
  `src/theme-dark.css` (dark tokens + fixes for hard-coded colours), `src/main.jsx`,
  `index.html`, `src/style.css` (switcher menu items), `src/locales/{en,id}/translation.json`
  (`theme.*`).
- **For developers:** new CSS should use the tokens (`var(--white)`, `var(--bg)`,
  `var(--text)`, …). A hard-coded light colour stays light in dark mode and needs a fix
  in `src/theme-dark.css`.
- **API:** no change.

---

# 2026-11-20 — Cleaner, more modern sidebar

- No more divider lines between menu groups; spacing separates them.
- Menu items are rounded with softer gray icons; the active page gets a light brand-colored
  background (no thick left border). Hover and keyboard focus are clearer.
- Event Calendar, Event Report and Stock Opname Report now have real icons (they used text
  symbols before).
- The menu search is a soft filled field; the scrollbar only appears on hover.
- Bottom: "Owner Panel" looks like a menu item; version, branch and commit sit in one small card.
- Same look in the SaaS Owner panel (dark) and in the mobile slide-over menu.

---

# 2026-11-20 — Event Checklist v2: photos, statuses, notes, sign-off + Checklist Settings

- **Tap a task** to open its full view: status (To do, Done, N/A, Issue), photos (camera or
  gallery, tap to enlarge), a note, and the full history (who did what, when).
- **Photo proof:** template tasks can require a photo; such a task cannot be marked Done
  without one (the quick checkbox opens the task instead).
- **N/A and Issue** need a note explaining why. Open issues are counted on the event list and
  block the stage sign-off.
- **Stage sign-off:** when required tasks are resolved and no issue is open, a supervisor and/or
  the client signs (name + drawn signature + optional note). The stage is then locked; admins
  can reopen it.
- **New page Events → Checklist Settings** (admins only): turn each feature on or off — photos
  (max per task, camera only), notes, N/A, issues, sign-off (who signs, signature, lock, stage
  gate), due dates, assignees, adding extra tasks, who may delete tasks.
- Still mock data: settings are saved in the browser for now. Backend contract:
  `src/hooks/api/eventChecklistContract.ts`; review and open questions: `docs/prd/event-checklist.md`.

---

# 2026-11-20 — Sidebar shows which branch and commit is running

- Below the version at the bottom of both sidebars (tenant and SaaS Owner, also on
  mobile): the **branch** the build came from and the **last commit** (short hash + date).
  Hover it to see the commit message and author.
- Values are set at build time in `vite.config.js`: on Vercel from `VERCEL_GIT_*`
  variables, locally from `git`. If git history is missing the build date is shown
  ("built …") instead of the commit date.
- Team flow written down in `CLAUDE.md`: before each change, pull `daniel-staging-web`
  and merge any new commits from `main`.

---

# 2026-11-20 — New module: Event Checklist (preview on mock data)

- New menu **Events → Event Checklist** (`/event-checklist`), visible when the plan has
  Event Management.
- **Event checklists tab:** left, every event with its progress, current stage, overdue
  and "blocking" counts (required tasks open in the current stage), plus search and an
  "only events that need attention" filter. Right, the selected event's checklist grouped
  by stage: tick tasks (records who/when), add a task to any stage, delete with Undo.
  Shows the current stage by default; "All stages" shows the whole flow with finished
  stages collapsed. A warning lists open required tasks in the current stage.
  On phones the list and the detail are two screens with an "All events" back button.
- **Stage templates tab:** default tasks per stage (required/optional, due as days from
  the event start, role). New events will get these automatically.
- **Data:** mock only (`src/data/eventChecklistMock.ts`); a "Preview · mock data" badge
  is shown and changes reset on reload. The backend contract is written as comments in
  `src/hooks/api/eventChecklistContract.ts`; the product reasoning is in
  `docs/prd/event-checklist.md`.

---

# 2026-11-20 — Event Settings: redesigned rule guide

- **Button:** the old "What do the rules mean?" control used a class with no CSS, so it
  rendered as a raw browser button. It is now a **Rule guide** button (info icon, chevron,
  active state) next to **New Status** in the page header; on phones both buttons sit on
  one row under the title.
- **Guide panel:** title + one-line explanation, close button, four group cards
  (Scanning, Stock, Items, Requests) with a short hint each. Every rule shows its chip,
  a tag where it matters (*1 stage only* for Cut/Return stock, *Shown when off* for
  No adding/No deleting) and a shorter, plainer description. A footer explains the
  colored dots in the stage bar. Layout: 4 columns → 2 (≤1100px) → 1 (≤640px).
- **Files:** `src/pages/EventStatusPage.tsx`, `src/style.css` (`.es-header*`, `.es-guide*`;
  removed unused `.es-legend`, `.es-legend-row`), `src/locales/{en,id}/translation.json`
  (new `eventSettingsRules.guide.*` keys; existing description keys unchanged because
  the New/Edit Status modal still uses them).
- **API:** no change (see `docs/api-impact-log.md`).
- **New docs for every future change:** `CLAUDE.md` (standing AI rules),
  `docs/ai-handoff.md` (AI hand-off log), `docs/api-impact-log.md` (API impact log),
  `docs/ai-incident-log.md` (AI lapses). This file stays the developer changelog.

---

# 2026-11-20 — App version pinned to the bottom of the sidebar

- The tenant sidebar already rendered `v{version}` from `package.json` (single source of truth; Vite bundles only the `version` field). It now sits at the very bottom: `.sidebar` is a flex column so the footer's `margin-top: auto` works, and the duplicate border/margin on `.sidebar-version` inside `.sidebar-footer` was removed.
- The SaaS Owner sidebar (`SuperAdminSidebar.jsx`) now shows the same version under the "SaaS Owner" label, also pinned to the bottom.
- Both sidebars share one component for desktop and the mobile slide-over, so the version is visible in both. To release a new version, bump `version` in `package.json`.

---

# 2026-11-18 — Sidebar search and responsive Event Settings

- Adapted emi-source commit `687ba556` to the translated, plan-filtered TypeScript sidebar in emi-final. Search matches visible menu/section labels, Enter opens the first result, Escape clears, and `/` focuses the search when the sidebar is visible.
- On phone widths, Event Settings shows rule chips below each status and hides secondary table columns. The Event Detail return flow already uses a responsive lifecycle layout, so its backend-connected behavior was left unchanged.
- The Event Detail scan popup now displays a QR code containing `event_item/{id}/{IN|OUT}`; its type follows the same current-stage scan action as the backend scan request.
- No API calls, backend models, or data sources were replaced.

---

# 2026-11-07 — Outsource vendors and event outsource ordering

- Integrated the dedicated Outsource backend catalogs instead of sharing production or rent vendors: vendor list/detail/create/update/delete use `/v1/outsource-vendors`.
- Added the **Outsource** Master Data menu with Vendors and Outsourced Items tabs, server pagination/search/status filtering, summary cards, vendor detail/history, and item lifecycle actions.
- Replaced the Event Detail outsource placeholder with a real request form using `/v1/events/{eventId}/outsource-item`; it captures an Inventory item, area/sub-area, vendor, dates, unit cost, quantity, and notes.
- Added an **Outsourced** Event Detail tab. `REQUESTED` orders can be cancelled or marked `RECEIVED`; received orders can be marked `COMPLETED`. Event items are refetched after every action because `RECEIVED` creates the event item with Outsource ownership server-side.
- API types and cache keys live in `src/hooks/api/useOutsource.ts`; event UI is split into `EventOutsourceItemModal.tsx` and `EventOutsourceItemsPanel.tsx`.

---

# 2026-11-04 — Adaptive port of emi-source commits from 2 November

- Ported event date/edit rules, restricted Modify Item behavior, quick-add Inventory/vendor flows, and nested modal handling from `b1669d9e` and `545a7488`.
- Added the 2 November product PRD and mobile technical system-schema PRD from `f59524c1`.
- Kept the prototype Outsource module out of runtime until its backend lifecycle contract is available.
- Full implementation/back-end gap notes: [source-migration-2026-11-02.md](source-migration-2026-11-02.md).

## Round 5 — Event Detail: stage tabs, searchable area filter, stepper numbering

**Files:** `src/pages/EventDetailPage.jsx`, `src/components/Stepper.jsx`, `src/style.css`

Three targeted fixes/refinements on top of Round 4's stepper/dropdown work, requested
after reviewing it live:

1. **Area filter is now a searchable combobox with item counts.** The old "All Place"
   dropdown was a plain static list of ~15+ areas with no way to search and no
   indication of how many items were in each. It's now `dropdown-search` (a text
   input pinned to the top of the menu) + `dropdown-list` (scrollable, max-height
   260px) + a count badge (`dropdown-item-count`) per row, computed live from the
   current `items` array. Typing filters the area list by substring match
   (case-insensitive).
   - **Known data quirk found while building this:** a few item records in
     `initialItems` use area names (`RECEPTION`, `PHOTOBOOTH`) that **do not exist**
     in the master area list (`src/data/areas.js` → `initialAreas`). This is a
     pre-existing seed-data inconsistency, not something introduced here — those
     areas simply never show up as selectable options in the dropdown (old or new),
     even though items are tagged with them. If you're asked to "fix filtering by
     RECEPTION", the real fix is adding it to `initialAreas`, not the dropdown code.

2. **Stepper no longer swaps to a checkmark icon on completed steps.** Round 4 had
   completed steps (e.g. "Preparation" after moving to "During Event") render a
   checkmark SVG instead of their number. Product direction was to always show the
   step number regardless of state — only the color/fill (`.stepper-dot.done` /
   `.active`) should change. `Stepper.jsx` now always renders `{idx + 1}`.

3. **New "stage" tracking + tabs to distinguish carried-over vs. newly-added items.**
   This is the biggest change of the three. Every item now has a `stage` field —
   the event status (`Preparation` / `During Event` / `After Event`) that was active
   **at the moment the item was added**:
   - The 12 seed items in `initialItems` are all `stage: 'Preparation'`.
   - `checkout()` (the cart → event-items flow) now stamps new items with
     `stage: eventStatus` (whatever the stepper is currently set to).
   - A new tab row (`.stage-tabs`) sits above the item grid with three options:
     **Semua** (everyone, respects the area/keyword filters only), **Dari Tahap
     Sebelumnya** (items whose `stage` is earlier than the current stepper position),
     and **Baru di "{stage}"** (items added exactly in the current stage). Each tab
     shows a live count.
   - Moving the header stepper (`changeEventStatus()`) automatically resets the tab
     back to "Semua" — otherwise a user could get stuck looking at an empty "Baru"
     tab after advancing the event and be confused about where their items went.
   - This is purely a **viewing/filtering aid**. It does not hide or lock items —
     you can still see everything via "Semua" regardless of what stage the event is
     in now, including items added in a stage *after* the one currently selected
     (an edge case if someone moves the stepper backwards).

---

## Round 4 — SaaS-level Dashboard redesign, Owner Panel access, status-dropdown removal

**Files:** `src/pages/DashboardPage.jsx`, `src/components/Sidebar.jsx`,
`src/pages/EventDetailPage.jsx`, `src/style.css`

Three independent requests landed together:

1. **Owner Panel is now discoverable from the tenant UI.** Added a small
   "Owner Panel" link (shield icon) to the bottom of the sidebar, above the version
   tag, linking to `/superadmin/login`. Previously the only way in was knowing the
   URL. See "Context every dev should know" above for credentials.

2. **Dashboard rebuilt to be "SaaS-level" rather than a plain KPI-and-table page.**
   The old dashboard was 4 KPI cards + 2 charts + 1 table, all inventory/event-only.
   The new one deliberately pulls from **every** data module to act as a connective
   home page:
   - Hero greeting line with a computed one-sentence business insight (next event
     countdown + restock count) and today's date (`TODAY`, not `new Date()`).
   - 6 KPI cards (was 4): Total Events, Inventory SKU, Low Stock, **Sedang Dipinjam**
     and **Peminjaman Terlambat** (new — sourced from `src/data/itemLoans.js`,
     "overdue" = `dueDate < TODAY` and no `returnDate`), and Warehouses. Each card
     has a small delta/trend indicator (`.kpi-delta`) — for the loan/warehouse
     figures these deltas are illustrative dummy text (`+3 bulan ini`, `stabil`,
     etc.), **not** computed from historical snapshots, because no historical data
     exists yet. Don't wire real logic to them without first deciding what
     "previous period" should mean.
   - Quick Actions row: 4 shortcut buttons that just `navigate()` to the page where
     that action's modal lives (`/event`, `/inventory`, `/item-loan`,
     `/warehouse-inventory`). They don't open a modal directly from the dashboard.
   - New "Distribusi Stok per Gudang" horizontal bar chart (top 5 warehouses by
     stock, reusing the existing `.viz-bar-chart` classes) and a new "Aktivitas
     Terbaru" feed (last 5 entries from `src/data/activityLogs.js`, sorted by
     timestamp, with a colored dot per module via `MODULE_DOT` in
     `DashboardPage.jsx`).
   - Kept as-is: Upcoming Events list, Kesehatan Stok stacked bar, Stok per
     Kategori bar chart, Perlu Perhatian table.

3. **Removed the per-item "All Status" dropdown filter in Event Detail.** Item-level
   status filtering (`selectedStatus`, a `<select>` in `.filter-row`) was made
   redundant by the event-level header stepper introduced earlier (see Round 3) —
   the product decision was that *all* status-related filtering should now go
   through that single stepper, not a second independent per-item control.
   - Removed `selectedStatus` state, its `<select>`, and its clause in the
     `filtered` `useMemo`.
   - Removed the now-dead `status` field from `initialItems` and from the object
     `checkout()` builds for new items (it was being set but never read anywhere
     once the dropdown was gone).
   - The summary sentence above the item grid ("`X` pcs item …") now reads off
     `eventStatus` (the stepper's value) instead of the removed dropdown's label.
   - **Note:** Round 5 later reintroduced a *different* per-item field, `stage` —
     don't confuse the two. `status` (removed here) was meant to represent an
     item's current state and duplicated the event-level stepper. `stage` (added in
     Round 5) is a write-once historical marker of *which event stage the item was
     added in*, used only to power the "carried over vs. new" tabs.

---

## Round 3 — Event-level status stepper (corrected from an earlier per-item attempt)

**Files:** `src/pages/EventDetailPage.jsx`, `src/components/Stepper.jsx`, `src/style.css`

Product intent: an event has an overall lifecycle — **Preparation → During Event →
After Event** — and the UI needed a stepper to represent *that*, in the page header,
not per inventory item. An earlier pass had misread the request and built a stepper
on every item card instead; that was reverted:

- Removed per-item stepper, `onStatusChange`, and `updateItemStatus` from `ItemCard`.
- Added page-level `eventStatus` state and a `.event-status-section` block in the
  header (between the action buttons row and the filter row) containing the
  `Stepper` component, driven by `STATUSES = ['Preparation','During Event','After Event']`.
- `Stepper.jsx` renders a row of numbered/labelled dots with connecting lines;
  `done`/`active` styling comes from comparing each step's index to `currentIndex`.

---

## Round 2 — Reporting, Dashboard v1, pricing-as-formula, Item Loan, Stock Opname

**Files:** `src/pages/DashboardPage.jsx` (v1), `src/pages/*` (various new pages),
`src/data/pricingCatalog.js`, `src/lib/pricingCalc.js`, `src/data/itemLoans.js`

Several features landed in this stretch:

- **Report menu** added with **Inventory Report** and **Overview Report** pages.
- **Dashboard menu** added for the first time (dummy-data KPI cards + basic charts;
  later fully redesigned in Round 4 above).
- **Stock Opname** feature added inside the **Warehouse Inventory** page.
- **Item Loan** module added (`src/data/itemLoans.js` + `/item-loan` page) —
  tracks borrower, loan/due/return dates, used later by the Round 4 dashboard KPIs.
- **Pricing changed from manual entry to a formula**, in the SaaS Owner Panel's
  Pricing page: price is now derived from selected Modules + an AI Feature toggle +
  a Storage tier, via `computePlanPrice(plan)` / `planFeatureList(plan)` in
  `src/lib/pricingCalc.js`, reading catalog constants
  (`BASE_PLATFORM_FEE`, `AI_FEATURE_FEE`, `MODULE_CATALOG`, `STORAGE_TIERS`) from
  `src/data/pricingCatalog.js`. Don't let a plan's `price` field be hand-edited
  again without also updating this formula — it will silently drift from what the
  module/storage selection implies.
- **Global Search** (`src/components/GlobalSearch.jsx`) added — searches across
  Events, Inventory, Warehouses, Warehouse Inventory, Areas, Categories, Units, and
  Item Loans, with grouped dropdown results; Event results deep-link to
  `/event-detail?name=...`.
- **Log and Users pages** completed (`src/data/activityLogs.js`, `src/data/users.js`).
- Category/Unit master data extracted from inline consts in `CategoryPage.jsx` /
  `UnitPage.jsx` into shared `src/data/categories.js` / `src/data/units.js` so
  Global Search could reach them.

---

## Round 1 — Inventory Picker + Cart UX, Modal size bug

**Files:** `src/components/Modal.jsx`, `src/pages/EventDetailPage.jsx`

- **Modal size bug fix.** `size="3xl"` / `"4xl"` never visually changed anything
  because the base `.modal` CSS had a hardcoded `width: 460px` that beat the
  `maxWidth` the `size` prop was setting. Fixed by having the `sizeStyles` map set
  `width` directly instead of `maxWidth` — if you add a new size preset, make sure
  it does the same, or it'll silently do nothing at that width.
- **"Tambah Barang dari Inventory" redesigned as a two-panel picker + cart.**
  Originally this was a single-panel modal you had to close and reopen to check
  what you'd already added. It's now a persistent two-panel layout
  (`.inv-pick-split` → `.inv-pick-left` browse list / `.inv-pick-right` cart) so
  users add and review without the modal popping in and out.
- **Cart merge/split-by-warehouse logic.** Adding the same inventory item from the
  *same* warehouse accumulates quantity on one cart line; adding it from a
  *different* warehouse creates a separate cart line. See `addToCart()`'s
  `find(x => x.inventoryId === inv.id && x.warehouse === warehouse)` check.
- **Iterated toolbar layout:** "Tambah Barang" became the single primary button;
  Cart and Packaging became icon-only buttons with a badge count; a "⋮" more-menu
  button was added for future actions; title and the action buttons were aligned
  onto one row (`.event-header-row`). Area assignment was moved out of the cart
  panel and into a bulk-assign step that only appears when trying to check out
  items with no area set (`hasMissingArea`, `applyBulkAssign()`).

---

## How to extend this file

Add new entries at the **top** (right below "Context every dev should know", above
the current newest round), numbered one higher than the current top entry (the next
one after this file's initial version is "Round 6"). Each entry should say **what**
changed, **why** (the product reason, not just "user asked"), which **files** were
touched, and any **gotcha** a future dev would otherwise have to rediscover the hard
way.

## 2026-11-26 — FE fixes

Added role persistence and admin guards, session recovery, mandatory missing-stage selection, safer inventory editing and load/error fallbacks.

## 2026-12-07 — Event Parties

Integrated the Event Detail Parties list and create, update and delete actions with the backend.

## 2026-12-07 — Timeline Event Detail

Integrated list, calendar, agenda CRUD and system milestones with the event timeline API. The global agenda and report remain local previews.


### Event Finance — 7 Desember 2026

Integrasi Event Finance: kontrak, biaya manual dan otomatis, invoice, pembayaran, serta extra charges.

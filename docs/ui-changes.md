# UI changes — map and log

For developers and designers: **what each screen looks like now** (the map, always current) and **what
changed on screen** (the log, newest first: before → after, and why). Code-level details are in
`docs/update-history.md`; API needs in `docs/api-backlog.md`.

Update this file in the same commit as any visible change: new screen, layout, text, colours, components,
navigation, empty / error states.

Conventions: all new text exists in English and Indonesian (`src/locales/{en,id}/translation.json`); colours
come from tokens in `src/style.css` / `src/theme-dark.css`, so light and dark mode both work; phones are
checked at 390 px and tablets at 768 px.

---

## 2026-12-24 — QA inventory + event

- **Warehouse Hub**: "Returns overdue" now shows late events (before: always 0) with the pcs still away; shows "—" and an error with retry when the schedule cannot be loaded (before: 0). Item list columns: "Sent" / "Back".
- **Event Summary**: "Need attention", "Units still out" and the sent/back progress follow the real scan direction.
- **Item history / Timeline / Event Layout progress / item panel**: out and back were swapped; history shows an error with retry instead of "no history".
- **Stock Opname**: counting page opens again and lists every item; a red line explains why Submit is off (empty actual stock, poor condition without a note).
- **Event Detail**: box scan message "1 of 2 scanned. Scan again to finish the rest"; checkout says how many lines were saved; modify item refuses a qty below the scanned units; GROUP events no longer show a false "not scanned back" warning.
- **Event form**: event date cannot be after the finish date. **Warehouse item form**: whole numbers, 0 or more.

## 2026-12-16 — Migrasi empat commit UI dari daniel-staging-web ke staging

- Empat commit 15 Desember (`1d7732b`, `5414b26`, `5af9dfa`, `249cd37`) di-cherry-pick ke staging. Rincian, mapping commit, lokasi UI, dan batas integrasi: [source-migration-2026-12-16.md](source-migration-2026-12-16.md).
- Warehouse picker, panel barang terpadu/History, Add Items B, Event Summary, clash kalender, dan lima alternatif Inventory Detail dipindahkan. **Lima alternatif tetap Preview UI dengan data BE**, bukan data dummy. History memakai agregasi GET existing dan dapat lambat pada pemuatan awal.
- Hook, interface, service, serta integrasi staging Finance/Layout/Timeline/Parties/Checklist Settings dipertahankan. Konflik hanya dokumen log dan kedua riwayat disimpan. Tidak membuat requirement BE baru pada tahap ini.
- Verifikasi migrasi: build dan TypeScript lulus; 100/100 tes lulus. Lint tetap baseline 12 error/1 warning pada file lama yang tidak berubah. Belum diuji visual di browser atau memakai request tenant terautentikasi.

## 2026-12-07 — Event Layout

Sebelum: plan dan foto event tersimpan di browser dengan label Preview. Sesudah: plan dan foto memakai API, dengan loading/retry serta peringatan konflik versi. Save/Cancel menunggu upload selesai; foto tersimpan tetap ada bila edit dibatalkan. UI editor, banyak space, geometri, dan undo/redo dipertahankan. Copy antar event yang bergantung penyimpanan lokal tidak lagi ditampilkan.

## UI map (updated for this migration, 2026-12-16)

### Sidebar and header
- Scan words on warehouse screens (2026-12-24): "sent" = `scan_in`, "back" = `scan_out`; see `src/lib/scanMovement.ts`.
- Sidebar groups fold open/closed (remembered per browser). Events group: Event Calendar, Event,
  Event Checklist, Settings (nested). Footer: Owner Panel link, app version, branch · commit.
- Header: global search, Upgrade, user name · role, light/dark switch, language EN/ID, logout.

### Events (`/event`)
- Tabs: Upcoming / On Going / Ready for Checking / … with counts. The open tab is kept in the URL
  (`?tab=`) and per browser tab, so coming back returns to the same tab. On phones the tab bar scrolls.
- Event cards (cover photo, item count, Overdue chip, tooltips) — the whole card opens the event.
  Icons: History (opens Event History), Edit, Delete.
- Delete: an event with items (or unknown count) asks to **type the event name**; with 0 items a simple confirm.

### Event Detail (`/event-detail?id=`) — A/B test
- **Layout:** plan dari backend, loading/retry, Save/Delete dengan konflik versi, upload banyak foto dan assignment barang event; editor dikunci selama request. Data preview lama tidak dimigrasikan.
- Floating **A/B switcher** (admins only, bottom-left, draggable, × hides it, `?ab=1` brings it back):
  row *Event Detail A|B*. Add Items selalu versi B dan tidak lagi memiliki selector A/B.
- **A (default):** original layout; header buttons Outsource / Rent / Request Production / Files /
  Add Item / ⋯; stage tabs; Items / Event Checklist tabs.
- **B:** hero card (name, status, date range · venue · PIC · code, current stage with next action and a hint),
  stat tiles (Items, Scanned in or Checked, Scanned out, Checklist), Items / Event Checklist tabs, search +
  Filter popover + cards/list toggle. Header: Add Item + ⋯ (Outsource, Rent, Request Production, Files,
  History, Summary, Rentals, Group Items, Bulk Assign Ownership, Cross Check, Print…).
- Item drawer: compact header, Qty/Status/Ownership strip, Location, Progress, Remove / Go to item detail, ⋯.
- **Event Checklist tab:** the same checklist panel as the Event Checklist page (see below).

### Add Items from Inventory (modal in Event Detail) — version B only
- Versi B berlaku untuk semua pengguna; selector Add Items A/B dihapus. API create/refetch, stok, pemilihan gudang, dan validasi existing tetap dipakai.
- Pencarian, kategori, tab Available / Out of Stock, info benturan jadwal, pemilih gudang, kontrol kuantitas, dan cart; pada ponsel ada perpindahan Browse / Cart.

### Warehouse Hub picker
- Panel pencarian nama/kota/ID gudang, jumlah jenis barang, ID untuk nama duplikat, dan label virtual yang dilipat; daftar berasal dari BE existing.

### Item detail and Inventory Detail proposals
- Inventory, Warehouse Inventory, dan Event Inventory memakai panel bersama: Overview / History, angka utama, detail, aktivitas terbaru, dan ID teknis yang dilipat. Data berasal dari BE; History diagregasi dari GET existing.
- `/inventory-detail?id=…&v=1..5`: lima proposal berlabel Preview memakai data BE; halaman existing tetap dapat dibuka tanpa `v`.

### Event Summary list and calendar clashes
- `/event-report`: KPI, lifecycle chips, search/sort, attention flag, progress scan, kartu event, pagination, ekspor CSV, loading/error/empty states. Memakai seluruh halaman event BE existing.
- Item clashes kalender memakai kartu tanpa border kiri, badge Shared/Short, meter stok, serta daftar event dengan kuantitas rata kanan.

### Event History (`/event-history?id=`) — preview, dummy data
- Back to Events, Open event, "Preview · dummy data" badge; search; type chips (All, Event, Stage, Item,
  Scan, File, Checklist) with counts; timeline grouped by day with before → after for edits.

### Event Checklist (`/event-checklist`) — preview, browser only
- Header: title, intro, "Preview · mock data" badge, **Checklist Settings** (admins).
- Tabs: **Event checklists** | **Templates**.
- **Event checklists:** left list of active events (search, "Only events that need attention",
  **"Only events with tasks for me"**; each card: %, date, stage pill, overdue / issues / **required** /
  **"N for me"** badges). Right: the checklist panel. On phones the list and the panel are two steps.
- **Checklist panel** (same on this page and in Event Detail):
  - Summary card: event name, venue, date, "x / y tasks done", progress bar, *Open in event* / *All checklists*.
  - Filter row: **All (n) | Not done (n) | Done (n)** and **Assigned to me**.
  - **Groups** (free sections, numbered in order): name, done count, collapse; tools ↑ ↓ (reorder),
    ✎ rename (inline), 🗑 delete (asks when it has tasks; Undo in the toast). *+ Add group* under the last group.
  - Task row: checkbox, title, tags (Required, **Photo needed**, **Report needed**, N/A, Issue), due date or
    "Done by … · date", **assignee** (initials + name, or *Unassigned*), photo count, report preview, delete.
  - *+ Add a task…* → title + **Options** (Assigned to, Due date, Required, Photo needed, Report needed) + Add.
  - Ticking a task that needs proof opens **Complete task** (photo upload and/or report, both marked *;
    *Mark as done* checks them). Ticking also shows "E-mail to N admins queued (preview: not actually sent)"
    when the setting is on. **Unticking** is allowed and shows "Task unticked. This is recorded in the task history."
  - Group sign-off box at the bottom of each group (name + signature), lock after sign-off, admin can reopen.
  - Task drawer: Status (To do / Done / N/A / Issue), **Assigned to**, **Group** (move), Due date,
    **"Before it can be ticked"** (Required / Photo needed / Report needed), Photos, Report (or Note),
    **History** ("Every change is recorded, including unticking").
- **Templates:** template groups (↑ ↓ ✎ 🗑, *+ Add group*), template tasks with toggles **Photo**,
  **Report**, Required/Optional, due offset; *Add template task* form.

### Checklist Settings (`/event-checklist-settings`, admins)
- Sections: Evidence (photos, notes), Task statuses (N/A, Issue), Group sign-off, Notifications,
  Planning (due dates, assignees), Permissions (add tasks, who can delete).
- GET/PUT persist tenant settings on the server. Notifications show recipients returned by the BE.
- Loading/retry state, form disabled during Save, sticky Save/Discard bar; Reset changes the draft only.
- Task operations remain a browser preview; the page explains that preview actions do not send e-mails.

### AI Tools (`/ai-tools`) and 3 Star Protection (`/ai/three-star`, Event Detail → 3 Star) — preview
- Sidebar: purple "AI Tools" card above System (hub link + 3 Star Protection + Material Analyzer).
- Hub: hero, tool cards with status. Settings: intro with the three stars, master switch, checks, strictness, numbers,
  checklist suggestion, audience, example. Event Detail tab "3 Star ★★☆": hero with stars and tiles, suggestions,
  AI checklist, read context, brief form. Off state explains how to turn it on (admins get a button).

### Event Calendar (`/event-calendar`)
- Month view with search and filters (on the loaded month), clash table.

---

### Warehouse Layout editor (`/warehouse-layout/edit?wh=`) — API connected (updated 2026-12-23)
- Foto objek/lightbox, foto barang, background, dan thumbnail daftar menggunakan `getPhotoUrl`; path relatif/storage lama mengikuti host gambar existing. Preview lokal tetap didukung.
- Server-backed list/map, catalogue, versioned Save/Delete and photo uploads (2 MiB JPEG/PNG/WebP). No preview badge. Conflict/error states preserve the draft and offer explicit reload. JSON import carries geometry only; add items/photos for the target warehouse.
- Toolbar: Select/Pan, Undo/Redo, zoom, floor-plan photo, Export / Import, **Location list (CSV)** (every slot code for shelf labels).
- Left: Add — rack row generator, Rack, **Shelving 1.0 × 0.5 m / Long-span 2.0 × 0.6 m / Pallet rack 2.7 × 1.1 m** presets, Bulk, Aisle, Wall, Column, Entrance/dock, **Photo / note pin**; zones; Layers / Checks tabs (checks include "Aisle too narrow for the equipment").
- Right, nothing selected: Overview KPIs, **Real-world standards** (Equipment in the aisles → aisle minimum; Location prefix with a live example code), "Attached more than available" list, floor size.
- Right, one block selected: properties, rack front view, items in rack/slot, then **Photos (n)** (grid of thumbnails, + Add photos, × remove, click = lightbox with caption, ←/→, Esc) and **Items needed (n)** (search this warehouse's stock, qty field, unit, orange row + text when more than in stock).
- Map: pins are a brand-coloured map pin; blocks with attachments show a small pill "▣ photos ◫ items" at the bottom-left.

### Warehouse Hub map (Warehouse Hub → Floor map)
- Tapping a block shows its detail with × close; blocks/pins with attachments show the read-only Photos / Items panel. On phones (≤ 560 px) the detail is a **bottom sheet**.

### Event Detail → Layout (`/event-detail?id=` → Layout tab) — API connected (updated 2026-12-23)
- URL thumbnail/lightbox, foto barang dan background ditampilkan lewat `getPhotoUrl` yang sama dengan Warehouse Layout; metadata foto asli untuk save tetap dipertahankan.
- View: modes Areas & items / Setup progress / Return progress / Load-in route, search, Print, Edit layout. Right panel (nothing selected): areas in this space, **Not on the map yet (n)** (booked lines with no zone link and not attached, "x of y" when partly attached; friendly text when all placed or no bookings), "Attached more than available".
- Selected block (view): name, seats, items linked by area, **Photos** / **Items needed** read-only; on phones a bottom sheet with a × close.
- Edit: elements now include **Buffet line**, **Photo booth**, **Photo / note pin**; round table 1.8 m, long table 2.4 × 0.75 m; table generator has **Table size** presets (Ø150 cm 8 pax, Ø180 cm 10 pax, banquet 180/240 × 75 cm, cocktail Ø80). Checks add "Tables too close (chairs can't pass)", "Not enough guest exits", "More seats than the floor fits". Status bar adds "1320 m² · fits ~1100 seated / ~2030 standing".

### Project Finance (`/finance`) — API connected (2026-12-23)
- Server KPIs and filter counts, searchable paginated event table, sort field/direction and complete CSV export. Loading/error/retry states; no browser-preview badge on this overview. Event Detail → Finance remains integrated with BE; its mutations invalidate this overview.

## UI change log (newest first)

### 2026-12-23 — Photo URL rendering for Event/Warehouse Layout
- Before: raw BE photo paths could produce broken images. After: shared thumbnails/lightboxes, attached-item images, canvas backgrounds and Warehouse Layout list thumbnails use `getPhotoUrl`; local previews remain intact. API payloads are unchanged.

### 2026-12-23 — Project Finance + Warehouse Layout server integration
- Before: browser finance/layout with Preview badges and local-only saves. After: server overview totals/filter/page/export and shared warehouse layouts with item/photo persistence; failed loads and version conflicts are explicit. Existing BE Event Finance/Layout behavior is preserved. Why: delivered APIs now support collaboration across devices.

### 2026-12-15 — Inventory detail: 5 proposals (preview)
- Current page unchanged; Preview 1–5 bar added on top. `?v=1..5` shows Product page / Dashboard / Tabs / Warehouse focus / Profile + activity. Owner to choose; the rest will be removed.

### 2026-12-15 — Add Items B only; Event Summary list; clash cards
- Add Items: A/B switch removed, B for everyone. Event Summary: table of links → KPI cards, lifecycle chips, event cards with scan progress, attention flag. Calendar clash card: left colour border removed, cleaner pill, meter, per-event list. Why: owner feedback.

### 2026-12-15 — Item detail panel + sticky
- Before: Event Inventory / Inventory / Warehouse Inventory details showed raw fields (Fix event list ID, Barang gudang ID, Is checking…) in a grid; Warehouse Inventory had a separate modal and a separate history drawer. After: one panel everywhere — header with photo/initials and chips, key numbers, scan progress, plain-language details, latest activity, History tab, technical IDs folded. Event Checklist event list (and other sticky panels) now stay in view while scrolling. Why: owner found the old detail unclear and wanted history and consistency.

### 2026-12-15 — Warehouse Hub: warehouse picker
- Before: native dropdown, duplicate names, labels mixed with places. After: searchable picker with city, item count, ID for duplicates, labels folded. Why: owner did not want the old look.

### 2026-12-10 — Checklist Settings via API

- Removed the settings mock badge and local e-mail outbox. Added server recipients, loading/retry, saving state, and an explicit task-preview explanation. Existing sections and Save/Discard/Reset are retained.

### 2026-12-04 — Layout editor full screen; vendor sort & actions
- Event layout editing opens full screen (event page and menu hidden) with a sticky top bar (name, Preview, Cancel, Save); toolbar = tools · undo/redo/history · full-screen toggle · zoom · More (export/import). Venue settings appear in the right panel when nothing is selected.
- Vendor tables: click a column header to sort (↑/↓). Each vendor row: edit icon + ⋯ menu (open, call, WhatsApp, copy phone, see orders, delete).


### 2026-12-04 — RFID admin page
- New Setup → RFID menu (admins only) with tabs Overview, Tags, Readers & gates, Test a read, Settings. Preview badge; orange note that real readers need the backend.


### 2026-12-03 — Owner UX round
- Sidebar: before = Home, Events, Warehouse Hub, Finance, Inventory, Master Data (incl. vendors), Report, AI, System. After = Home, Events, Warehouse, Catalogue, Vendors, Finance, Report, AI Tools, Setup, System (grouped by job).
- Drawers/modals: background no longer scrolls; checklist drawer footer Delete left / Close right; chat bubble hidden while a drawer is open.
- Checklist: task can be reopened after changing status (duplicate drawer bug fixed).
- Event ⋯ menu: Group Items / Bulk Assign Ownership greyed out when there are no items.
- Layout editors: sticky side panels; focus mode hides the menu ("Show menu" to bring it back); new elements placed in free space; History panel with "Go back here".
- Event Detail: new **Parties** tab (cards by role, call / WhatsApp / e-mail, add/edit drawer, empty state).


### 2026-12-03 — Scan per QR Type, delete blocked while booked
- Event Detail (QR Type INDIVIDUAL): an item stays "to scan" and Next stays disabled until every unit is scanned (before: one scan finished the line).
- Events → Delete: an event with booked items that is not finished shows an orange box ("still has booked items — finish it first") with "Open the event"; Delete is disabled. Note: admin password override will come with the API.


### 2026-12-02 — Responsive audit
- Phone forms: 14 px space between stacked rows (New Event dates were touching). All 49 screens and main dialogs checked at 320–1280 px.


### 2026-12-02 — Review
- No visible change. Photos of deleted layout blocks are now cleaned from the browser after 24 h.


### 2026-12-01 — Realistic layouts + photo / item attachments
- Before: aisle warning was a fixed "narrower than 2 m"; racks and tables had made-up sizes (2.2 m round tables); no capacity, exits or table spacing; no way to keep a reference photo or the items a spot needs.
- After: see the three map entries above (presets, standards panel, CSV location list, new checks, capacity line, pins, Photos / Items panels, lightbox, bottom sheet, unplaced list). Templates: ballroom gets an emergency exit, garden a side exit, tables Ø1.8 / Ø1.5 m.
- Why: owner — "match real-world conditions"; attachments so crews see how a spot should look and what goes there. Research: `docs/layout-research-2026-12-01.md`.
- Tokens only (`--brand`, `--orange(-bg)`, `--border`, `--text*`, `--bg`); lightbox overlay is always dark with white text. Checked at 1440 px and 390 px (no horizontal scroll). Dark mode not screenshotted.


### 2026-11-29 — E2E fixes
- Modify item: raising qty above the free warehouse stock shows a red message and does not save.
- For Return dialog: orange warning listing items with units not scanned back ("2 pcs were not scanned back").

### 2026-11-29 — Logic fixes visible on screen
- Finance receivable card: shows "Client overpaid Rp…" instead of a negative receivable.
- Warehouse Hub: "overdue" list no longer shows events whose items are all back.
- Item history: partly returned after the event end shows "late" (was "partial").
- Dates for "today" follow the local clock (before 07:00 WIB they showed yesterday).

### 2026-11-29 — Add Items cart capped at stock
- Before: Add pressed again stacked qty past stock; cart qty accepted any number.
- After: cart qty stops at the warehouse stock with a yellow message suggesting Borrow / Production.
- Why: QA found an event could be booked with more items than the warehouse has.

### 2026-11-28 — QA fixes
- Warehouse Inventory: clicking a row opens the detail drawer (before: nothing). Inventory rows show a hand cursor.
- Import result: after Stop, a third count "not tried (stopped)" with a hint.

### 2026-11-27 — Landing polish
- Before: static headline, formal copy, no image slots.
- After: animated headline, progress bar, auto-hiding nav, casual copy (en/id), dashed placeholder boxes for 3 photos, 6 logos and a testimonial avatar.
- Why: owner wants tidy motion, casual tone and slots to drop real images in.

### 2026-11-27 — Data kit on list pages
- Before: export only on a few pages, no import, rows not clickable on most lists.
- After: above each list table a small bar (Sort by · Import · Export). Export menu: Excel / CSV, tells when only part of the list is loaded. Import opens a dialog: template → choose/paste file → preview with ✓ or reason per row → run with progress/stop → result + failed-rows file. Clicking a row opens a right-side detail drawer (main fields, related, system fields, link to full page).
- Why: owner asked for export/import/sort/filter/search + detail on every module.


### 2026-11-27 — In-app PRD page
- `/prd` (Product knowledge) gains sections: Lending model, Warehouse Hub, Warehouse Layout, Item History, Event Timeline &
  Agenda, Event Layout, Project Finance, Landing page.

### 2026-11-27 — Landing page
- New public page **/welcome**: hero "Every item. Every event, on time.", feature strips, 4 numbered steps (plan, book,
  pick, bring back), 8 feature tiles, 3 roles, 3 values, final call to action; EN/ID switch; links to Log in / Register.

### 2026-11-27 — Event timeline + Event Agenda
- Event Detail: new tab **Timeline**: agenda per date (several per date), list or calendar, kinds (client, vendor,
  internal, site visit, deadline, payment), done check, preparation plan template, warehouse milestones shown read-only.
- Event report (`/event-summary`): new tab **Timeline** with two lanes, Event and Warehouse, printable.
- Sidebar → Events: new menu **Event Agenda**: every event's agenda in one calendar + "this week" and "overdue".

### 2026-11-27 — Item history (Warehouse Inventory)
- New clock button **History** on each Warehouse Inventory row → side panel with the item's history line: which events
  used it (dates, qty, scanned out/back, late / not scanned / part back), stock counts and stock changes, upcoming bookings
  first, then by month. First open shows a progress bar (checks every event once).

### 2026-11-27 — Warehouse Layout menu
- New sidebar menu **Warehouse Layout / Layout Gudang** (under Warehouse Hub): warehouses with a small picture of their
  plan (or "Not set up yet"), and the map of the selected warehouse with heatmap / issues / pick route / search.
  "Edit layout" opens the editor (`/warehouse-layout/edit`).
- Warehouse Hub no longer shows the floor map; its header has a "Floor map" button instead.

### 2026-11-27 — Warehouse Hub tidy-up (design review)
- Before: page title + separate "Live warehouse monitor" banner, 5 loose buttons, map chips on top, long stock list,
  16 warehouse cards. After: one header with the warehouse picker and actions (Move stock first), KPI tiles, then the
  two work lists side by side ("Stock to fix" shows 8 with "Show all"), then the charts, the floor map only for one
  warehouse, a compact warehouse list (labels folded), and the data-to-tidy note.

### 2026-11-27 — Empty warehouse + layout polish
- Empty warehouse: Warehouse Detail shows "This warehouse has no items yet" with Move stock here / Receive stock;
  Warehouse Hub shows a card for an empty selected warehouse; the Move Stock form says when the source is empty.
- Maps: pinch / Ctrl+scroll zooms where the cursor is; a small overview map appears when zoomed in; hovering a
  block shows its details; event tables show their chairs; event map legend of area types.
- Event editor: select several → align, space evenly, rotate, move to another space; copy-paste between spaces.
- Warehouse map: searching an item lists where it is (rack-bay-level).

### 2026-11-27 — Event layout v2
- Start: choose the spaces the event uses (Akad room, Ballroom, Round ballroom, Garden, Foyer, Empty) — suggested from
  the event's areas; areas are placed in the matching space. Tabs per space above the plan.
- Shapes are not only boxes: round, semicircle, arc, L, U, hexagon, octagon, triangle, or drawn freely; any rotation
  (handle above the selected item, slider, R key). Venue shape: rectangle, round, oval, octagon, L, T, or drawn.
- Table arrangements: grid, staggered, ring, half ring facing the stage, curved chair rows.

### 2026-11-27 — Event layout map
- Event Detail has a new tab **Layout** (between 3 Star and Finance). Empty → choose Ballroom / Garden / Empty or copy
  from another event; event areas become zones automatically.
- View: Areas & items, Setup progress, Return progress, Load-in route; item search; Print; side list of areas with %.
- Edit layout: stage, decor, round/long tables (with a table generator and seat count), walkways, doors, walls,
  pillars, zones; venue photo; checks; export/import. "Preview" badge: saved in this browser only.

### 2026-11-27 — Layout editor v2
- Editor gets a toolbar (Select / Pan, Undo / Redo, zoom, floor plan photo, Export / Import), a **rack row
  generator**, new blocks (aisle, wall, column, charging zone), **layers** and **checks** panels, box select +
  align / distribute, snap guides, rulers, a status bar and keyboard shortcuts.
- Racks now have bays × levels; selecting a rack shows its **front view** with slots (e.g. A01-03-2) to place items.
- Hub map: rack detail shows the front view; pick routes now walk along aisles instead of straight lines.

### 2026-11-27 — Warehouse layout editor + floor map (preview)
- New page **Warehouse layout** (`/warehouse-hub/layout`, admin, button "Layout setup" in Warehouse Hub): start from a
  template or empty, drag/resize racks, bulk areas, zones (receiving, shipping, staging, QA, returns) and entrance;
  side panel to rename, set code, levels, capacity, and assign items. "Preview" badge: saved in this browser only.
- Warehouse Hub: when one warehouse is chosen, a dark **Floor map** appears above the monitor with views Stock
  heatmap / Issues / Pick route, item search, zoom, and a detail panel per block. No layout yet → card inviting an
  admin to set one up. "All warehouses" → buttons to pick a warehouse.

### 2026-11-27 — Warehouse Hub live monitor
- Top of Warehouse Hub: before → 4 plain number cards; after → "Live warehouse monitor": pulsing Live badge, last
  update + refresh, 6 animated tiles, stock-health ring, 14-day out/back chart, "Coming up" timeline, stock per
  warehouse bars. Cards fade/slide in, numbers count up, bars grow; turned off for users who prefer reduced motion.
- Rent, Buy, IHP, Printing, Venue now appear as "Label" (not counted as warehouses).

### 2026-11-27 — Tables and lists
- Sort arrows: before → both arrows always grey, no way to see the current sort; after → the sorted column is purple
  and shows one arrow (↑ A→Z / ↓ Z→A).
- Pagination: added "Show 10/20/50/100" and text "Prev"/"Next" buttons (arrows only on phones).
- Removed the second "New" button inside the table card on Sub Area, Area, Category, Unit, Warehouse, Users, Inventory.
- Inventory table: wider name column, numbers right-aligned, Action column stays visible on the right, time shows
  minutes correctly.

### 2026-11-26 — UX review outside the event pages
- Unknown address: before → silent jump to Events; after → "Page not found" card with "Go to dashboard" / "Go to events".
- A page that crashes: before → whole app blank; after → "This page hit a problem" card, sidebar still works, "Try again".
- Session ended (401): before → pages showed empty lists/errors; after → back to login with "Your session has ended".
- Category list pagination: "NaN" pages gone. Event Report: broken dates show "—".
- Inventory: photos load as you scroll (faster first view).

### 2026-11-26 — Warehouse Hub + Project Finance (new menus; old menus unchanged)
| Where | Before | After | Why |
|---|---|---|---|
| Sidebar | — | New sections "Warehouse Hub" (Gudang) and "Finance" (Keuangan Proyek, admins only) above Inventory | Task-first entry points |
| `/warehouse-hub` | — | Warehouse picker (remembered), quick actions (Move stock, Start stock count, Receive items, Classic menu), 4 action cards (Out of stock, Low stock, Returns overdue, Stock counts open), Out & back list with pick list, Stock to fix with "Find in other warehouses → Move here", warehouse cards (virtual last), Data to tidy | Warehouse work as tasks |
| Move stock | Table form in Warehouse Inventory | Guided 4-step modal, qty capped at source stock, summary sentence | Fewer mistakes |
| `/finance` | — | KPIs (due in 7 days, overdue, to collect, average margin), filters, table per event with contract, cost, margin, billing state | Owner view of money |
| Event Detail tabs | Items · Checklist · 3 Star | + "Finance" (admins): summary cards, contract + client, costs (vendor costs automatic), invoices (DP/final schedule, VAT, payments, print/PDF), extra charges | Money per project |

### 2026-11-24 — 3 Star Protection v3
| Where | Before | After | Why |
|---|---|---|---|
| Risk suggestion → Done | One click | Asks "What was done?" | Stars must mean something |
| Star tiles | — | "N confirmed by the team" | Shows manual overrides |
| Handled suggestion | Stayed handled forever | Reopens with an orange note when the facts change | No stale ticks |
| Shortage / clash suggestions | No action | "Rent the shortfall" opens Rent Item | One step to the fix |
| Event card stars | — | Tooltip adds "checked <date>" | Freshness |

### 2026-11-24 — 3 Star Protection v2 (UX review)
| Where | Before | After | Why |
|---|---|---|---|
| 3 Star tab, new event | Score + 10 "missing" warnings, brief at the bottom | Setup mode: "Not scored yet", brief form on top, Save and analyze / Skip | Brief first; no punishment |
| Stars | Handled suggestions still counted | Done / Not relevant (with reason) lift the star; handled list shows who/when/why | Reachable 3 stars |
| Suggestions | 12 flat cards, 3 about one item | Grouped per item, top 5 + "Show N more"; "Confirm" instead of "Check" | Less noise |
| Suggestion actions | "Open items" to the tab only | "Show in items" filters to the item; alternatives in stock | Actionable |
| Hero | "Analyze again" button with fake delay | "Updates automatically" | Honest |
| AI checklist | Tasks could be created overdue | Due date never before today | No instant red |
| Events list | — | Star badge on cards, "Below 3 stars (n)" filter | Portfolio view |
| New / Edit Event | — | Optional "Brief for the AI" section | Fill once, when info is fresh |
| Event Detail tabs (phone) | 3 Star tab hidden off-screen | Tabs wrap | Discoverable |

### 2026-11-24 — AI Tools made special + 3 Star Protection
| Where | Before | After | Why |
|---|---|---|---|
| Sidebar | "AI Tools" plain group with one link | Highlighted purple card "AI Tools · Your event assistant" (link to the hub) with 3 Star Protection and Material Analyzer | AI should feel like a feature, not a menu entry |
| New `/ai-tools` | — | Hub: hero + tool cards (3 Star Protection "New" with On/Off, Material Analyzer) | Home for AI features |
| New `/ai/three-star` | — | Explanation of the three stars, master On/Off, checks per star, strictness, minimum prep days, setup hours, suggest checklist, who sees the tab, example suggestions, save bar | Owner can enable and tune |
| Event Detail tabs | Items · Event Checklist | + **3 Star** tab with the star count (or "Off") | Assistant per event |
| 3 Star tab | — | Hero (stars, Analyze again, preview badge, three star tiles), Suggestions (Risk/Check/Tip, actions Done / Not relevant / Complete the brief / Open items, show handled), AI checklist card (Add to checklist → group "3 Star · AI"), What the assistant read, collapsible Event brief form | Readable, actionable suggestions |

### 2026-11-24 — Add Items: rental availability hints
| Where | Before | After | Why |
|---|---|---|---|
| Add Items (A and B) | Stock number only | Note "stock = on the shelf now; items at other events come back when returned" + count of clashing items | Owner: inventory is lent; availability depends on dates |
| Add Items rows (A and B) | — | Orange pill "Clash 24 Dec–26 Dec: short 40 · Other event" (tooltip: demand vs stock) | Warn before booking items that other events need on the same dates |

### 2026-11-23 — Event Checklist v2: groups, assign, proof form, admin e-mail, untick history, filter
Owner request (Event Checklist screen + Event Detail checklist tab). All in the preview (browser only).

| Where | Before | After | Why |
|---|---|---|---|
| Checklist panel | Tasks grouped by **event stage**, with *Current stage / All stages* switch | Tasks in **free groups** the user adds, renames, reorders, deletes; all groups shown | Flexible structure, not tied to stages |
| Checklist panel | *Hide completed* checkbox | **All / Not done / Done** segment with counts + **Assigned to me** | Filter open vs finished work |
| Task row | Role text from the template (e.g. "Event lead") | **Assigned user** (initials + name) or *Unassigned* | Assign tasks to real users |
| Add task | One-line title only | Title + **Options**: assignee, due date, Required, Photo needed, Report needed | Decide the proof when creating the task |
| Ticking | Tasks needing a photo opened the drawer with a toast | **Complete task** form (photo and/or report, required fields marked *) | Proof captured at the moment of ticking |
| Ticking | — | Toast "E-mail to N admins queued (preview)" | Admins informed when tasks are ticked |
| Unticking | Silent | Toast + history row "unticked the task (was Done)" | Every change recorded |
| Task drawer | Status, photos, note, history | + Assigned to, Group, Due date, *Before it can be ticked* flags; "Report" label when required | Edit everything in one place |
| Event list cards | "N blocking" (current stage) | "N required" (all groups) + "N for me"; filter "Only events with tasks for me" | No stage link any more; see own work |
| Templates tab | "Stage templates", one card per stage | "Templates", free template groups (↑ ↓ ✎ 🗑, Add group), toggle **Report** next to Photo | Same group model as events |
| Checklist Settings | "Stage sign-off" incl. *Require sign-off before next stage* | "Group sign-off" (stage gate removed); new **Notifications** section with e-mail setting and "would be sent" list | Groups are not stages; e-mail feature |
| Event Detail tab | Checklist tab badge "N blocking" | "N required" | Shorter, fits on phones |

Not verified on a real phone; checked in Chromium at 1440 px and 390 px with a mocked API. Old preview data
(stage-based, key `emi.checklist.v1`) is not shown any more; the checklist starts again from the sample templates.

### 2026-11-23 — Add Items A/B, stock tabs, default warehouse; responsive pass
- Add Items: A/B switch (second row in the switcher); tabs Available / Out of Stock; warehouse pre-selected
  (most stock); version B rows with stepper, "in cart" badge, Rent / Request Production on out-of-stock rows,
  phone Browse / Cart switch. Switcher moved to bottom-left (was covering *Save to Event*).
- Phones: Events tab labels on one line (bar scrolls); Event Detail A ownership + Check full width, stage chips
  and view toggle on one row, tab labels on one line.

### 2026-11-23 — Event Detail B v3, Events tab memory, delete by name, Event History
- B: hero card with meta and stage panel + hint, stat tiles, cleaner work area. ⋯ menu gets *History* (A and B).
- Events: returning keeps the tab. Delete: type the event name when it has items.
- New screen Event History (dummy data).

### 2026-11-22 and earlier
See `docs/update-history.md` (Event Detail B v1/v2 and switcher, Event Detail menu + print chooser + item
drawer, PIC picker, event list chips/tooltips, foldable sidebar, Event Checklist v1, calendar filters,
dark mode, sidebar redesign).

## 2026-11-26 — FE fixes

Admin-only actions are hidden from employees. Added a required event-stage recovery dialog and improved session, error, inventory and navigation feedback.

## 2026-12-07 — Event Parties

Parties displays backend data, loading and retry states; create, edit and delete refresh the list. The preview badge and local-only undo were removed.

## 2026-12-07 — Timeline Event Detail

Timeline event menggunakan data API dan menampilkan pesan saat gagal memuat; indikator preview di tab tersebut dihapus. Agenda global dan laporan masih preview lokal.


### Event Finance — 7 Desember 2026

Tab Finance menampilkan data server, status loading/error, dan detail invoice dari backend.

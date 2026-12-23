# API backlog for developers

**What the backend still has to build so the web app can stop using preview / dummy data.**
One place for developers. Keep it up to date: when a request needs an API, add it here (and log the
change in `docs/api-impact-log.md`); when the backend ships it, move it to "Done" with the date.

- Owner rule (2026-11-20, restated 2026-11-23): if a request needs a new or changed API, the AI stops and
  tells the owner first, then records it here. Reusing an existing API is fine without asking.
- "Preview" in the app = data saved only in that browser (localStorage) or generated dummy data. Other users
  and devices do not see it. Every preview screen shows a **Preview** badge.
- Detailed TypeScript contracts live next to the hooks in `src/hooks/api/*Contract.ts`.

Last updated: 2026-12-16 (Project Finance dan Warehouse Layout; bagian lain mempertahankan catatan sebelumnya).

---

## Summary

| # | Feature (business) | Status in the app | What the backend must build | Priority | Contract |
|---|---|---|---|---|---|
| 1 | **Event Checklist** (groups, assign, photo/report proof, admin e-mail, untick history) | Tasks/templates preview; settings integrated | Checklist task/template endpoints + e-mail + file storage | **High** — the feature cannot be used by a team until this exists | `src/hooks/api/eventChecklistContract.ts`; [Checklist Settings](api-requirement-checklist-settings.md) |
| 2 | **Event History** (what happened on an event) | Dummy data | Activity log table written on every change + 1 read endpoint | High | `src/hooks/api/eventHistoryContract.ts` |
| 3 | **Overdue tab** on Events | Not built (chip only) | Lifecycle `overdue` or an end-date filter on `/v2/event-filter` | Medium — also needs an owner decision | — |
| 4 | **Event Calendar filters** (stage, lifecycle, PIC, warehouse, category) | Not built | Extra fields or params on `/v1/event-calendar` and `/clashes` | Low | — |
| 5 | **Rich text** for event Description / Note | Waiting for owner decision (A/B/C) | Sanitising + renderer everywhere (only if option A) | Low | — |
| 6 | **Exact stock-tab counts** in Add Items | Works without it (counts loaded items, "+") | `in_stock` filter + counts on `/v2/barang-gudang/detail` | Optional | — |
| 7 | **Event cover images** on the event list | Works if the field exists | Confirm `images` in `/v2/event-filter` (URL preferred) | Question | — |
| 8 | **Partial return / partial transfer** lifecycle | Not built | New lifecycle status + transfer endpoints | Later | `docs/source-migration-53aaf50.md` |
| 9 | **PIC as a user id** (follow renames, "my events") | Not built — PIC saved as a name | Optional `pic_user_id` on events | Optional | — |
| 11 | **Availability by date** (lending model) | Clash pill only | Per-item available qty for a date range; add-to-event checks by dates | **High** | — |
| 12 | **3 Star Protection** (AI assistant per event) | Preview: mock AI rules in the browser | Settings, event brief, analyze endpoint with an LLM, suggestion states | Medium | `src/hooks/api/threeStarContract.ts` |
| 13 | **Warehouse schedule** (out / back per warehouse, returns overdue) | Derived from event dates in the browser | `GET /v1/gudang/{id}/schedule`, `expected_return_date` per line, `?gudang_id=` on the summary | Medium | — |
| 14 | **Project Finance** (overview lintas event) | Overview + CSV terintegrasi 2026-12-23; Finance per event tetap BE | Smoke test tenant terautentikasi | High | `docs/integration-project-finance-warehouse-layout.md` |
| 15 | **Data validation** (event dates, stock never below 0) | FE hides bad values ("—"), Dashboard still shows −97 | Reject invalid `date_event`/`event_start`; refuse moves/outs that push stock below 0; fix existing rows | Medium | — |
| 16 | **Warehouse Layout** (denah, slot, barang gudang, foto) | Denah/foto preview browser; stok dari BE | Snapshot atomik per gudang, primary placement dan attachment, multifoto/background, revision, katalog dan statistik live | High | [Requirement](api-requirement-warehouse-layout.md) |
| 17 | **Event layout map** (venue plan per event, items per area, setup progress) | Preview: browser only; items + scans real | Save/load layout per event, item ↔ zone placement, venue photo file | Medium | `src/lib/eventLayout.ts` |
| 10 | **Deleting an event that has items** | UI asks to type the name | Answer: what happens to items, stock and scans? Should the server refuse? | Question | — |

---

## 1. Event Checklist (v2, owner 2026-11-23)

**Why (business):** each event has a to-do list the crew works through. Tasks are grouped freely
("Loading", "Event day", "Client handover"…), can be assigned to a person, and some tasks need proof
(a photo and/or a written report) before they can be ticked. Admins get an e-mail when a task is ticked.
A task can be unticked, but everything stays in the history.
Used on **Event Checklist** (sidebar) and in **Event Detail → Event Checklist** tab (same data).

**Today:** tasks/templates remain in browser storage (`localStorage['emi.checklist.v2']`). Settings use GET/PUT `/v1/event-checklist-settings` since 2026-12-10 and show the recipients supplied by the BE. Preview task actions do **not send e-mails**; the settings page no longer presents a simulated delivery list.

**Reused, no change needed:** `GET /v1/get-all-user` (assignee picker; admins = `is_admin = 1` or
`user_type = ADMIN`, their `email` is the recipient list), `GET /v2/event-filter`, `GET /v1/event/{id}`.

**Data to store (new tables):**

| Table | Main fields |
|---|---|
| checklist_template_groups | id, tenant_id, name, order_data |
| checklist_templates | id, group_id, title, is_required, requires_photo, **requires_report**, due_offset_days, order_data |
| event_checklist_groups | id, event_id, name, order_data, template_group_id |
| event_checklist_items | id, event_id, group_id, template_id, title, is_required, requires_photo, **requires_report**, status (`open/done/na/issue`), note (= report), due_date, **assignee_user_id**, status_by_user_id, status_at, order_data |
| event_checklist_photos | id, item_id, file url, uploaded_by, taken_at, deleted_at |
| event_checklist_activity | id, item_id, user_id, action, detail, created_at (**never deleted**, also for unticks) |
| event_checklist_sign_offs | id, event_id, group_id, role, name, signature_url, note, signed_by_user_id, signed_at |
| event_checklist_settings | tenant_id + the switches in `ChecklistSettingsDTO` (incl. **notify_admins_enabled**, **notify_admins_when**) |

**Endpoints (full list with payloads in the contract file):**
- Templates: groups CRUD + reorder; template tasks CRUD.
- One event: `GET /v1/events/{id}/checklist`; groups CRUD + reorder; items create / update / delete;
  photos upload (multipart) / delete; item activity; group sign-off create / remove.
- Overview: `GET /v1/event-checklists/summary` (progress per event, `required_open`, `my_open_items`,
  filter `assignee_id` for "only events with tasks for me").
- Settings: `GET/PUT /v1/event-checklist-settings`. Requirement terperinci: [Checklist Settings](api-requirement-checklist-settings.md) — 17 field/default, konfigurasi tenant, penerima admin, validasi, sign-off/lock, dan notifikasi. Kontrak `data.settings` diverifikasi di Swagger dan halaman sudah terintegrasi pada 2026-12-10. Aturan aksi tugas dan pengiriman e-mail belum diverifikasi melalui endpoint tugas.

**Rules the server must enforce (same as the UI):**
1. Ticking (`status = done`) is refused (422) if the task needs a photo and has none, or needs a report and
   `note` is empty.
2. Unticking (`done/na → open`) is allowed; photos and report stay; write activity `unchecked` with the old status.
3. When a task is ticked and the setting is on (all tasks, or required only): **e-mail every admin** of the
   tenant — event, group, task, who ticked it, time, link `/event-detail?id=<event>&view=checklist`. Write an
   activity row. Send asynchronously (queue) so ticking stays fast.
4. Assigning writes an activity row. *(Optional, not requested yet: e-mail / notify the assignee.)*
5. Signed-off groups are read-only when "lock after sign-off" is on (423). Admin can remove the sign-off.
6. When an event is created, copy every template group and task into it (due date = start + offset).

**Open questions for the owner / backend:**
- Should required checklist tasks block moving the event to the next stage? (v1 tied groups to stages; v2
  groups are free, so there is no stage gate now.) If yes, a group needs an optional "stage" link.
- E-mail sender address and template (Indonesian / English?).
- Photo storage: size limit, retention, keep or strip GPS data.
- Preview data cannot be migrated: ids are local to each browser.

## 2. Event History (activity log)

**Why:** see what happened on an event and who did it. **Today:** dummy data generated per event.
**Needed:** an `event_activity` table written in the same transaction as every change (event created/edited
with before → after per field, stage moved, items added/removed/modified, ownership, scan in/out, checking
started, broken report, files uploaded/deleted, checklist actions) and
`GET /v1/event/{id}/activity?page&limit&type&search` (newest first). Fields: id, event_id, type
(`event|stage|item|scan|file|checklist`), action, message, changes[{field, from, to}], meta, user_id,
user_name, created_at.

## 3. Overdue tab (Events)

**Why:** find events whose finish date has passed but are still Upcoming / On Going.
**Needed (pick one):** (A) lifecycle `overdue` in `/v2/event-filter` (filter + count), or (B) an end-date
param, e.g. `end_to=yyyy-mm-dd` combined with `status=upcoming|on-going`.
**Owner decision:** should overdue events leave their tab, or appear in both?

## 4. Event Calendar filters

Per event in `/v1/event-calendar` → `days[].events[]`: `status_id` (+ name), `lifecycle_status`, `pic`,
warehouse(s); per clash row in `/clashes`: `category_id` / `category_name`. Or accept the
`/v2/event-filter` params on both endpoints.

## 5. Rich text for Description / Note

Waiting for the owner: (A) HTML — server must sanitise, and every reader (mobile app, cards, print, search)
must render it; (B) Markdown — readable as plain text in old clients (recommended); (C) keep plain text.

## 6. Exact Available / Out of Stock counts (Add Items)

Optional: `in_stock=1|0` on `GET /v2/barang-gudang/detail` plus both counts in the response.

## 7. Event cover images

Confirm that `/v2/event-filter` returns `images` (or `image` / `cover_url`), and whether it is a URL or
base64. A URL is preferred for list speed.

## 8. Partial return / partial transfer

See `docs/source-migration-53aaf50.md`.

## 9. PIC as a user id

Today `PIC` is the user's name (string). An optional `pic_user_id` would let the app follow renames and
show "my events".

## 10. Deleting an event that has items

What happens to its items, stock and scans? Should the server refuse? The UI only says "cannot be undone".

## 11. Availability by date (owner 2026-11-24)

**Why:** items are lent to events and come back when returned. "Available" must be computed for the event's
dates, predicting when running events give items back. Today the server checks only today's shelf stock
("stok barang gudang tidak mencukupi"), so an event next month can be refused although the items are back by then,
and the Add Items list cannot show the right number.
**Needed:**
- `GET /v1/availability?start=yyyy-mm-dd&end=yyyy-mm-dd&barang_ids=1,2&gudang_id=` → per item (and per warehouse):
  `on_hand` (shelf now), `out_until_return` (lent to events, with each event id, end date and expected return date),
  `booked_overlapping` (qty in events overlapping the range), `available_for_range` = on_hand + returns due before
  `start` − booked_overlapping, and `shortage`.
- Same rule in `POST /v1/fix-list-item` (and qty edit): check `available_for_range` for the event's dates, not today's stock.
- Expected return date per event (default `event_end` + buffer days set per tenant), overdue returns flagged.
- Optional: `available_for_range` and `next_free_date` included in `/v2/barang-gudang/detail` when `start`/`end` are passed.
**Today in the web:** Add Items shows a note and clash pills from `GET /v1/event-calendar/clashes?month=` (reuse).

## 12. 3 Star Protection (owner 2026-11-24)

**Why:** an assistant per event that checks ★ brief, ★ items, ★ timing, suggests better items or materials
(e.g. round table on grass → wooden base), warns when dates are too tight, and builds a default checklist.
**Today:** works fully in the UI on a rule-based mock (`src/lib/threeStar.ts`), data per browser.
**Needed:** tenant settings, a structured event brief per event, `POST /v1/events/{id}/three-star/analyze` that calls
an LLM with the event + item lines + brief + availability by date (§11) and returns stars, suggestions (with stable
`code`), and checklist tasks; suggestion states (done / dismissed); adding tasks needs the checklist API (§1).
Item knowledge (material, indoor/outdoor suitability, capacity per table) would improve results: optional new item
fields `material`, `outdoor_ok`, `seats`. Full contract: `src/hooks/api/threeStarContract.ts`.

## 13. Warehouse schedule (owner 2026-11-26)

**Today:** the Warehouse Hub builds "Out & back" in the browser from `/v2/event-filter` (dates) + `/v3/fix-list-item-event`
(lines with `gudang_id`), per active event. Slow with many events and only an estimate (load-in = out, event end = back).
**Needed:** `GET /v1/gudang/{id}/schedule?from&to` → per event: lines, qty, out date, expected return date, scanned out/in,
status (out / back / overdue); `expected_return_date` per line (ticket BE-16); `GET /v1/warehouse-inventory-summary?gudang_id=`;
a flag that tells a physical warehouse from an ownership bucket (staging has "Rent", "Buy", "IHP", "Printing", "Venue" as
warehouses — question for the owner).

- **Label warehouses (owner 2026-11-27):** Rent, Buy, IHP, Printing, Venue are ownership/source labels, not places.
  FE matches these names for now. Backend: add `type: "physical" | "label" | "outsource"` (or `is_label`) on
  `/v1/gudang`, editable in the Warehouse form. Status: **Butuh API — waiting for backend**.

## 14. Project Finance (diperbarui 2026-12-16)

**Update 2026-12-23:** Overview dan CSV sudah terintegrasi BE; Finance per event existing tetap BE dan mutation-nya memperbarui cache overview. Lihat `docs/integration-project-finance-warehouse-layout.md`. Requirement awal berikut disimpan sebagai riwayat.


**Kondisi:** Finance pada Event Detail sudah terintegrasi backend. Halaman overview
`src/pages/FinancePage.tsx` masih memakai `localStorage['emi.finance.v1']` untuk kontrak,
invoice, pembayaran, biaya manual, dan extra charges; daftar event dan biaya vendor berasal dari BE.

**Butuh API — usulan untuk BE:** [api-requirement-project-finance.md](api-requirement-project-finance.md).
GET `/v1/project-finance` untuk empat KPI, jumlah tab, tabel per event, search/filter/sort/pagination;
GET `/v1/project-finance/export` untuk seluruh hasil filter dalam CSV. Gunakan sumber perhitungan
Finance event existing, termasuk rental/outsource otomatis. Hanya ADMIN, diperiksa server.
Requirement ini belum diverifikasi tersedia dan belum diintegrasikan ke overview.

Referensi CRUD yang dipakai kembali: [api-requirement-event-finance.md](api-requirement-event-finance.md).
Tidak meminta CRUD finance kedua atau migrasi otomatis data browser. Wishlist lama (client master,
quotes, PDF, reminder, harga rental/replacement, production cost) berada di luar scope overview ini.

---

## Done

_(Nothing yet. Move rows here with the date and the backend version when an API ships.)_

## 15. Data validation (UX review 2026-11-26)

**Status: Butuh API — waiting for backend.**
- Events 85 and 73 on staging have a `date_event` that is not a date, so reports showed "NaN-NaN-NaN" (the FE now shows "—").
  Backend: validate `date_event`, `event_start`, `event_end` as `YYYY-MM-DD` on create/update (422 with a field message) and
  repair the existing rows.
- Dashboard shows an item with stock **−97**. Stock must never go below 0: `POST /v1/moving-order`, item-out and stock-opname
  adjustments should refuse (422, message "only N in stock") instead of saving. Provide a one-off report of rows < 0.
- Duplicate warehouses: three warehouses named "Gudang C9" (owner 2026-11-27: probably duplicates). Backend: merge
  their stock into one and remove the others (or mark inactive); optionally refuse a new warehouse with an existing name.

## 16. Warehouse layout + item locations (diperbarui 2026-12-16)

**Update 2026-12-23:** Warehouse Layout sudah memakai API list/detail/katalog/foto dan snapshot versioned. Penempatan/lampiran tidak mengubah stok; import membawa geometri tanpa referensi barang/foto gudang lain. Lihat `docs/integration-project-finance-warehouse-layout.md`. Requirement awal berikut disimpan sebagai riwayat.


Requirement terperinci berbahasa Indonesia: [api-requirement-warehouse-layout.md](api-requirement-warehouse-layout.md). Ini **usulan BE**, bukan endpoint yang sudah diverifikasi tersedia.

- Denah/assignment memakai localStorage; foto objek IndexedDB dan background data URL. Daftar gudang serta stok sudah memakai BE existing; pertahankan sumber tersebut.
- Usulan GET `/v1/warehouse-layouts`, GET/PUT/DELETE `/v1/gudang/{warehouse_id}/layout`, GET `/layout/items`, serta POST `/layout/photos` dan DELETE `/layout/photos/{photo_id}` di bawah gudang yang sama.
- Save satu snapshot atomik: ukuran/outline/equipment/prefix, seluruh shape, slot rack, primary placement, lampiran barang dengan qty, beberapa foto/caption, dan background. Revision mencegah admin saling menimpa.
- Gunakan `barang_gudang_id`, bukan ID master saja atau barang event. Primary placement menentukan heatmap/route; attachment qty adalah referensi objek dan tidak dihitung lagi sebagai stok. Tidak mengubah stok/transaksi/field lokasi legacy diam-diam.
- Unassign eksplisit harus mengalahkan fallback field rack lama. File diunggah sebagai asset berizin; penghapusan/cleanup tidak boleh merusak saved layout atau foto yang masih digunakan.
- Kontrak JSON API terpisah dari format export browser; perlu adapter import/export dan ID lintas gudang tidak boleh disalin langsung. Kapasitas saat ini berupa unit, bukan m³.
- Gudang kosong harus mendapat 200 dengan array kosong, bukan 400. Statistik/heatmap harus mencakup seluruh baris stok; pick route memerlukan ID barang gudang/gudang yang akurat, bukan pencocokan nama.
- Generator, undo/redo, pan/zoom, minimap, CSV label dan routing awal dapat tetap FE. Detail payload, response, validasi dan checklist penerimaan ada pada dokumen requirement.

## 17. Event layout map (owner 2026-11-27)

**Status: Butuh API — waiting for backend.** UI built as a preview (Event Detail → Layout; browser storage).
- `GET /v1/events/{id}/layout`, `PUT /v1/events/{id}/layout` — same JSON as the warehouse layout (`Layout` in
  `src/lib/warehouseLayout.ts`) plus `venue`. Any event team member may write (owner to confirm roles).
- Item placement: `assign` map `{ event_item_id: zone_id }` saved with the layout, or a `zone_code` on the event line.
  Today items link by area name; a stable `area_id` on zones would survive renames.
- Venue photo as a file URL (not base64). Optional: reuse a layout per venue (`venue_id`) so new events at the same
  venue start from it (today: "copy from another event" in the same browser).
- Live setup view for crew phones needs the layout on the server; progress already uses real scans.
- **v2 (2026-11-27):** payload is a plan `{ spaces: [{ id, name, layout }] }`; shapes may carry `form`, `points`,
  `rot`, and a layout may carry `outline` (venue polygon). Suggest one row per space (`event_layout_spaces`) with the
  layout as JSON, so crews can open one room on a phone.
- **v3 (2026-12-01), Butuh API:** shapes may carry `attach = { images: [{ id, caption }], items: [{ key: 'ev:<event_item_id>', name, qty }] }`, kind `pin`, banquet tables (`w`/`h` in metres, `seats`). Photo upload as for §16. Optional: venue capacity + number of exits per venue so the web can check against official figures.

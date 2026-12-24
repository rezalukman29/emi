# Backend notes — everything the web needs from backend (except the layout features)

Owner request (2026-11-27): "from all our conversations, apart from the stage (event layout) and warehouse mapping
features, make notes for backend so nothing is missed."

- **Who reads this:** backend developers and the reviewer. Written so a developer can pick an item and finish it
  without reading the chat.
- **What is not here:** the warehouse layout / floor map (`docs/api-backlog.md` §16) and the event layout map (§17).
- **Source of truth for contracts:** `docs/api-backlog.md` (per feature) and the files named in each row.
- **How to close an item:**
  1. Run its **Check** on staging.
  2. Move it to the **Done** table at the bottom with the date and the backend version.
  3. Tell the PM.

  An item is not closed until its check passes on staging. Fixing the code without cleaning the existing data
  does not count when the item is a data issue.

## Status legend

- 🔴 **Bug / data**: wrong data or wrong behaviour exists today.
- 🟠 **Needs API**: a screen is built (often as a browser preview) and waits for an endpoint.
- 🟡 **Decision**: the owner or backend must decide something first.

Last staging check: **2026-11-27**, read-only. "Still" means the item was still present on that date.

---

> **API contracts (2026-12-05):** `docs/api-contracts-handoff-2026-12-05.md`.
> **Start here (2026-12-02):** prioritised list with endpoints and fields → `docs/backend-requirements-2026-12-02.md`.

## A. Bugs and data problems found on staging

> How to reproduce E-1 … E-9 step by step (UI + curl): `docs/qa/reproduce-backend-bugs-2026-11-29.md` and section 6 of `docs/qa/EMI-Laporan-Bug-2026-11-29.pdf`.

| ID | Problem (what we saw) | What backend should do | Check (how we verify) |
|---|---|---|---|
| B-01 🔴 | **Negative stock** is stored (re-check 2026-11-29: **none found** in the 1,912 readable rows — looks fixed, confirm after B-20). Still: "kerang tipis place card" −97 (Gudang Bali 70), "Isolasi Kecil" −19 (Gudang Bali 66). | Refuse any write that makes `barang_gudang.stok` < 0: event scan out, `POST /v1/moving-order`, stock-opname apply, manual edit. Return 422 with a message such as "only N in stock". Fix the 2 rows, and send a list of any others. | `GET /v1/barang-gudang/gudang/{id}` for every warehouse shows no `stok < 0`. A QA- test that moves more than the stock gets 422. |
| B-02 🔴 | **Invalid event dates.** Still: event 73 "Bvlgari NYE 2026" and event 84 "jimmmy + diaah" have `date_event = "NaN-NaN-NaN"`. Several dates are not zero-padded (`"2026-3-3"`, events 75, 78, 79, 80, 81). About 25 events have an empty `date_event`. Event 85 is fixed. | Validate `date_event`, `event_start`, `event_end` as `YYYY-MM-DD` (or ISO) on create and edit. Return 422 per field. Repair the existing rows. Decide what an empty load-in date means (default to `event_start`?). | `/v2/event-filter` for every lifecycle: every `date_event` matches `^\d{4}-\d{2}-\d{2}`. A QA- event saved with a bad date gets 422. |
| B-03 🔴 | **Two different stock totals.** For 41 items the item total (`stok_barang` in `/v2/barang-gudang/detail`) ≠ the sum of its warehouse stocks. Examples: Kabel Listrik 150 vs 100, Meja Besar 90 vs 56, Bola Tenis 10 vs 9. | One source of truth: compute the item total from `barang_gudang`, or keep both in sync in the same transaction. Recalculate the 41 items. **Question for the owner:** should the total include items currently out at events? | For every item in `/v2/barang-gudang/detail`: `stok_barang == Σ warehouses[].stok_gudang`. |
| B-04 🔴 | **26 items have no warehouse** (`warehouses: []`). Example: "Backdrop Panel Ecolab". | Every item must have at least one `barang_gudang` row, or be marked archived. Give the list to the warehouse team. | `/v2/barang-gudang/detail` has no item with an empty `warehouses` (except archived ones). |
| B-05 🔴 | **Duplicate warehouses:** three "Gudang C9" (ids 25, 26, 28, all empty) next to "Gudang C9 Update" (23). Owner: "probably duplicates". | Remove or deactivate 25/26/28 (they hold no stock). Optional: refuse a new warehouse whose name already exists in the tenant. | `/v1/gudang` has one "Gudang C9…". |
| B-06 🔴 | **Empty warehouse returns an error.** `GET /v1/barang-gudang/gudang/{id}` answers **400** for a warehouse without items. Still: 25, 26, 28, Rent (22), Printing (18), Venue (17). The web now treats 400 as "no items". | Return `200` with `data: []`. | Call it for id 25 → 200 and `[]`. |
| B-07 🔴 | **Orphan records:** moving orders #3 and #4 point to warehouses 408 and 409, which no longer exist (QA test warehouses that were deleted). | Add foreign keys, or refuse to delete a warehouse that has transactions (soft delete instead). Clean up #3/#4 (they are QA data). | Every `/v1/moving-order` row has existing `from_gudang_id` / `to_gudang_id` and names. |
| B-08 🔴 | **The "Outsource" warehouse (16) has `is_out_source = 0`.** | Set it to 1. The flag should mean "not a physical place" (see B-10). | `/v1/gudang` id 16 → `is_out_source = 1`. |
| B-09 🔴🟡 | **Ownership is stored as warehouses.** Rent, Buy, IHP, Printing, Venue are ownership/source **labels**, not places (owner 2026-11-27). Meanwhile the real ownership column `barang_gudang.kepemilikan_id` is **0 on all 2,109 rows**. | Decide one model (recommended: use `kepemilikan_id` for owned / rented / bought / IHP / outsource, and keep warehouses for places). Migrate the stock in the label warehouses. Until then add `type: "physical" \| "label" \| "outsource"` on `/v1/gudang` (B-10). | `kepemilikan_id` is filled. The label warehouses are flagged or gone. |
| B-10 🟠 | **No warehouse type.** The web currently recognises label warehouses by **name** (Rent, Buy, IHP, Printing, Venue, Outsource). | Add `type` (or `is_label`) to `/v1/gudang` list, detail, create and edit. Show it in the Warehouse form. | `/v1/gudang` rows carry `type`. |
| B-11 🔴 | **Catalogue gaps:** 915 of 1,907 items have no category, 176 no code, 88 no photo. 9 item names are duplicated (e.g. "Artificial Flower Orchid Yellow" ×2). | Report for the data team. Optional: require category and code on create. Merge duplicates (move stock and history to one item). | The counts go down. |
| B-12 🔴 | **Three different "number of items":** dashboard summary 1,940; catalogue 1,907; stock rows 2,109. | Define each one (items / item × warehouse / …) and name the fields accordingly, or align them. | The definitions are written in this file. |
| B-13 🔴 | **Stock-opname period is free text** ("Des 2027", "16 August 1st"). A future period (Nov 2027) is already "done". | Store `period_start` / `period_end` dates (keep the label). Refuse periods in the future. | Periods sort by date. |
| B-14 🔴 | **Stock history is empty.** `GET /v1/barang-gudang-history/{id}` returns `data: null` for the item we checked. There is no single ledger of stock changes. | One `stock_movements` table written in the same transaction as every change: event out/in, moving order, opname, manual edit, broken, conversion. Fields: qty ±, before/after, reason, ref id, user, time. Expose it per item and per warehouse. | Change stock with a QA- item → a history row appears. |
| B-15 🔴 | **Unused columns** on `barang_gudang`: `status` (all empty), `alternative_stock` (all 0), `valuation` (2 rows), `flag_1/flag_2`, `reason`, `lantai`, `lorong`, `internal_location`. | Document them or drop them. If valuation matters, fill it (finance §F-14 needs item values). | Documented. |
| B-16 🔴 | **Intermittent CORS error** on `/v2/event-filter`: one call out of many failed in the browser with "blocked by CORS" during our tests. | Check that error responses (5xx, timeouts) also send the CORS headers. | No CORS error in a 5-minute session. |
| B-20 🟠 | **Stock list paging loses rows**: `GET /v1/barang-gudang/detail?limit=100` says `total_records 1940`, but `record_per_page` is 86 and reading all 20 pages returns only **1,912 unique rows** (28 never appear). `limit=1000` also returns 86. | Make page size = requested limit (or report the real cap), and make `total_records` count the same rows the pages return (likely a JOIN/GROUP BY mismatch). | Sum of all pages = `total_records`, no duplicates. |
| B-21 🟠 | **Event lines list stops at 500**: `GET /v2/fix-list-item` reports exactly `total_records 500` | Confirm whether 500 is a hard cap; if so remove it or add date filters | Count matches the DB |
| B-22 🟡 | **Scan counts that cannot be true** (staging, 2026-11-29). **Correction 2026-12-24:** the 46 lines with `scan_in > scan_out` are NOT errors: `scan_in` = into the event, `scan_out` = back to the warehouse, so those units are still at the event. Still wrong: 1 line `scan_out (4) > qty (2)` ("Wedding Fest" · Artificial Flower Hydrangea); 1 line with `qty ≤ 0`; 5 times the same stock row twice in one event list | Reject scan in above scan out and scan out above qty (or record the extra as a separate line); reject qty ≤ 0; merge duplicates or allow on purpose | Fresh QA- event: over-scan gets 422 |
| B-23 🟡 | **106 event lines point to a stock row not in the stock list** (deleted stock row, or one of the 28 missing rows of B-20) | Keep the line readable (soft-delete) or block delete of stock rows that are used by events | After B-20 fix, recount |
| B-24 🟡 | **`stock_used` higher than stock** on 3 rows (Rendy barang 2/1 Surabaya, Bantalan Sofa C/S White 13/12 Bali 66, Ranting putih asorted 15/5 Bali 70) | Clarify what `stock_used` means; if "out now", it cannot exceed stock owned | — |
| B-25 🟡 | **Over-booked dates** (event qty above warehouse stock on the same day, using event dates): 12 items in history, 1 upcoming — "Lampu Mini Charles Putih (An)", 28 Feb 2027, booked 1, stock 0 (Gudang Bali 66). One line books 3,897 "Artificial Grass" against stock 10 (likely a typo or QA data) | Create already refuses over-booking (E2E 2026-11-29: "stok barang gudang tidak mencukupi"); the over-booked rows come from qty edits (E-1). Fix E-1 | Booking more than stock for overlapping dates gets 422 |
| E-1 🔴 | **Editing a booked qty skips the stock check and the reservation** (E2E 2026-11-29, QA data): `PUT /v3/fix-list-item` qty 1→50 accepted with stock 6; reserved stock unchanged; deleting that line then added 50 back (stock 6 → 55). Edit 2→5 also left the reservation at 2, so return later gave stock 9 for 6 owned | On qty change: check free stock for the difference, then move the reservation by the difference (same rule as create, which already returns "stok barang gudang tidak mencukupi") | QA- line: edit above free stock gets 422; edit within stock moves `stock_used` by the difference |
| E-2 🔴 | **Return puts back the booked qty, not what was scanned back**: 4 booked, 3 scanned back, `POST /v3/fix-list-item/finalize` RETURN → stock +4 | Return `scan_out` (units that came back); the rest becomes "missing" (lost/broken report) or stays reserved until resolved | 4 booked / 3 back → stock +3 and 1 flagged missing |
| E-3 🔴 | **Deleting a line after the event was returned adds stock again** (9 → 18) | After finalize, a line delete must not touch stock (or block delete) | Delete on a returned event leaves stock unchanged |
| E-4 🔴 | **Deleting an event keeps its booked stock reserved and leaves the lines** (`DELETE /v1/event/{id}` with 2 booked → `stock_used` stays 2) | Delete (or soft-delete) lines and release reservations with the event, or refuse delete while items are booked | After delete, `stock_used` back to before |
| E-5 🟠 | Scan above booked qty accepted (`PUT /v1/fix-list-item/scan` IN 5× for qty 4) | Refuse when scan would exceed qty (or record the surplus separately) | 5th scan of qty 4 gets 422 |
| E-6 🟠 | Booking with qty 0 or negative accepted; −3 merges into the existing line and lowers it | Refuse qty ≤ 0 | qty 0 / −3 gets 422 |
| E-7 🟠 | Event with end before start accepted by `POST /v1/event/create` | Validate `event_start ≤ event_end` (and load-in ≤ start?) | end < start gets 422 |
| E-8 🟡 | Item "stock" typed in New Item is overwritten by the warehouse stock total | Decide: remove the field from the form, or treat it as an initial warehouse stock | — |
| E-9 → R-1 | Stock is reserved at booking (stage "Created by admin up", `cutting_stock=false`); the stage flagged `cutting_stock` changes nothing; no stage has `stock_return`; stock comes back only via For Return | Decide which is the rule, then align stage flags, API and the web dialog text | — |
| R-1 🔴 | **Stock is cut at booking, not at the stage with `cutting_stock=true`** (PM rule 2026-12-03). Booking 4 at stage 1 → stock 6→2; moving to stage 2 (cutting=true) changes nothing. Same for GROUP and INDIVIDUAL | Booking only records demand (still check availability); cut stock when the event enters a `cutting_stock` stage, give it back if the event moves back | Booking 4 at stage 1 → stock 6/used 0; stage 2 → 2/used 4. Repro: `docs/qa/reproduce-rules-2026-12-03.md` |
| R-2 🟠 | **QR Type (`event.scan_type`) ignored by scan**: GROUP and INDIVIDUAL both count 1 unit per scan (PM rule: 1 scan = 1 unit or 1 line, per setting) | `PUT /v1/fix-list-item/scan`: GROUP → set scan_in/scan_out = qty in one scan; INDIVIDUAL → +1 and refuse above qty | GROUP qty 4: one scan → in 4 |
| R-3 🔴 | **Event with bookings can be deleted** (PM rule: not allowed until finished, or with a password). Stock stays reserved, line orphaned (= E-4) | `DELETE /v1/event/{id}`: refuse when booked lines exist and `is_finished≠1`; override endpoint with admin password (verify the logged-in user's password) that releases stock + deletes lines in one transaction. **Butuh API** for the password override | Delete with booking → 422; with correct password → stock released |

## B. Behaviour the web relies on (tell us if it is wrong)

| ID | Assumption | Why it matters |
|---|---|---|
| R-01 | **401 = session invalid or expired, nothing else.** The web (FE dev's version, merged 2026-11-27) logs the user out on any 401. | If 401 is used for "no permission", users get logged out by mistake. Use 403 for permission. |
| R-02 | **`limit` up to 100** is accepted on every list endpoint. The web now offers "Show 10 / 20 / 50 / 100" per page. Checked on `/users` (50 OK). | If a list caps lower, the page shows fewer rows than chosen. |
| R-03 | **Retries only on 5xx** (FE dev's change): the web does not retry 4xx. | 4xx must be final. |
| R-04 | **"Admin" = `user_type === 'ADMIN'`** (FE dev's change; `is_admin = 1` alone no longer counts). Finance, Users, Event Status, Checklist Settings and Upgrade are admin only in the UI. | The server must enforce the same rule. The UI check alone is not security. |
| R-05 | Event lines (`/v3/fix-list-item-event`) carry `area_name`, `sub_list_name`, `scan_out`, `scan_in`, `gudang_id` for every line. | The checklist, finance, the warehouse schedule and the layouts use them. |

## C. Features built in the web that wait for an API

Details, fields and endpoints are in `docs/api-backlog.md` (section numbers in brackets).

| ID | Feature (business) | Today in the web | Needed from backend |
|---|---|---|---|
| F-01 🟠 | **Event Checklist** (groups, assign, photo/report proof, admin e-mail, untick history) [§1] | Browser only; e-mails not sent | Checklist tables + endpoints, file storage, e-mail sending (`src/hooks/api/eventChecklistContract.ts`) |
| F-02 🟠 | **Event History** (who did what on an event) [§2] | Dummy data | `event_activity` table + `GET /v1/event/{id}/activity` (`eventHistoryContract.ts`) |
| F-03 🟡 | **Overdue tab** on Events [§3] | Chip only | Lifecycle `overdue` or an end-date filter; owner decides if overdue events also stay in their tab |
| F-04 🟠 | **Event Calendar filters** [§4] | Not built | Stage, lifecycle, PIC, warehouse on calendar events; category on clashes |
| F-05 🟡 | **Rich text** for description/notes [§5] | Plain text | Owner decision (Markdown recommended) |
| F-06 🟠 | **Exact stock-tab counts** in Add Items [§6] | Counts the loaded rows | `in_stock` filter + counts on `/v2/barang-gudang/detail` (optional) |
| F-07 🟡 | **Event cover images** [§7] | Shown if present | Confirm the `images` field and URL vs base64 |
| F-08 🟠 | **Partial return / transfer** [§8] | Not built | New lifecycle + endpoints (`docs/source-migration-53aaf50.md`) |
| F-09 🟠 | **PIC as a user** [§9] | PIC is a name | Optional `pic_user_id` |
| F-10 🟡 | **Deleting an event with items** [§10] | UI asks to type the name | What happens to items, stock and scans? Should the server refuse? |
| F-11 🟠 | **Availability by date** (lending model) [§11] — **high priority** | Clash pills only | `GET /v1/availability?start&end…`; add-to-event checks availability for the event dates, not today's shelf |
| F-12 🟠 | **3 Star Protection** (AI per event) [§12] | Rule-based mock in the browser | Settings, brief, `POST …/three-star/analyze` with an LLM, suggestion states (`threeStarContract.ts`) |
| F-13 🟠 | **Warehouse schedule** (out / back per warehouse, overdue returns) [§13] | Estimated in the browser from event dates | `GET /v1/gudang/{id}/schedule`, `expected_return_date` per line, `?gudang_id=` on the summary |
| F-14 🟠 | **Project Finance** (contract, costs, invoices, payments) [§14] | Browser only; vendor costs real | Client, contract, invoices + payments, manual costs, numbering, PDF, finance permission on the server |
| F-15 🟠 | **Data validation** (dates, no negative stock) [§15] | UI hides bad values ("—") | = B-01 and B-02 above |
| F-16 🟠 | **Item history line** (Warehouse Inventory → History) | Built in the browser from every event's lines (≈12 s first open) | `GET /v1/barang-gudang/{id}/timeline?from&to` → events (dates, qty, scan out/in + dates, returned/transferred), moving orders, stock-count lines, manual edits, newest first. Also fix `/v1/barang-gudang-history/{id}` (always empty, B-14) |
| F-17 🟠 | **Event timeline / agenda** (Event Detail → Timeline, Event Agenda menu, report tab) | Browser only; warehouse milestones real | `event_agenda` table: id, event_id, date, time, end_time, type, title, detail, pic (user id optional), location, status, created_by/at; `GET/POST/PATCH/DELETE /v1/events/{id}/agenda`; `GET /v1/agenda?from&to` (all events, for the menu); optional reminders. Fields mirror `AgendaItem` in `src/lib/eventTimeline.ts` |
| F-18 🟠 | **Bulk import** for items (barang), vendors, users | Web imports master data row by row via existing POSTs; items/vendors/users skipped (need many fields, photos, roles) | `POST /v1/{module}/import` taking an array (or CSV), returning per-row result `{row, ok, id?, error?}`; dry-run flag for validation; idempotent on code/name |
| F-20 🟠 | **Layout attachments + real-world settings** (photos and needed items on warehouse / event layout blocks and pins; aisle equipment; location prefix) [§16, §17] | Browser only: photos in IndexedDB of one browser, ids in the layout JSON | Upload endpoint (`POST /v1/files` → `{id, url}` or reuse event files), and in the layout payload: `equipment`, `locZone`, `shape.attach.images[{file_id, caption}]`, `shape.attach.items[{barang_gudang_id \| event_item_id, qty}]`, kind `pin`. Optional: server check that attached qty ≤ booked / stock. **Butuh API: menunggu PM/backend** |
| F-19 🟠 | **Export all pages** of server-paged lists (Users, Events, Warehouse inventory, Log) | Web exports only the loaded page and labels it "partial" | `GET …?export=csv` or `limit=all` with the same filters, or a streamed file endpoint |
| F-21 🟠 | **Event Parties** (Event Detail → Parties: who is involved and their role) | Browser only (`emi.eventParties.v1`) | Table `event_party`: id, event_id, name, role (client\|couple\|planner\|venue\|vendor\|crew\|mc\|photo\|music\|security\|other), role_note, company, phone, email, note, is_main, user_id? (optional link to a user), vendor_id? (optional link to Production/Rent/Outsource vendor), created_by/at, updated_at. `GET/POST /v1/events/{id}/parties`, `PATCH/DELETE /v1/parties/{id}`. **Butuh API: menunggu PM/backend** |
| F-22 🟠 | **RFID** (Setup → RFID: settings, readers/gates, tags, test read) | Browser only (`emi.rfid.v1`); dry-run matching only | Tables: `rfid_settings` (tenant: enabled, standard uhf\|nfc, mode unit\|line, epc_prefix, dedupe_seconds, min_rssi, read_counts_as_scan); `rfid_reader` (id, name, kind gate\|handheld\|desk, gudang_id, direction in\|out\|both, address, antennas, active, last_seen_at); `rfid_tag` (epc UNIQUE, barang_gudang_id, unit_no, status active\|lost\|retired, created_by/at); `rfid_read` (id, reader_id, epc, rssi, antenna, read_at, event_id?, applied). Endpoints: `GET/PUT /v1/rfid/settings`; `GET/POST/PATCH/DELETE /v1/rfid/readers`; `GET /v1/rfid/tags?barang_gudang_id=`, `POST /v1/rfid/tags` (bulk, refuse an EPC already on another row), `DELETE /v1/rfid/tags/{epc}`; `POST /v1/rfid/reads` (from reader middleware / handheld upload: dedupe + min RSSI server-side, returns matched rows, unknown, invalid); `POST /v1/events/{id}/rfid-apply` (apply a read batch as scan IN/OUT for that event, respecting QR type and R-1/R-2 rules). Reader connection: middleware (LLRP / vendor SDK) or reader HTTP push to `/v1/rfid/reads` with a reader key. **Butuh API: menunggu PM/backend** |


## D. Decisions still open (owner / backend)

1. B-03: should the item total include items currently out at events?
2. B-09: ownership model. Use `kepemilikan_id` and drop the label warehouses, or keep both?
3. F-10: deleting an event that has items: refuse, or return the items?
4. F-03: overdue events: their own tab only, or also in Upcoming / On Going?
5. F-05: rich text format.
6. Who may edit event layouts and checklists (all users, admins, or the event PIC)?
7. Expected return buffer: how many days after the event ends do items count as "back" (F-11, F-13)?

## E. Security (parked by the owner on 2026-11-26, listed so it is not forgotten)

- `src/service/axiosEmi.ts` contains a hard-coded production token. Move it to the server or an environment
  variable, and rotate the token.
- The server must not trust the `User-Id` header alone. Every request needs a valid token, and permissions must
  be checked on the server (see R-04).
- Staging credentials were shared in a chat on 2026-11-23. The account password should be changed.

---

## Done

| ID | Date | Backend version | Checked by |
|---|---|---|---|
| (part of B-02) event 85 `date_event` repaired | seen 2026-11-27 | ? | Claude (staging read) |

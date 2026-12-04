# Hand-off: Kontrak API untuk fitur baru (FE + BE)

Tanggal: 5 Des 2026 · Branch: `daniel-staging-web` · Penulis: Claude (bersama PM)

Dokumen ini untuk **dev FE dan dev BE**. Isinya: fitur baru apa saja yang sudah dibuat di web, mana yang sudah memakai API, mana yang masih **pratinjau di browser** dan butuh API, serta **kontrak API** (endpoint, request, response, aturan) yang diharapkan web. Bagian yang khusus untuk FE ditandai **[FE]**, khusus BE **[BE]**.

Sumber pendukung (sudah di repo):
- `docs/backend-requirements-2026-12-02.md`: prioritas kebutuhan backend.
- `docs/backend-notes.md`: daftar resmi B-, E-, R-, F-.
- `docs/api-backlog.md`: spesifikasi lama per fitur, §1–§17.
- Reproduksi bug: `docs/qa/reproduce-backend-bugs-2026-11-29.md` dan `docs/qa/reproduce-rules-2026-12-03.md`, beserta PDF-nya di `docs/qa/`.
- Kontrak yang sudah ditulis dalam TypeScript: `src/hooks/api/eventChecklistContract.ts`, `src/hooks/api/eventHistoryContract.ts`, `src/hooks/api/threeStarContract.ts`.

## Legenda status

| Tanda | Arti |
|---|---|
| 🟢 **API ada** | Web sudah memakai endpoint yang ada |
| 🟡 **Pratinjau** | Fitur jalan di web, data disimpan di browser (localStorage/IndexedDB) → **butuh API baru** |
| 🔴 **Bug API** | Endpoint ada, tapi perilakunya salah → **wajib diperbaiki BE** |
| 🆕 | Endpoint baru yang diusulkan di dokumen ini |
| P0–P3 | Prioritas (P0 = paling dulu) |

---

## 1. Konvensi umum [BE] [FE]

- **Base URL staging:** `https://booqable-staging.emi.web.id`.
- **Header auth** (sudah dipakai web): `user-id` dan `user-token`. Untuk super admin ditambah `SuperAdmin-Id`.
- **Bentuk respons** (sama seperti endpoint yang sudah ada):
  ```json
  { "success": true, "message": "ok", "data": { } }
  ```
- **List dengan halaman:** `?page=1&limit=100&search=&sort=asc&sort_by=name`. Respons-nya:
  ```json
  { "data": { "page": 1, "total_pages": 3, "total_records": 250, "record_per_page": 100, "data": [ ] } }
  ```
  - `record_per_page` **harus sama** dengan `limit` yang diminta.
  - `total_records` harus sama dengan jumlah baris yang bisa dibaca (lihat B-20).
- **Error:** HTTP 4xx dengan isi `{ "success": false, "message": "teks untuk user", "error_code": "KODE" }`. Web menampilkan `message` apa adanya.
- **Nilai data:**
  - Tanggal `YYYY-MM-DD`; waktu ISO 8601 dengan zona waktu (`2026-12-05T08:00:00+07:00`).
  - Uang dalam integer Rupiah (tanpa desimal); PPN dalam persen (`11`).
  - Id numerik, kecuali disebut lain.
- **Hak akses:** setiap endpoint baru harus mengecek tenant dan role. Endpoint "admin only" ditandai di bawah.

---

## 2. Indeks fitur

| # | Fitur (layar) | Route / tab web | File FE utama | Status data | Kontrak | Prioritas |
|---|---|---|---|---|---|---|
| 1 | Perbaikan stok & aturan tahap | Event Detail, Add Items, For Return | `EventDetailPage.tsx`, `EventLifecycleModal.tsx` | 🔴 Bug API | §3 | **P0** |
| 2 | Ketersediaan per tanggal | Add Items, Warehouse Hub | `EventDetailPage.tsx`, `lib/eventClashes.ts` | 🆕 belum ada | §4.1 | **P0** |
| 3 | Jadwal gudang (keluar/kembali/telat) | Warehouse Hub | `lib/warehouseHub.ts` | 🟢 dihitung di browser dari event | §4.2 | P1 |
| 4 | Riwayat barang | Warehouse Inventory → History | `lib/itemHistory.ts`, `ItemHistoryDrawer.tsx` | 🟢 dihitung di browser (lambat ±12 dtk) | §4.3 | P1 |
| 5 | Agenda / timeline event | Event Detail → Timeline, menu Event Agenda | `lib/eventTimeline.ts`, `EventTimelinePanel.tsx`, `EventAgendaPage.tsx` | 🟡 `emi.eventTimeline.v1` | §4.4 | P1 |
| 6 | Layout gudang + lampiran | Warehouse Layout, Hub map | `lib/warehouseLayout.ts`, `WarehouseLayoutPage.tsx`, `AttachPanel.tsx` | 🟡 `emi.whLayout.v1` + IndexedDB `emi-layout-images` | §4.5 | P1 |
| 7 | Layout event + lampiran | Event Detail → Layout | `lib/eventLayout.ts`, `EventLayoutPanel.tsx` | 🟡 `emi.eventLayout.v2` + IndexedDB | §4.5 | P1 |
| 8 | Upload file (foto) | dipakai #6, #7, checklist | `lib/layoutImages.ts` | 🆕 | §4.6 | P1 |
| 9 | Pihak terlibat (Parties) | Event Detail → Parties | `lib/eventParties.ts`, `EventPartiesPanel.tsx` | 🟡 `emi.eventParties.v1` | §4.7 | P1 |
| 10 | Keuangan proyek | Event Detail → Finance, menu Project Finance | `lib/financeStore.ts`, `EventFinancePanel.tsx`, `FinancePage.tsx` | 🟡 `emi.finance.v1` (biaya vendor 🟢) | §4.8 | P1 |
| 11 | Event Checklist v2 | Event Checklist, Event Detail → Checklist | `lib/checklistStore.ts`, `hooks/api/eventChecklistContract.ts` | 🟡 `emi.checklist.v2` | §4.9 | P2 |
| 12 | Riwayat aktivitas event | Event History | `hooks/api/eventHistoryContract.ts` | 🟡 dummy | §4.9 | P2 |
| 13 | 3 Star Protection (AI) | Event Detail → 3 Star, menu AI | `lib/threeStar.ts`, `hooks/api/threeStarContract.ts` | 🟡 `emi.threeStar.v1` (aturan lokal) | §4.9 | P2 |
| 14 | RFID (admin) | Setup → RFID | `lib/rfid.ts`, `RfidPage.tsx` | 🟡 `emi.rfid.v1` | §4.10 | P3 |
| 15 | Import massal / export semua | semua tabel (DataToolbar) | `lib/dataKit.ts`, `DataToolbar.tsx` | 🟢 import baris-per-baris; 🆕 massal | §4.11 | P2 |
| 16 | Hapus event dengan password | Events → Delete | `EventPage.tsx` | 🆕 (web memblokir hapus) | §4.12 | P1 |
| 17 | Vendor actions & sort | Production / Rent / Outsource | `VendorRowActions.tsx` | 🟢 tidak butuh API baru | — | — |
| 18 | Scan per QR Type | Event Detail scan | `EventDetailPage.tsx` | 🔴 R-2 | §3 | **P0** |

---

## 3. Perbaikan endpoint yang sudah ada (P0) [BE]

Prinsip: **stok per baris gudang** = `stok` (bebas) + `stock_used` (dibooking). Setiap operasi wajib memindahkan angka secara simetris dalam **satu transaksi database**.

| ID | Endpoint | Aturan baru | Error yang diharapkan |
|---|---|---|---|
| R-1 | `POST /v2/fix-list-item`, `PUT /v1/event/update` (ganti `status`) | Saat booking **jangan potong stok**, cukup cek ketersediaan. **Potong** saat event masuk tahap dengan `cutting_stock=true`, **kembalikan** bila event mundur dari tahap itu | `409 STOCK_NOT_ENOUGH` saat masuk tahap potong stok bila stok kurang |
| R-2 | `PUT /v1/fix-list-item/scan` | Baca `event.scan_type`. **GROUP:** 1 scan IN → `scan_in = qty`, 1 scan OUT → `scan_out = qty`. **INDIVIDUAL:** +1 per scan | `422 SCAN_EXCEEDS_QTY` |
| R-3 | `DELETE /v1/event/{id}` | Tolak bila masih ada baris booking dan `is_finished ≠ 1`, kecuali lewat §4.12 | `409 EVENT_HAS_BOOKINGS` |
| E-1 | `PUT /v3/fix-list-item` | Selisih qty dicek ke stok bebas; `stock_used` bergeser sebesar selisihnya | `422 STOCK_NOT_ENOUGH` |
| E-2 | `POST /v3/fix-list-item/finalize` (RETURN) | Kembalikan `scan_out` (unit yang benar-benar kembali). Sisanya `qty − scan_out` → status `missing` (karantina, lihat F-08) | — |
| E-3 | `DELETE /v1/fix-list-item/{id}` | Bila baris sudah `is_returned=1` atau event selesai: tolak, atau hapus tanpa menyentuh stok | `409 LINE_ALREADY_RETURNED` |
| E-4 | `DELETE /v1/event/{id}` | Bila diizinkan, lepas reservasi dan hapus baris + `fix-event-list` dalam satu transaksi | — |
| E-5 | `PUT /v1/fix-list-item/scan` | Sama dengan R-2 (tidak boleh melebihi qty) | `422 SCAN_EXCEEDS_QTY` |
| E-6 | `POST /v2/fix-list-item`, `PUT /v3/fix-list-item` | `qty` bilangan bulat > 0 | `422 QTY_INVALID` |
| E-7 | `POST /v1/event/create`, `PUT /v1/event/update` | `event_start ≤ event_end`; `date_event ≤ event_start` bila diisi | `422 DATE_RANGE_INVALID` |
| B-20 | `GET /v1/barang-gudang/detail` | `record_per_page` = `limit`; `total_records` = jumlah baris yang bisa dibaca | — |
| B-21 | `GET /v2/fix-list-item` | Tanpa batas 500, atau beri filter `event_id` / tanggal | — |

**[FE] setelah BE beres:** hapus pengaman sementara di web: batas qty di keranjang, cek stok sebelum Modify item, peringatan "belum di-scan kembali" di For Return, dan blokir hapus event. Pengaman ini cukup diganti dengan menampilkan `message` dari server. Lokasinya bisa dicari lewat komentar `QA 2026-11-29` / `QA 2026-12-03` di `EventDetailPage.tsx`, `EventLifecycleModal.tsx`, dan `EventPage.tsx`.

---

## 4. Kontrak API baru

### 4.1 Ketersediaan per tanggal 🆕 P0 [BE]
```
GET /v1/availability?barang_gudang_id=12&barang_gudang_id=15&start=2026-12-09&end=2026-12-11&exclude_event_id=65
```
```json
{ "success": true, "data": [
  { "barang_gudang_id": 12, "owned": 40, "booked_peak": 28, "available": 12,
    "clashes": [ { "event_id": 70, "event_name": "Gala PT X", "qty": 20, "from": "2026-12-08", "to": "2026-12-10" } ] }
] }
```
- Jendela booking satu event = `date_event` (load-in) sampai `event_end + buffer`. Buffer default 1 hari; nilainya keputusan PM.
- Validasi booking (`POST /v2/fix-list-item`) memakai perhitungan yang sama.

**[FE]:**
- Add Items: tab Available/Out of stock dan angka "Available stock" diambil dari endpoint ini untuk tanggal event.
- Ganti `lib/eventClashes.ts`: tampilkan bentrok hanya bila `available < qty`.

### 4.2 Jadwal gudang 🆕 P1 [BE]
```
GET /v1/gudang/{id}/schedule?from=2026-12-01&to=2026-12-14
```
```json
{ "data": [ { "type": "out", "date": "2026-12-09", "event_id": 65, "event_name": "BIMA + CLARA",
  "lines": [ { "fix_list_item_id": 1351, "barang_gudang_id": 12, "nama_barang": "Kursi Tiffany", "qty": 40, "scan_out": 0, "scan_in": 0, "area": "Ballroom" } ] } ] }
```
- `type`: `out` | `return` | `overdue`.
- **Overdue** = lewat `expected_return_date` dan masih ada unit di event. Aturan web: telat mulai **sehari setelah** event selesai.
- Field baru per baris booking: `expected_return_date` (default `event_end + 1`).

**[FE]:** `lib/warehouseHub.ts → fetchSchedule()` diganti satu panggilan ke endpoint ini.

### 4.3 Riwayat barang 🆕 P1 [BE]
```
GET /v1/barang-gudang/{id}/timeline?from=&to=&page=1&limit=50
```
```json
{ "data": { "page": 1, "total_pages": 1, "data": [
  { "type": "event", "at": "2026-11-10T08:00:00+07:00",
    "event": { "id": 65, "name": "BIMA + CLARA", "load_in": "2026-11-09", "start": "2026-11-10", "end": "2026-11-11", "lifecycle": "returned-completed" },
    "qty": 4, "scan_out": 4, "scan_in": 4, "scan_out_at": "…", "scan_in_at": "…", "returned": true, "transferred_out": false, "transferred_in": false },
  { "type": "opname", "at": "2026-11-20T10:00:00+07:00", "before": 40, "after": 38, "note": "2 rusak", "by": "Rina" },
  { "type": "manual_edit", "at": "…", "before": 38, "after": 40, "note": "", "by": "admin" },
  { "type": "moving_order", "at": "…", "qty": 5, "from_gudang": "Bali 70", "to_gudang": "Bali 66" }
] } }
```
- Perbaiki juga `GET /v1/barang-gudang-history/{id}` (sekarang selalu kosong, B-14).
- Baris stock opname perlu menyimpan `barang_gudang_id`.

**[FE]:** `lib/itemHistory.ts` (`buildEventIndex`, `fetchCounts`, `fetchChanges`) diganti hook `useItemTimeline(bgId)`. UI drawer tidak berubah.

### 4.4 Agenda / timeline event 🟡→🆕 P1 [BE]
Tabel `event_agenda`. Field-nya sama dengan tipe `AgendaItem` di `lib/eventTimeline.ts`.
```
GET    /v1/events/{eventId}/agenda
POST   /v1/events/{eventId}/agenda            (boleh array → tambah banyak sekaligus, untuk template persiapan)
PATCH  /v1/agenda/{id}
DELETE /v1/agenda/{id}
GET    /v1/agenda?from=2026-12-01&to=2026-12-31&type=vendor&pic_user_id=5   (menu Event Agenda, semua event)
```
```json
{ "id": 901, "event_id": 65, "date": "2026-12-01", "time": "10:00", "end_time": "11:00",
  "type": "vendor", "title": "Technical meeting", "detail": "", "pic": "Rina", "pic_user_id": 12,
  "location": "Hotel Mulia", "status": "planned", "created_by": 3, "created_at": "…", "updated_at": "…" }
```
- `type`: `client` | `vendor` | `internal` | `site` | `deadline` | `payment` | `other`.
- `status`: `planned` | `done` | `cancelled`.

**[FE]:** store `useAgenda/addAgenda/updateAgenda/removeAgenda` di `lib/eventTimeline.ts` diganti react-query hooks. Milestone gudang tetap dihitung dari data scan.

### 4.5 Layout gudang & layout event 🟡→🆕 P1 [BE]
Disimpan sebagai **dokumen JSON** per gudang dan per event. Struktur = tipe `Layout` (`lib/warehouseLayout.ts`) dan `EventPlan` (`lib/eventLayout.ts`).
```
GET /v1/gudang/{id}/layout                → { "data": { "layout": { …Layout… }, "version": 7, "updated_by": 3, "updated_at": "…" } }
PUT /v1/gudang/{id}/layout   body { "layout": {…}, "version": 7 }   → 409 LAYOUT_CONFLICT bila version di server sudah berubah
GET /v1/events/{id}/layout                → { "data": { "plan": { "spaces": [ { "id": "s1", "name": "Ballroom", "layout": {…} } ] }, "version": 3 } }
PUT /v1/events/{id}/layout   body { "plan": {…}, "version": 3 }
```
Bagian JSON yang perlu dipahami server:
- `equipment` (`manual` | `hand_pallet` | `reach` | `counterbalance`)
- `locZone` (awalan kode lokasi)
- `shape.attach.images[]` → `{ "file_id": 55, "caption": "" }`. Sekarang berisi id IndexedDB lokal; diganti `file_id` dari §4.6.
- `shape.attach.items[]` → `{ "barang_gudang_id": 12, "qty": 4 }` (gudang) atau `{ "fix_list_item_id": 1351, "qty": 4 }` (event)
- `kind: "pin"`

Validasi opsional: qty yang ditempel ≤ stok (gudang) atau ≤ booking (event).

**[FE]:**
- Ganti `useAllLayouts/saveLayout` dan `saveEventPlan` dengan GET/PUT.
- Tampilkan dialog "diubah orang lain" bila respons 409.
- Migrasi sekali jalan: unggah layout yang ada di browser (dengan konfirmasi user).

### 4.6 Upload file 🆕 P1 [BE]
```
POST   /v1/files   (multipart: file, purpose=layout|checklist|event|vendor)   → { "data": { "id": 55, "url": "https://…/55.jpg", "width": 1280, "height": 960, "size": 182000, "mime": "image/jpeg" } }
DELETE /v1/files/{id}
```
- Maksimal 2 MB, jenis jpg/png/webp. Web sudah memperkecil foto ke 1280 px, JPEG 0,75 sebelum upload.
- Boleh memakai ulang mekanisme Files event yang sudah ada (`/v1/event-files`).

**[FE]:**
- `lib/layoutImages.ts`: `putImage` → upload, `imageUrl` → `url`.
- Hapus `sweepOrphanImages` setelah migrasi.

### 4.7 Pihak terlibat (Parties) 🟡→🆕 P1 [BE]
Tabel `event_party`. Field-nya sama dengan tipe `Party` di `lib/eventParties.ts`.
```
GET    /v1/events/{eventId}/parties
POST   /v1/events/{eventId}/parties
PATCH  /v1/parties/{id}
DELETE /v1/parties/{id}
```
```json
{ "id": 77, "event_id": 65, "name": "Rina Kartika", "role": "planner", "role_note": "WO utama",
  "company": "Rina WO", "phone": "08123456789", "email": "rina@wo.id", "note": "Datang 06.00",
  "is_main": true, "user_id": null, "vendor_id": null, "created_at": "…", "updated_at": "…" }
```
- `role`: `client` | `couple` | `planner` | `venue` | `vendor` | `crew` | `mc` | `photo` | `music` | `security` | `other`.
- `user_id` opsional (link ke user EMI). `vendor_id` opsional (link ke vendor Production/Rent/Outsource).

**[FE]:** `useParties/addParty/updateParty/removeParty` diganti react-query hooks. Undo setelah hapus = `POST` ulang.

### 4.8 Keuangan proyek 🟡→🆕 P1 [BE]
Tabel:
- `event_finance (event_id, client_name, contract_amount, tax_rate, contract_includes_tax)`
- `invoice (id, no, event_id, kind term|extra, label, amount, tax, due_date, status draft|sent|paid, created_at)`
- `invoice_payment (id, invoice_id, amount, date, method, note)`
- `event_cost (id, event_id, category transport|crew|production|consumption|other, amount, note, date)`
- `extra_charge (id, event_id, type broken|lost|late|other, description, amount, invoice_id)`

```
GET/PUT /v1/events/{id}/finance                 (kontrak, pajak, klien)
POST    /v1/events/{id}/invoices                → nomor INV-YYMM-### DIBUAT SERVER (sekarang per browser → bisa dobel)
PATCH   /v1/invoices/{id} · POST /v1/invoices/{id}/payments · DELETE /v1/payments/{id}
GET/POST/PATCH/DELETE /v1/events/{id}/costs · /v1/events/{id}/extra-charges
GET     /v1/events/{id}/finance/summary         → { revenue, cost, vendor, manual, margin, margin_pct, billed, paid, outstanding, overpaid, overdue, due_soon }
GET     /v1/finance/summary?from&to             (menu Project Finance)
```
- Aturan web (sudah dites): piutang per invoice tidak pernah minus, kelebihan bayar dihitung terpisah, dan "hari ini" memakai tanggal lokal WIB.
- **Admin / role keuangan saja.**

**[FE]:** `lib/financeStore.ts` diganti hooks. Fungsi `summarize()` boleh tetap dipakai untuk pratinjau sebelum simpan.

### 4.9 Checklist v2, riwayat event, 3 Star 🟡→🆕 P2 [BE]
Kontrak sudah ditulis dalam TypeScript, silakan diikuti:
- `src/hooks/api/eventChecklistContract.ts`: grup, tugas, penugasan, bukti foto (pakai §4.6), laporan, tanda tangan, riwayat termasuk saat tugas di-untick, dan email admin.
- `src/hooks/api/eventHistoryContract.ts`: `GET /v1/event/{id}/activity` (siapa melakukan apa).
- `src/hooks/api/threeStarContract.ts`: settings, brief, `POST …/three-star/analyze` (LLM di server), dan status saran.

### 4.10 RFID 🟡→🆕 P3 [BE] — admin only
Tabel:
- `rfid_settings` (per tenant)
- `rfid_reader`
- `rfid_tag` (`epc` UNIQUE)
- `rfid_read`

Field-nya sama dengan tipe di `lib/rfid.ts`.
```
GET/PUT  /v1/rfid/settings          { enabled, standard: "uhf"|"nfc", mode: "unit"|"line", epc_prefix, dedupe_seconds, min_rssi, read_counts_as_scan }
GET/POST/PATCH/DELETE /v1/rfid/readers   { id, name, kind: "gate"|"handheld"|"desk", gudang_id, direction: "in"|"out"|"both", address, antennas, active, last_seen_at }
GET      /v1/rfid/tags?barang_gudang_id=12
POST     /v1/rfid/tags              [ { epc, barang_gudang_id, unit_no } ]  → { added, same, taken: [epc…], invalid: [epc…] }
DELETE   /v1/rfid/tags/{epc}
POST     /v1/rfid/reads             { reader_id, reads: [ { epc, rssi, antenna, read_at } ] } → { matched: [ { barang_gudang_id, count } ], unknown: [], invalid: [] }
POST     /v1/events/{id}/rfid-apply { read_batch_id, direction: "out"|"in" }  → scan IN/OUT mengikuti R-1/R-2
```
- Validasi EPC: UHF 24 atau 32 hex; NFC 8, 14, atau 20 hex.
- Dedupe dan sinyal minimum juga dihitung di server.
- Reader tersambung lewat middleware (LLRP/SDK vendor) yang mengirim ke `/v1/rfid/reads` dengan kunci reader.

**[FE]:** `lib/rfid.ts` (store) diganti hooks. Fungsi murni (`isValidEpc`, `makeEpc`, `parseReads`, `dedupeReads`, `resolveReads`) tetap dipakai untuk pratinjau.

### 4.11 Import massal & export semua 🆕 P2 [BE]
```
POST /v1/{barang|vendor|user|kategori-barang|satuan|area|sub-area|gudang}/import?dry_run=true
     body: { "rows": [ { … } ] }   → { "data": [ { "row": 2, "ok": true, "id": 501 }, { "row": 3, "ok": false, "error": "Nama sudah ada" } ] }
GET  /v1/{resource}?export=csv&<filter yang sama>   → file CSV semua halaman
```
**[FE]:**
- `DataToolbar` `ImportSpec.create` diganti satu panggilan massal.
- Export memakai `?export=csv` untuk tabel dengan paging server (Users, Events, Warehouse Inventory, Log); sekarang hanya halaman yang sedang dibuka.

### 4.12 Hapus event dengan password admin 🆕 P1 [BE]
```
DELETE /v1/event/{id}   body { "password": "…" }
```
- Tanpa password, event yang masih punya booking dan belum selesai ditolak dengan `409 EVENT_HAS_BOOKINGS` (R-3).
- Dengan password admin yang benar (password user yang sedang login): lepas semua reservasi, hapus baris, lalu hapus event, dalam satu transaksi.
- Password salah → `403 PASSWORD_WRONG`.

**[FE]:** di dialog hapus yang sedang diblokir (`EventPage.tsx`, `.del-blocked`), tambahkan kolom password dan tombol "Hapus dengan password".

---

## 5. Migrasi data dari browser [FE] [BE]

| Key browser | Ke endpoint | Cara |
|---|---|---|
| `emi.eventTimeline.v1` | §4.4 | Saat halaman dibuka dan server kosong: tawarkan "Unggah data dari browser ini" → POST per event |
| `emi.whLayout.v1` + IndexedDB `emi-layout-images` | §4.5 + §4.6 | Unggah foto dulu → ganti id lokal dengan `file_id` → PUT layout |
| `emi.eventLayout.v2` | §4.5 + §4.6 | Sama |
| `emi.eventParties.v1` | §4.7 | POST per event |
| `emi.finance.v1` | §4.8 | POST finance, invoice, payment, cost, extra (admin) |
| `emi.checklist.v2` | §4.9 | Sesuai `eventChecklistContract.ts` |
| `emi.threeStar.v1` | §4.9 | Settings + brief |
| `emi.rfid.v1` | §4.10 | Settings, reader, tag |
| `emi.pageSize.v1`, `emi.theme.v1`, `emi.sidebar.open.v1`, `emi-language` | — | Tetap di browser (preferensi tampilan) |

Setelah migrasi berhasil, FE menghapus key lokalnya dan mencatat perubahan itu di `docs/api-impact-log.md`.

---

## 6. Checklist serah terima

**BE**
- [ ] Sprint 1 (P0): §3 lulus. Tesnya pakai langkah di `docs/qa/reproduce-*.md`.
- [ ] Setiap endpoint baru: contoh request/response ditambahkan ke `docs/api-backlog.md`, error memakai `error_code` dari dokumen ini.
- [ ] Beri tahu FE begitu endpoint tersedia di staging.

**FE**
- [ ] Ganti store browser dengan react-query hooks per fitur (§4), satu PR per fitur.
- [ ] Hapus pengaman sementara P0 setelah BE beres (§3).
- [ ] Tambahkan migrasi sekali jalan (§5), lalu hapus key lokal.
- [ ] Setiap perubahan: update `docs/api-impact-log.md`, `docs/ui-changes.md`, `docs/update-history.md`.

**Keputusan PM yang masih terbuka** (memengaruhi kontrak):
- buffer hari kembali (§4.1, §4.2);
- kontrak termasuk PPN atau belum (§4.8);
- tag per unit atau per boks, dan merek reader (§4.10);
- siapa boleh mengedit layout, agenda, dan keuangan (role).

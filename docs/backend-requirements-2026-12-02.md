# Kebutuhan Backend — EMI Web (2026-12-02)

Dokumen ini merangkum **semua kebutuhan backend** dari fitur yang sudah dibangun di web (branch `daniel-staging-web`) dan bug yang ditemukan saat pengujian. Ditujukan untuk main dev / backend. Sumber rinci tetap di:

| Dokumen | Isi |
|---|---|
| `docs/backend-notes.md` | Daftar bug (B-, E-) dan fitur menunggu API (F-) — daftar resmi |
| `docs/api-backlog.md` | Spesifikasi per fitur (§1–§17) |
| `docs/qa/reproduce-backend-bugs-2026-11-29.md` + PDF bagian 6 | Langkah reproduksi bug E-1 … E-9 (UI + curl) |
| `docs/layout-research-2026-12-01.md` | Riset standar gudang & venue untuk layout |

**Aturan yang dipakai web (jangan diubah diam-diam):** semua fitur "preview" menyimpan data di browser (localStorage / IndexedDB) dan **tidak** memanggil API palsu. Begitu endpoint tersedia, web tinggal mengganti penyimpanannya. Field di bawah mengikuti tipe TypeScript yang sudah ada di web, supaya migrasi data dari browser ke server 1:1.

Legenda prioritas: **P0** = merusak data stok sekarang · **P1** = fitur baru sudah jadi di web, belum bisa dipakai bersama tim · **P2** = mempercepat / melengkapi · **P3** = perlu keputusan PM dulu.

---

## 1. Ringkasan urutan kerja yang disarankan

| Sprint | Isi | Kenapa |
|---|---|---|
| 1 (P0) | R-1, R-2, R-3, E-1, E-2, E-3, E-4, E-5, E-6, E-7, B-20, B-21 | Stok gudang bisa salah (tes: 6 unit tercatat 55, lalu 9 → 18). Semua fitur lain bergantung pada angka stok yang benar |
| 2 (P1) | F-11 ketersediaan per tanggal, F-13 jadwal gudang, F-16 riwayat barang | Inti model sewa (barang keluar–kembali). Web sekarang menebak dari tanggal event dan butuh ±12 detik untuk riwayat |
| 3 (P1) | F-20 layout + upload file, F-17 agenda event, F-14 keuangan proyek | Fitur sudah jadi di web, tapi data hanya ada di satu browser |
| 4 (P2) | F-18 import massal, F-19 export semua halaman, F-01 checklist, F-02 riwayat event, F-12 3 Star (AI) | Produktivitas |
| — (P3) | Keputusan PM di §6 | Menentukan aturan potong stok, scan, dll. |

---

## 2. P0 — Integritas stok (wajib duluan)

Semua sudah terbukti di staging dengan data QA- (lihat file reproduksi). Aturan umumnya: **satu sumber kebenaran untuk stok per baris gudang** = `stok` (bebas) + `stock_used` (dibooking) = stok dimiliki; setiap operasi harus memindahkan angka secara simetris dan atomik (transaksi DB).

| ID | Endpoint | Aturan yang harus dipenuhi | Tes penerimaan |
|---|---|---|---|
| E-1 | `PUT /v3/fix-list-item` | Selisih `qty_baru − qty_lama` dicek ke stok bebas; `stock_used` dan `stok` bergeser sebesar selisih. Tolak 422 `"stok barang gudang tidak mencukupi"` bila kurang (sama seperti create) | Edit 1→50 (stok 6) → 422. Edit 2→5 → `stock_used` +3 |
| E-2 | `POST /v3/fix-list-item/finalize` (RETURN) | Kembalikan `scan_out` (unit yang benar-benar kembali), bukan `qty`. Sisa `qty − scan_out` → status *missing* (lihat F-08 / laporan rusak-hilang) dan tetap tercatat | Booking 4, kembali 3 → stok +3, 1 missing |
| E-3 | `DELETE /v1/fix-list-item/{id}` | Jika baris sudah `is_returned=1` atau event `is_finished=1`: tolak, atau hapus tanpa menyentuh stok | Hapus setelah return → stok tidak berubah |
| E-4 | `DELETE /v1/event/{id}` | Lepas reservasi + hapus/soft-delete baris dan `fix-event-list` milik event, dalam satu transaksi. Atau tolak bila masih ada booking (keputusan F-10) | Booking 2 lalu hapus event → `stock_used` kembali 0 |
| E-5 | `PUT /v1/fix-list-item/scan` | IN: tolak bila `scan_in ≥ qty`. OUT: tolak bila tidak ada unit di event | Scan IN ke-5 untuk qty 4 → 422 |
| E-6 | `POST /v2/fix-list-item`, `PUT /v3/fix-list-item` | `qty` bilangan bulat > 0 | qty 0 / −3 → 422 |
| E-7 | `POST /v1/event/create`, `PUT /v1/event/update` | `event_start ≤ event_end`; `date_event` (load-in) ≤ `event_start` bila diisi (konfirmasi PM) | end < start → 422 |
| B-20 | `GET /v1/barang-gudang/detail` | `record_per_page` = `limit` yang diminta (atau beri tahu batas maksimal); `total_records` harus sama dengan jumlah baris yang bisa dibaca semua halaman (sekarang 1.940 vs 1.912) | Jumlah semua halaman = total, tanpa duplikat |
| B-21 | `GET /v2/fix-list-item` | Hilangkan batas 500 atau sediakan filter tanggal/event | Total = jumlah di DB |
| B-22/23/24 | data lama | Script perbaikan data: scan tidak masuk akal (46 baris), baris yatim (106), `stock_used` > stok (3) | Laporan sebelum/sesudah |

Format error yang diharapkan web (sudah dipakai di beberapa endpoint): `{ "success": false, "message": "<teks untuk user>", "error_code": "<KODE>" }` dengan HTTP 4xx. Web menampilkan `message` apa adanya.

---

## 3. P1 — Fitur baru yang sudah jadi di web

### 3.1 F-11 Ketersediaan barang per tanggal (prioritas tertinggi P1)
Model bisnis = barang dipinjamkan ke event lalu kembali, jadi "stok tersedia" harus dihitung **untuk tanggal event**, bukan stok di rak hari ini.

- `GET /v1/availability?barang_gudang_id[]=…&start=YYYY-MM-DD&end=YYYY-MM-DD&exclude_event_id=`
  → `[{ barang_gudang_id, owned, booked_peak, available, clashes: [{ event_id, event_name, qty, from, to }] }]`
- Jendela booking satu event = `date_event` (load-in) s/d `event_end` + buffer hari kembali (keputusan PM §6).
- `POST /v2/fix-list-item` sebaiknya memakai perhitungan yang sama (bukan stok rak hari ini).
- Web: tab "Available / Out of stock" di Add Items dan label bentrok akan memakai ini.

### 3.2 F-13 Jadwal gudang (Warehouse Hub)
Sekarang web menebak jadwal keluar/kembali dari tanggal event dan membaca setiap event satu per satu.
- `GET /v1/gudang/{id}/schedule?from&to` → `[{ type: "out"|"return"|"overdue", date, event_id, event_name, lines: [{ fix_list_item_id, nama_barang, qty, scan_out, scan_in, area }] }]`
- Field baru per baris booking: `expected_return_date` (default `event_end + buffer`).
- "Overdue" = lewat `expected_return_date` dan masih ada unit di event (`scan_in − scan_out > 0` dalam istilah sistem sekarang). Web sudah memakai aturan "telat mulai sehari setelah event selesai" — samakan.

### 3.3 F-16 Riwayat barang (Warehouse Inventory → History)
Sekarang dibangun di browser dari semua event (±12 detik pertama kali).
- `GET /v1/barang-gudang/{id}/timeline?from&to&page&limit` → urut terbaru:
  `{ type: "event"|"moving_order"|"opname"|"manual_edit", at, event?: { id, name, load_in, start, end, lifecycle }, qty, scan_out, scan_in, scan_out_at, scan_in_at, returned, transferred_out, transferred_in, before?, after?, note?, by? }`
- Perbaiki `GET /v1/barang-gudang-history/{id}` (selalu kosong, B-14).
- Baris stock opname perlu `barang_gudang_id` (sekarang dicocokkan dari nama + gudang).

### 3.4 F-20 Layout gudang & layout event + lampiran foto/barang
Data sekarang: localStorage `emi.whLayout.v1` (per gudang) dan `emi.eventLayout.v2` (per event, beberapa ruang), foto di IndexedDB `emi-layout-images`.

**Tabel / dokumen** (JSON per layout sudah cukup; struktur = tipe `Layout` di `src/lib/warehouseLayout.ts`):
- `warehouse_layout`: `gudang_id` (unik), `layout_json`, `updated_by`, `updated_at`, `version` (untuk cek bentrok edit bersamaan).
- `event_layout`: `event_id` (unik), `plan_json` (`{ spaces: [{ id, name, layout }] }`), `updated_by`, `updated_at`, `version`.

**Endpoint:**
- `GET/PUT /v1/gudang/{id}/layout`, `GET/PUT /v1/events/{id}/layout` — PUT mengirim `version`; bila berubah di server → 409 dan web menampilkan "diubah orang lain".
- `POST /v1/files` (multipart, maks 2 MB, jpg/png/webp) → `{ id, url, width, height }`; `DELETE /v1/files/{id}`. Bisa memakai ulang mekanisme Files event yang sudah ada.
- Isi layout yang perlu dipahami server (untuk validasi opsional): `equipment` (`manual|hand_pallet|reach|counterbalance`), `locZone` (awalan kode lokasi, mis. `GD1`), `shape.attach.images: [{ file_id, caption }]`, `shape.attach.items: [{ barang_gudang_id | fix_list_item_id, qty }]`, `kind: "pin"`.
- Validasi opsional di server: jumlah barang yang ditempel ≤ stok (gudang) / ≤ booking (event).
- Opsional: `GET /v1/gudang/{id}/locations.csv` (kode lokasi rak untuk label) — web sudah bisa membuatnya sendiri.

**Migrasi:** saat endpoint siap, web mengunggah layout dari browser sekali (dengan konfirmasi user), foto diunggah ke `/v1/files` dan id lokal diganti `file_id`.

### 3.5 F-17 Agenda / timeline event
Data sekarang: localStorage `emi.eventTimeline.v1`. Struktur = `AgendaItem` di `src/lib/eventTimeline.ts`.
- Tabel `event_agenda`: `id, event_id, date, time, end_time, type (client|vendor|internal|site|deadline|payment|other), title, detail, pic, pic_user_id?, location, status (planned|done|cancelled), created_by, created_at, updated_at`.
- `GET/POST /v1/events/{id}/agenda`, `PATCH/DELETE /v1/agenda/{id}`, `GET /v1/agenda?from&to&type&pic` (menu Event Agenda, semua event).
- Opsional: pengingat (email/push) H-1.
- Milestone gudang (load-in, keluar pertama, semua kembali) tetap dihitung dari data scan — tidak perlu disimpan.

### 3.6 F-14 Keuangan proyek (Project Finance)
Data sekarang: localStorage `emi.finance.v1`. Biaya vendor (rental + outsource) sudah dari API asli.
- Tabel: `event_finance (event_id, client_name, contract_amount, tax_rate, contract_includes_tax?)`, `invoice (id, no, event_id, kind term|extra, label, amount, tax, due_date, status draft|sent|paid, created_at)`, `invoice_payment (id, invoice_id, amount, date, method, note)`, `event_cost (id, event_id, category transport|crew|production|consumption|other, amount, note, date)`, `extra_charge (id, event_id, type broken|lost|late|other, description, amount, invoice_id?)`.
- Nomor invoice `INV-YYMM-###` **dibuat server** (sekarang per browser → bisa dobel).
- Hak akses: hanya role tertentu yang boleh melihat/mengubah keuangan (keputusan PM).
- Ringkasan per event: `GET /v1/events/{id}/finance/summary` (pendapatan, biaya, margin, piutang, jatuh tempo, kelebihan bayar). Aturan web: piutang per invoice tidak pernah minus; kelebihan bayar ditampilkan terpisah.

### 3.7 Kit data: import & export (F-18, F-19)
- Import massal: `POST /v1/{barang|vendor|user}/import` menerima array (atau CSV), opsi `dry_run=true`, respons per baris `{ row, ok, id?, error? }`, idempoten pada `code`/`email`. Web sekarang import Kategori/Satuan/Area/Sub Area/Gudang baris per baris via POST yang ada (300 baris ≈ 10–30 detik).
- Export semua halaman: `GET …?export=csv` atau `limit=all` dengan filter sama, untuk Users, Events, Warehouse Inventory, Log (sekarang hanya halaman yang dimuat, diberi label "sebagian").

---

## 4. P2 — Fitur lain yang menunggu API (sudah tercatat sebelumnya)

| ID | Fitur | Kebutuhan singkat (detail di `api-backlog.md`) |
|---|---|---|
| F-01 | Event Checklist v2 | Tabel checklist + grup + penugasan + bukti foto + email admin (`eventChecklistContract.ts`) |
| F-02 | Riwayat aktivitas event | `event_activity` + `GET /v1/event/{id}/activity` |
| F-04 | Filter kalender event | Field stage, lifecycle, PIC, gudang di respons kalender |
| F-06 | Jumlah tab stok yang tepat | Filter `in_stock` + jumlah di `/v2/barang-gudang/detail` |
| F-08 | Return / transfer sebagian | Lifecycle + endpoint baru (terkait E-2) |
| F-09 | PIC sebagai user | `pic_user_id` opsional di event & agenda |
| F-12 | 3 Star Protection (AI) | Settings, brief, `POST …/three-star/analyze` (LLM), status saran |

---

## 5. Data yang sekarang hanya ada di browser (perlu dipindah ke server)

| Key browser | Fitur | Endpoint tujuan |
|---|---|---|
| `emi.checklist.v2` | Event Checklist | F-01 |
| `emi.threeStar.v1` | 3 Star | F-12 |
| `emi.finance.v1` | Project Finance | F-14 |
| `emi.whLayout.v1` + IndexedDB `emi-layout-images` | Layout gudang + foto | F-20 |
| `emi.eventLayout.v2` (+ v1 lama) | Layout event + foto | F-20 |
| `emi.eventTimeline.v1` | Agenda event | F-17 |
| `emi.pageSize.v1`, `emi.whHub.warehouse.v1`, `emi.theme.v1`, `emi-language` | Preferensi tampilan | Tidak perlu (tetap di browser) |

---

## 6. Keputusan PM yang memengaruhi backend (P3)

**Sudah diputuskan PM (2026-12-03), lihat `docs/qa/reproduce-rules-2026-12-03.md`:** (1) stok dipotong di tahap dengan `cutting_stock = true` → bug R-1; (2) arti 1 scan mengikuti pengaturan QR Type event (GROUP = per baris, INDIVIDUAL = per unit) → bug R-2; (8) event yang masih punya booking tidak boleh dihapus sebelum selesai, atau harus pakai password → bug R-3 + endpoint password (Butuh API).


1. Stok dipotong **saat booking** (perilaku sekarang) atau di tahap "on preparing items" (`cutting_stock`)? Tidak ada tahap dengan `stock_return` — stok hanya kembali lewat For Return. (E-9)
2. **1 scan = 1 unit atau 1 baris?** Web menganggap baris selesai setelah 1 scan; server menghitung per unit. (E-5, W-9)
3. Booking melebihi stok gudang **tidak boleh**? (web sudah membatasi)
4. Buffer hari setelah event sebelum barang dihitung telat (F-11, F-13).
5. Nilai kontrak termasuk PPN atau belum? (web: belum termasuk)
6. Apakah tahap "Postphone Very Long…" memang wajib dilewati setiap event?
7. Kolom "Item stock" di form barang baru: hapus, atau jadikan stok awal gudang? (E-8)
8. Hapus event yang masih punya booking: tolak, atau lepas stok otomatis? (E-4, F-10)
9. Siapa boleh mengedit layout, agenda, dan keuangan (hak akses per role)?
10. Peralatan & awalan kode lokasi per gudang; meja Ø150 = 8 atau 10 tamu; jarak antar-meja 1,5 m (F-20).

---

## 7. Checklist serah terima untuk backend

- [ ] Sprint 1: semua tes penerimaan di §2 lulus di staging (pakai langkah di file reproduksi).
- [ ] Setiap endpoint baru: contoh request/response ditulis di `docs/api-backlog.md`, error memakai format `{success:false,message,error_code}`.
- [ ] Beri tahu web saat endpoint siap → web mengganti penyimpanan browser, mencatat di `docs/api-impact-log.md`.
- [ ] Tidak ada perubahan nama field / payload yang sudah dipakai web tanpa pemberitahuan.

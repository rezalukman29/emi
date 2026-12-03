# Uji lanjutan 2026-12-03: aturan stok, scan & hapus event (prosedur reproduksi)

Mengikuti keputusan PM 3 Des 2026. Staging, data QA- (sudah dihapus). PDF: `docs/qa/EMI-Laporan-Uji-Lanjutan-2026-12-03.pdf`.

## R-1 · Stok dipotong saat booking, bukan di tahap yang cutting_stock = true (🔴 Kritis)

> Aturan PM (3 Des 2026): stok dipotong **di tahap yang pengaturan cutting stock-nya true** (di staging: "on preparing items").

1. Buat event (tahap 1, cutting_stock=false):

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v1/event/create' \
  -H 'user-id: ' -H 'user-token: ' -H 'content-type: application/json' \
  -d '{"description": "QA repro", "name": "QA-REPRO GROUP", "event_start": "2027-04-10", "event_end": "2027-04-11", "date_event": "2027-04-09", "PIC": "222222", "event_code": "QAR", "is_complete": 0, "is_finished": 0, "status": 1, "files": "", "address": "QA", "location_id": 1, "type": "", "latitude": "", "longitude": "", "event_running": "", "notes": "QA", "scan_type": "GROUP", "images": ""}'
```

2. Buat pasangan area (catat <FEL>):

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v1/fix-event-list' \
  -H 'user-id: ' -H 'user-token: ' -H 'content-type: application/json' \
  -d '{"list_id": 36, "event_id": "", "sub_list_id": 78}'
```

3. Booking 4 unit (UI: Add Item) atau:

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v2/fix-list-item' \
  -H 'user-id: ' -H 'user-token: ' -H 'content-type: application/json' \
  -d '{"fix_event_list_id": "", "barang_gudang_id": "", "qty": 4, "scan_in": 0, "scan_out": 0, "notes": "QA", "pic": "", "input_by": "QA", "image": null, "event_status_id": 1, "additional_code": "", "ownerships": {"ihc": false, "ihp": false, "outsource": false}, "is_checking": 0, "is_ware_house_item": 0}'
```

4. Cek stok.
5. Pindah ke tahap 2 "on preparing items" (UI: Next) atau:

```bash
curl -X PUT 'https://booqable-staging.emi.web.id/v1/event/update' \
  -H 'user-id: ' -H 'user-token: ' -H 'content-type: application/json' \
  -d '{"id": "", "…": "field lain sama seperti saat create", "status": 2}'
```

6. Cek stok lagi.

- **Seharusnya:** Langkah 4: stok_gudang **6**, used 0 (belum dipotong). Langkah 6: stok_gudang **2**, used 4.
- **Yang terjadi:** Langkah 4 sudah **2 / used 4** (dipotong saat booking). Langkah 6 tidak berubah (2 / 4). Sama pada event GROUP dan INDIVIDUAL.
- **Arah perbaikan:** Saat booking hanya catat kebutuhan; potong stok saat event masuk tahap dengan `cutting_stock=true` (dan kembalikan bila event mundur dari tahap itu). Tetap cek ketersediaan saat booking agar tidak overbook. Dialog web "Confirm & Cut Stock" lalu tidak lagi berlabel preview.

## R-2 · Pengaturan QR Type (GROUP / INDIVIDUAL) diabaikan saat scan (🟠 Tinggi)

> Aturan PM: arti 1 scan mengikuti pengaturan — per unit atau per barang. Di web pengaturannya adalah **QR Type** pada form event (`scan_type`): **GROUP** = 1 scan untuk seluruh baris, **INDIVIDUAL** = 1 scan per unit.

1. Buat dua event identik, satu `scan_type: "GROUP"`, satu `"INDIVIDUAL"`; booking 4 unit di masing-masing (langkah R-1).
2. Pindah ke tahap 4 "waiting scan in":

```bash
curl -X PUT 'https://booqable-staging.emi.web.id/v1/event/update' \
  -H 'user-id: ' -H 'user-token: ' -H 'content-type: application/json' \
  -d '{"id": "", "…": "field lain sama seperti saat create", "status": 4}'
```

3. Scan masuk 2× (UI: tombol Scan) atau:

```bash
curl -X PUT 'https://booqable-staging.emi.web.id/v1/fix-list-item/scan' \
  -H 'user-id: ' -H 'user-token: ' -H 'content-type: application/json' \
  -d '{"id": "", "type": "IN"}'
```

4. Lihat baris:

```bash
curl -X GET 'https://booqable-staging.emi.web.id/v3/fix-list-item-event?event_id=&order=asc' \
  -H 'user-id: ' -H 'user-token: ' -H 'content-type: application/json'
```

5. Pindah ke tahap 6 "waiting scan out", scan OUT 2×, lihat baris lagi.

- **Seharusnya:** GROUP: scan pertama langsung `scan_in = 4` (seluruh baris), scan kedua ditolak / tidak menambah. INDIVIDUAL: `scan_in` 1 lalu 2.
- **Yang terjadi:** Kedua tipe sama persis: IN → in 1, in 2; OUT → in 1/out 1, in 0/out 2. Server selalu menghitung per unit.
- **Arah perbaikan:** Di `PUT /v1/fix-list-item/scan`: baca `event.scan_type`; GROUP → set scan_in = qty (atau scan_out = qty) sekali scan; INDIVIDUAL → +1 per scan dan tolak bila melebihi qty (E-5).

## R-3 · Event yang masih punya booking bisa dihapus (🔴 Kritis)

> Aturan PM: event yang masih punya booking **tidak boleh dihapus** sebelum diselesaikan (For Return), atau harus memasukkan **password**.

1. Event dengan booking 4 unit, belum selesai (langkah R-1).
2. Hapus event:

```bash
curl -X DELETE 'https://booqable-staging.emi.web.id/v1/event/' \
  -H 'user-id: ' -H 'user-token: ' -H 'content-type: application/json'
```

3. Cek stok dan baris event:

```bash
curl -X GET 'https://booqable-staging.emi.web.id/v3/fix-list-item-event?event_id=&order=asc' \
  -H 'user-id: ' -H 'user-token: ' -H 'content-type: application/json'
```


- **Seharusnya:** Ditolak 422 ("Event masih punya booking, selesaikan dulu"), kecuali disertai password admin yang benar.
- **Yang terjadi:** `success:true, "delete event"`. Stok tetap **2 / used 4** (terkunci), baris booking tertinggal. Stok baru kembali setelah baris yatim itu dihapus manual: `DELETE /v1/fix-list-item/<LINE>`.
- **Arah perbaikan:** Di `DELETE /v1/event/{id}`: tolak bila ada baris booking dan event belum `is_finished=1`. Endpoint baru untuk override: mis. `DELETE /v1/event/{id}` dengan body `{ "password": "…" }` (verifikasi password user yang login, role admin), lalu lepas semua reservasi + hapus baris dalam satu transaksi. Web sudah memblokir hapus (W-14); kolom password menunggu endpoint ini.

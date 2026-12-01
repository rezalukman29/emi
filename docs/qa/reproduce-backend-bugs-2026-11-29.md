# Cara reproduksi bug backend (E2E 2026-11-29)

Dijalankan di staging dengan data `QA-` lalu dihapus. Ganti `<…>` dengan id dari respons sebelumnya. Header `user-id` / `user-token` dari web staging. **Jangan di production.**

## Persiapan (dipakai semua skenario)

1. Login ke web staging sebagai admin tenant; ambil header `user-id` dan `user-token` dari request mana pun di DevTools → Network (jangan pakai token production).
2. Buat barang uji. UI: Inventory → New Item (nama `QA-REPRO Kursi`, unit pcs, kategori bebas). Atau API:

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v1/barang' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"nama": "QA-REPRO Kursi", "detail": "", "code": "QAREPRO1", "kategori_id": 9, "satuan_id": 1, "stok": 6, "panjang": "", "lebar": "", "tinggi": "", "berat": "", "lantai": "", "lorong": "", "rack": "", "description": "QA repro, safe to delete"}'
```

3. Isi stok gudang 6 unit. UI: Warehouse Inventory → New → pilih barang → Stock 6, Minimum 1, Warehouse Testing123. Atau API (ganti `barang_id` dengan id dari langkah 2):

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v1/barang-gudang' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"stok": 6, "gudang_id": 29, "kode": "", "keyname": "", "asile": "", "rack": "", "level": "", "stok_minimum": 1, "lantai": "", "lorong": "", "flag_1": "", "flag_2": "", "valuation": "", "barang_id": "<BARANG_ID>", "code": ""}'
```

4. Catat `barang_gudang_id` dari respons (contoh di tes kami: 3116). Ini **<BG>**.
5. Buat event. UI: Event → New Event (isi semua field wajib). Atau API:

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v1/event/create' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"description": "QA repro", "name": "QA-REPRO Event", "event_start": "2027-03-10", "event_end": "2027-03-11", "PIC": "222222", "event_code": "QAR", "is_complete": 0, "is_finished": 0, "status": 1, "files": "", "address": "QA", "location_id": 1, "type": "", "latitude": "", "longitude": "", "event_running": "", "notes": "QA", "scan_type": "GROUP", "date_event": "2027-03-09", "images": ""}'
```

6. Buat pasangan area event (list 36 = "Area 22 up", sub list 78 di staging). Catat `data.id` = **<FEL>**:

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v1/fix-event-list' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"list_id": 36, "event_id": "<EVENT_ID>", "sub_list_id": 78}'
```

7. **Cara cek stok** setiap langkah (dua angka yang dipakai di laporan):

```bash
curl -X GET 'https://booqable-staging.emi.web.id/v1/barang-gudang/detail?page=1&limit=10&search=QA-REPRO%20Kursi' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json'
```

8. Lihat field `stok_gudang` (stok bebas di gudang) dan `stock_used` (sedang dibooking). Detail satu baris: `GET /v1/barang-gudang/<BG>` → `data.barang_gudang.stok`. Stok yang dimiliki = `stok_gudang + stock_used` = 6.

## E-1 · Ubah jumlah booking tidak dicek ke stok & tidak menyesuaikan stok yang dipotong (🔴 Kritis)

**Kondisi awal:** Persiapan selesai. Stok awal: stok_gudang 6, stock_used 0.

1. Booking 1 unit. Catat `data.id` = <LINE>. Cek stok → **5 / used 1** (benar).

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v2/fix-list-item' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"fix_event_list_id": "<FEL>", "barang_gudang_id": "<BG>", "qty": 1, "scan_in": 0, "scan_out": 0, "notes": "QA", "pic": "", "input_by": "QA", "image": null, "event_status_id": 1, "additional_code": "", "ownerships": {"ihc": false, "ihp": false, "outsource": false}, "is_checking": 0, "is_ware_house_item": 0}'
```

2. Ubah jumlah jadi 50 (lebih besar dari stok 6). UI: Event Detail → klik barang → ⋯ → Modify item → Qty 50 → Save (sebelum perbaikan web W-7). Atau API:

```bash
curl -X PUT 'https://booqable-staging.emi.web.id/v3/fix-list-item' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"id": "<LINE>", "list_id": 36, "sub_list_id": 78, "qty": 50, "pic": "", "notes": "QA", "ownerships": {"ihc": false, "ihp": false, "outsource": false}}'
```

3. Cek stok.
4. Hapus baris booking itu (UI: klik barang → Remove).

```bash
curl -X DELETE 'https://booqable-staging.emi.web.id/v1/fix-list-item/<LINE>' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json'
```

5. Cek stok lagi.

- **Seharusnya:** Langkah 2 ditolak ("stok tidak mencukupi", seperti saat create) ATAU stock_used naik ke 50 jika diizinkan. Setelah hapus, stok kembali ke 6.
- **Yang terjadi:** Langkah 2: `success:true, "barang event updated"`, qty baris = 50, tapi stok tetap 5 / used 1. Setelah hapus: **stok_gudang 55**, used 0 (stok palsu +49). Varian: ubah 2 → 5 juga diterima tapi used tetap 2; setelah Return stok jadi **9** padahal dimiliki 6.
- **Arah perbaikan:** Handler `PUT /v3/fix-list-item`: hitung selisih qty baru − qty lama, cek terhadap stok bebas, lalu sesuaikan `stock_used`/stok gudang sebesar selisih itu.

## E-2 · Return mengembalikan jumlah booking, bukan jumlah yang di-scan kembali (🔴 Kritis)

**Kondisi awal:** Persiapan selesai. Booking 4 unit (stok 2 / used 4).

1. Booking 4 unit → <LINE>.

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v2/fix-list-item' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"fix_event_list_id": "<FEL>", "barang_gudang_id": "<BG>", "qty": 4, "scan_in": 0, "scan_out": 0, "notes": "QA", "pic": "", "input_by": "QA", "image": null, "event_status_id": 1, "additional_code": "", "ownerships": {"ihc": false, "ihp": false, "outsource": false}, "is_checking": 0, "is_ware_house_item": 0}'
```

2. Pindahkan event ke tahap "waiting scan in" (UI: tombol Next sampai tahap itu), lalu scan masuk 4× (UI: tombol Scan di kartu barang, atau API):

```bash
curl -X PUT 'https://booqable-staging.emi.web.id/v1/fix-list-item/scan' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"id": "<LINE>", "type": "IN"}'
```

3. Pindah ke tahap "waiting scan out", scan kembali hanya **3×** (1 unit dianggap hilang):

```bash
curl -X PUT 'https://booqable-staging.emi.web.id/v1/fix-list-item/scan' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"id": "<LINE>", "type": "OUT"}'
```

4. Tutup event (UI: Next sampai Finish Total → Close & Start Checking), atau API:

```bash
curl -X PUT 'https://booqable-staging.emi.web.id/v1/event/update' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"id": "<EVENT_ID>", "…": "semua field event seperti saat create", "status": 13, "is_complete": 1, "is_finished": 0}'
```

5. Tandai barang sudah dicek (UI: Start Checking → Mark checked), atau API:

```bash
curl -X PUT 'https://booqable-staging.emi.web.id/v3/fix-list-item/check' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '[{"id": "<LINE>", "checked": true, "note": "QA"}]'
```

6. Kembalikan (UI: For Return → Return → Confirm return), atau API:

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v3/fix-list-item/finalize' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"event_id": "<EVENT_ID>", "items": [{"id": "<LINE>", "action": "RETURN"}]}'
```

7. Cek stok.

- **Seharusnya:** Stok bertambah 3 (yang benar-benar kembali) → stok_gudang 5; 1 unit ditandai hilang/menunggu.
- **Yang terjadi:** `finalize success`, **stok_gudang 6**, used 0 — unit yang hilang ikut dihitung kembali. Baris: q4 / out3.
- **Arah perbaikan:** Handler `POST /v3/fix-list-item/finalize` action RETURN: pakai `scan_out` (unit kembali), bukan `qty`. Catatan istilah: di sistem ini `scan_in` = masuk ke event, `scan_out` = keluar dari event / kembali ke gudang.

## E-3 · Hapus baris barang setelah event dikembalikan menambah stok lagi (🔴 Kritis)

**Kondisi awal:** Selesaikan skenario E-2 (event sudah finalize RETURN, stok_gudang 6).

1. Hapus baris yang sudah di-return:

```bash
curl -X DELETE 'https://booqable-staging.emi.web.id/v1/fix-list-item/<LINE>' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json'
```

2. Cek stok.

- **Seharusnya:** Stok tidak berubah (6), atau hapus ditolak karena event sudah selesai.
- **Yang terjadi:** `delete fixListItem` dan stok bertambah sebesar qty baris. Di tes kami: **9 → 18** (dua baris, qty 4 dan 5).
- **Arah perbaikan:** Handler `DELETE /v1/fix-list-item/{id}`: jangan kembalikan stok kalau baris sudah `is_returned=1`/event finished; atau tolak hapus.

## E-4 · Hapus event tidak melepas stok yang dibooking (🔴 Kritis)

**Kondisi awal:** Persiapan selesai. Event baru tahap "Created by admin up".

1. Booking 2 unit → stok 4 / used 2.

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v2/fix-list-item' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"fix_event_list_id": "<FEL>", "barang_gudang_id": "<BG>", "qty": 2, "scan_in": 0, "scan_out": 0, "notes": "QA", "pic": "", "input_by": "QA", "image": null, "event_status_id": 1, "additional_code": "", "ownerships": {"ihc": false, "ihp": false, "outsource": false}, "is_checking": 0, "is_ware_house_item": 0}'
```

2. Hapus event (UI: Event → hapus; atau API):

```bash
curl -X DELETE 'https://booqable-staging.emi.web.id/v1/event/<EVENT_ID>' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json'
```

3. Cek stok dan baris event:

```bash
curl -X GET 'https://booqable-staging.emi.web.id/v3/fix-list-item-event?event_id=<EVENT_ID>&order=asc' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json'
```


- **Seharusnya:** Stok kembali 6 / used 0; baris booking ikut terhapus.
- **Yang terjadi:** `delete event`, tapi stok tetap **4 / used 2** dan baris booking masih ada (yatim).
- **Arah perbaikan:** Handler `DELETE /v1/event/{id}`: hapus/soft-delete baris + lepas reservasi, atau tolak jika masih ada booking.

## E-5 · Scan melebihi jumlah booking diterima (🟠 Tinggi)

**Kondisi awal:** Booking 4 unit, event di tahap "waiting scan in".

1. Scan masuk 5×:

```bash
curl -X PUT 'https://booqable-staging.emi.web.id/v1/fix-list-item/scan' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"id": "<LINE>", "type": "IN"}'
```

2. Lihat baris: `GET /v3/fix-list-item-event?event_id=<EVENT_ID>`

- **Seharusnya:** Scan ke-5 ditolak (422).
- **Yang terjadi:** Semua sukses; **scan_in 5 untuk qty 4**. Di web, kartu barang juga sudah dianggap selesai setelah 1 scan (lihat W-9).
- **Arah perbaikan:** Handler `PUT /v1/fix-list-item/scan`: tolak jika scan_in ≥ qty (IN) atau scan_out ≥ scan_in (OUT).

## E-6 · Booking dengan jumlah 0 atau minus diterima (🟠 Tinggi)

**Kondisi awal:** Booking 5 unit sudah ada pada <FEL> + <BG> yang sama (stok 1 / used 5).

1. Kirim qty 0:

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v2/fix-list-item' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"fix_event_list_id": "<FEL>", "barang_gudang_id": "<BG>", "qty": 0, "scan_in": 0, "scan_out": 0, "notes": "QA", "pic": "", "input_by": "QA", "image": null, "event_status_id": 1, "additional_code": "", "ownerships": {"ihc": false, "ihp": false, "outsource": false}, "is_checking": 0, "is_ware_house_item": 0}'
```

2. Kirim qty −3:

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v2/fix-list-item' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"fix_event_list_id": "<FEL>", "barang_gudang_id": "<BG>", "qty": -3, "scan_in": 0, "scan_out": 0, "notes": "QA", "pic": "", "input_by": "QA", "image": null, "event_status_id": 1, "additional_code": "", "ownerships": {"ihc": false, "ihp": false, "outsource": false}, "is_checking": 0, "is_ware_house_item": 0}'
```

3. Cek stok.

- **Seharusnya:** Keduanya ditolak (422).
- **Yang terjadi:** Keduanya `fixListItem created` (id baris sama → digabung). Baris jadi qty 2; stok **4 / used 2** — booking berkurang diam-diam.
- **Arah perbaikan:** Validasi `qty > 0` di `POST /v2/fix-list-item` (dan PUT).

## E-7 · Event dengan tanggal selesai sebelum mulai diterima (🟠 Tinggi)

**Kondisi awal:** —

1. Buat event dengan event_end < event_start:

```bash
curl -X POST 'https://booqable-staging.emi.web.id/v1/event/create' \
  -H 'user-id: <USER_ID>' -H 'user-token: <USER_TOKEN>' -H 'content-type: application/json' \
  -d '{"…": "field lain seperti di persiapan", "name": "QA-REPRO BadDates", "event_start": "2027-01-20", "event_end": "2027-01-10", "date_event": "2027-01-25"}'
```


- **Seharusnya:** Ditolak (422).
- **Yang terjadi:** `event created` (id 692 di tes kami). Form web mencegah lewat kalender (min date), tapi server tidak.
- **Arah perbaikan:** Validasi `event_start ≤ event_end` (dan aturan load-in/date_event bila perlu) di create & update.

## E-8 · Stok master saat buat barang ditimpa stok gudang (🟡 Keputusan)

**Kondisi awal:** —

1. Buat barang dengan `stok: 10` (langkah 2 persiapan).
2. Tambah stok gudang 6 (langkah 3).
3. `GET /v1/barang/<BARANG_ID>`

- **Seharusnya:** Perlu keputusan PM.
- **Yang terjadi:** `stok` master jadi 6 (isian 10 hilang).
- **Arah perbaikan:** Pilih: hapus field dari form, atau jadikan stok awal gudang.

## E-9 · Stok dipotong saat booking, bukan di tahap "cutting_stock" (🟡 Keputusan)

**Kondisi awal:** Persiapan selesai.

1. `GET /v1/event-status/get-all` → hanya "on preparing items" (id 2) punya `cutting_stock:true`; tidak ada tahap dengan `stock_return:true`.
2. Booking 4 di tahap "Created by admin up" (id 1) → stok langsung 2 / used 4.
3. Pindah ke tahap id 2 → stok tetap 2 (tidak ada perubahan). Dialog web menyebut "Confirm & Cut Stock (preview)".

- **Seharusnya:** Perlu keputusan PM: kapan stok dipotong & dikembalikan.
- **Yang terjadi:** Pemotongan di booking; pengembalian hanya lewat finalize RETURN.
- **Arah perbaikan:** Samakan flag tahap, API dan teks dialog web setelah keputusan.

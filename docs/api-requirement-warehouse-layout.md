# Requirement BE — Warehouse Layout

Tanggal: 16 Desember 2026. **Usulan kontrak untuk BE; belum diintegrasikan dan belum diverifikasi tersedia di Swagger.**

## 1. Tujuan dan hasil analisis UI

Warehouse Layout adalah denah penyimpanan per gudang fisik. Admin membuat lantai, rak beserta bay/level, bulk area, zona kerja, lorong, dinding, kolom, pintu/dock, dan pin foto/catatan. Barang gudang dapat ditempatkan pada rak/slot, serta dilampirkan pada objek bersama beberapa foto. Denah yang sama digunakan pada menu Warehouse Layout dan peta Warehouse Hub.

Sumber analisis implementasi FE:

- `src/pages/WarehouseLayoutsPage.tsx`: daftar gudang dengan/belum memiliki denah, thumbnail, jumlah rak/slot, dan peta.
- `src/pages/WarehouseLayoutPage.tsx`: template/kosong/import, editor, generator rak, assignment, background, dan Save.
- `src/components/warehouse/WarehouseMap.tsx`: mode stock/issues/pick route dan detail objek.
- `src/components/warehouse/AttachPanel.tsx`: lampiran barang dengan qty, beberapa foto, caption, dan lightbox.
- `src/components/warehouse/RackElevation.tsx`: tampak depan bay × level.
- `src/lib/warehouseLayout.ts`, `layoutStandards.ts`, `layoutAttachments.ts`, `layoutImages.ts`: model, penempatan, validasi, kode lokasi, routing, dan penyimpanan foto.

**Kondisi sekarang:** denah/assignment masih tersimpan di localStorage `emi.whLayout.v1`; foto objek di IndexedDB, sedangkan background masih berupa data URL di denah. Daftar gudang dan stok memakai BE existing. Jadwal pergerakan diturunkan dari data event. Jadi peta memiliki data stok nyata, tetapi struktur denah belum tersinkron antar pengguna/perangkat.

Requirement ini tidak mengganti API Event Layout yang sudah terintegrasi. Jangan menggunakan `fix_list_item_id`/ID barang event untuk hubungan barang pada Warehouse Layout.

## 2. Batas dan aturan utama

1. Satu denah aktif per `warehouse_id`, dibatasi tenant yang sedang login. Identitas gudang menggunakan ID, karena nama dapat duplikat/berubah.
2. Denah hanya untuk gudang fisik. BE menyediakan `is_physical` yang eksplisit; FE sekarang masih mengenali sebagian label virtual dari nama dan `is_out_source`.
3. ADMIN boleh membuat/mengubah/menghapus denah dan mengunggah/menghapus foto. Pengguna lain hanya dapat membaca gudang yang memang boleh diaksesnya. BE wajib memeriksa role serta akses tenant/gudang; header `User-Id` mengikuti autentikasi existing dan tidak menjadi satu-satunya bukti akses.
4. Semua tindakan layout merupakan metadata penyimpanan. **Tidak mengubah stok, reservasi, stock opname, scan, transfer, maupun stock history.** Menempatkan barang pada peta bukan transaksi memindahkan stok antar gudang.
5. Simpan denah sebagai satu snapshot atomik saat **Save layout**. Drag/resize/rotate, generator, duplicate, undo/redo, dan edit lampiran bekerja pada draft FE; tidak perlu endpoint untuk setiap gerakan mouse.
6. Zoom, pan, selection, hasil pencarian, panel terbuka, undo/redo sesi, serta polyline pick route adalah state FE. Yang harus tersimpan adalah geometri, urutan objek, atribut, placement, referensi foto, dan lampiran barang.
7. Field terhitung/live tidak diterima sebagai sumber kebenaran pada PUT: stok, nama barang/gudang, URL file, jumlah slot, area, status stok, dan statistik peta dihitung/dibaca BE.

## 3. Dua hubungan barang yang harus dibedakan

| Hubungan | Fungsi | Kardinalitas dan qty |
|---|---|---|
| Primary placement | Lokasi penyimpanan utama barang gudang; digunakan heatmap, elevation, pencarian lokasi, dan pick route | Satu `barang_gudang_id` memiliki paling banyak satu lokasi utama, berupa rack/bulk atau slot rak. Tidak memiliki qty parsial; UI sekarang menempatkan seluruh baris stok. |
| Item attachment | Daftar barang yang terkait dengan sebuah objek/pin, ditampilkan di panel lampiran | Banyak barang per objek, masing-masing memiliki qty; barang yang sama bisa dilampirkan di beberapa objek. Tidak otomatis menjadi lokasi utama. |

Gunakan **`barang_gudang_id`**, yaitu ID baris barang pada gudang, bukan hanya `barang_id` master. Barang master yang sama dapat memiliki baris berbeda pada beberapa gudang.

Contoh: baris stok 2405 memiliki 20 pcs dan lokasi utama rak A01 bay 2 level 1. Sebuah pin dapat melampirkan 3 pcs barang tersebut sebagai referensi. Heatmap tetap menghitung **20**, bukan 23. Menghapus lampiran atau foto tidak menghilangkan placement maupun stok.

UI sekarang belum mendukung pembagian primary placement 12 pcs di rak A dan 8 pcs di rak B. Apabila kelak dibutuhkan, perlu kontrak alokasi qty tersendiri; jangan menganggap item attachment sebagai alokasi stok.

## 4. Endpoint yang diminta

Seluruh path berikut adalah usulan. Respons mengikuti envelope `success`, `message`, `data` existing.

| Method | Endpoint | Kebutuhan |
|---|---|---|
| GET | `/v1/warehouse-layouts` | Daftar gudang fisik, ringkasan kesiapan, dan data thumbnail |
| GET | `/v1/gudang/{warehouse_id}/layout` | Denah lengkap beserta statistik live dan warnings |
| PUT | `/v1/gudang/{warehouse_id}/layout` | Membuat atau mengganti snapshot denah secara atomik |
| DELETE | `/v1/gudang/{warehouse_id}/layout` | Menghapus denah dan relasinya, tanpa menghapus stok |
| GET | `/v1/gudang/{warehouse_id}/layout/items` | Katalog barang gudang untuk assignment/lampiran dan isi rak/slot |
| POST | `/v1/gudang/{warehouse_id}/layout/photos` | Upload foto objek/pin atau background |
| DELETE | `/v1/gudang/{warehouse_id}/layout/photos/{photo_id}` | Menghapus file yang sudah tidak direferensikan |

Tidak wajib menambah endpoint CRUD per shape atau bulk PATCH barang-gudang untuk tahap ini. Hubungan placement dan attachment disimpan bersamaan dengan snapshot agar tidak terjadi denah berhasil disimpan tetapi assignment gagal.

### 4.1 GET daftar Warehouse Layout

Query opsional: `search` (nama/alamat/PIC/ID gudang), `has_layout=true|false`, `page` default 1, `limit` default 20/max 100. Urutan default: memiliki denah dahulu, lalu `total_item_lines` terbesar, lalu ID sebagai tie-breaker.

`summary` dihitung atas semua gudang fisik yang boleh diakses, sebelum filter/pagination; `total_records` mengikuti filter. Jumlah barang adalah jumlah baris barang gudang, bukan penjumlahan qty dan bukan jumlah master barang seluruh tenant.

```json
{
  "success": true,
  "message": "warehouse layouts",
  "data": {
    "page": 1,
    "total_pages": 1,
    "total_records": 2,
    "record_per_page": 20,
    "summary": { "total_warehouses": 2, "with_layout": 1, "without_layout": 1 },
    "data": [
      {
        "warehouse_id": 2,
        "name": "Gudang Bali 70",
        "location": "Bli - Jalan Bali Cliff No 70",
        "pic": "Anto/Novi",
        "is_physical": true,
        "total_item_lines": 1889,
        "has_layout": true,
        "layout_id": 51,
        "version": 3,
        "rack_count": 30,
        "slot_count": 704,
        "thumbnail_url": null,
        "updated_at": "2026-12-16T10:30:00+07:00"
      },
      {
        "warehouse_id": 3,
        "name": "Gudang Bali 66",
        "location": "Bali - Jalan Bali Cliff No 66",
        "pic": "Novi",
        "is_physical": true,
        "total_item_lines": 17,
        "has_layout": false,
        "layout_id": null,
        "version": 0,
        "rack_count": 0,
        "slot_count": 0,
        "thumbnail_url": null,
        "updated_at": null
      }
    ]
  }
}
```

`thumbnail_url` boleh null; FE memakai ilustrasi generik dan mengambil geometri saat gudang dipilih. Thumbnail/rendering server bukan prasyarat integrasi. Jangan mengirim seluruh foto dan stok setiap gudang dalam daftar ini.

### 4.2 Model denah dan shape

Gunakan nama field snake_case pada API; FE melakukan adapter terhadap model camelCase existing.

| Field denah | Tipe | Aturan |
|---|---|---|
| `schema_version` | integer | Versi format payload; awal 1, berbeda dari revision penyimpanan |
| `version` | integer | Revision untuk mencegah overwrite; wajib dikirim kembali pada Save |
| `cols`, `rows` | number | Lebar dan kedalaman lantai, dalam meter; default UI 48 × 30 |
| `outline` | `[number, number][]` atau null | Poligon batas lantai dalam koordinat meter; null berarti persegi sesuai cols/rows |
| `equipment` | string | `manual`, `handPallet`, `reach`, `forklift`; default `handPallet` |
| `location_prefix` | string | Prefix label lokasi, contoh `GD1`; boleh kosong |
| `background` | object atau null | `{ photo_id, opacity }`; opacity 0–1, tanpa base64/URL input |
| `shapes` | array | Semua objek; urutan array menentukan urutan render/layer |
| `placements` | array | Override lokasi utama; format di bawah |

Field shape:

| Field | Tipe / nilai | Keterangan |
|---|---|---|
| `id` | string | ID stabil yang dapat dibuat FE sebelum Save pertama; unik dalam denah, tetap pada Save selanjutnya |
| `kind` | enum | `rack`, `bulk`, `zone`, `aisle`, `wall`, `column`, `dock`, `pin` |
| `code`, `name` | string | Identitas/tampilan objek; code storage unik setelah trim/case normalization |
| `x`, `y`, `w`, `h` | number | Koordinat/dimensi meter; origin kiri atas, X ke kanan, Y ke bawah |
| `levels`, `bays` | integer | Rack: levels 1–12 dan bays 1–40 sesuai kontrol UI; bulk dihitung satu lokasi; non-rack tidak menghasilkan slot rak |
| `capacity` | integer | Kapasitas unit barang per storage object, >= 0; 0 berarti belum diatur, bukan kapasitas nol |
| `role` | enum atau null | Untuk zone: `receiving`, `shipping`, `staging`, `qa`, `returns`, `charging`, `office`, `other` |
| `locked` | boolean | Cegah pemindahan/penghapusan di editor sampai di-unlock; bukan pengganti otorisasi BE |
| `note` | string | Catatan objek, boleh kosong |
| `form`, `points`, `rot`, `round` | opsional | Kompatibilitas geometri helper/import existing; rot derajat, points relatif 0–1. Form: `rect`, `ellipse`, `semi`, `arc`, `L`, `U`, `hex`, `oct`, `tri`, `poly`. Jangan membuang field geometri yang didukung saat round-trip. |
| `attachments.items` | array | `{ barang_gudang_id, qty }`, qty integer > 0 |
| `attachments.photos` | array | `{ photo_id, caption }`, urutan menentukan urutan galeri |

Satu shape dapat memiliki **beberapa barang dan beberapa foto sekaligus**, termasuk `pin`, bukan hanya rak. Maksimal **12 foto per objek** dan caption maksimal **140 karakter** mengikuti helper FE. Setiap pasangan shape + barang_gudang_id hanya satu entry; perubahan qty mengubah entry tersebut. BE menolak duplikasi payload yang ambigu, bukan menghitung barang dua kali.

`form` dan atribut geometri merupakan kontrak format, bukan alasan menambahkan fitur Event Layout seperti kursi/meja pada editor gudang. Untuk objek warehouse yang belum memakai atribut opsional tersebut, FE dapat mengirim bentuk dasar.

### 4.3 GET denah lengkap

Jika gudang valid belum memiliki denah: HTTP 200 dengan `data: { warehouse_id, has_layout: false, version: 0, layout: null }`. Bukan 404. Revision pada gudang yang pernah memiliki denah dapat > 0 walaupun layout sudah dihapus.

Berikut contoh denah kecil satu rak. Contoh foto/URL adalah ilustrasi kontrak, bukan file yang sudah tersedia.

```json
{
  "success": true,
  "message": "warehouse layout",
  "data": {
    "warehouse_id": 2,
    "has_layout": true,
    "version": 3,
    "layout": {
      "id": 51,
      "schema_version": 1,
      "cols": 48,
      "rows": 30,
      "outline": null,
      "equipment": "handPallet",
      "location_prefix": "GD1",
      "background": null,
      "shapes": [
        {
          "id": "rack-a01",
          "kind": "rack",
          "code": "A01",
          "name": "Rak bantalan",
          "x": 3,
          "y": 3,
          "w": 6,
          "h": 1,
          "levels": 4,
          "bays": 6,
          "capacity": 100,
          "role": null,
          "locked": false,
          "note": "Barang ringan di level atas",
          "attachments": {
            "items": [
              { "barang_gudang_id": 2405, "barang_id": 2231, "name": "Bantalan Kursi Bar Charles Velvet Green (An)", "qty": 3, "unit": "pcs", "is_missing": false }
            ],
            "photos": [
              { "photo_id": 901, "caption": "Tampak depan rak", "file_url": "https://files.example.com/layout/901.jpg", "mime_type": "image/jpeg", "file_size": 180000, "width": 1280, "height": 960 }
            ]
          }
        }
      ],
      "placements": [ { "barang_gudang_id": 2405, "shape_id": "rack-a01", "bay": 2, "level": 1 } ],
      "updated_at": "2026-12-16T10:30:00+07:00",
      "updated_by": { "id": 160, "name": "monata asolole" }
    },
    "metrics": { "floor_area_m2": 1440, "storage_area_m2": 6, "aisle_area_m2": 0, "zone_area_m2": 0, "storage_percent": 0, "rack_count": 1, "slot_count": 24 },
    "inventory_summary": { "total_item_lines": 1, "placed_item_lines": 1, "unplaced_item_lines": 0 },
    "shape_stats": [ { "shape_id": "rack-a01", "item_lines": 1, "stock_units": 20, "critical_item_lines": 0, "low_item_lines": 0, "capacity_percent": 20 } ],
    "warnings": [ { "code": "NO_ENTRANCE", "shape_ids": [], "barang_gudang_ids": [], "message": "Tambahkan entrance/dock agar rute picking dapat dihitung." } ],
    "stock_as_of": "2026-12-16T10:31:00+07:00"
  }
}
```

GET selalu mengembalikan foto sebagai metadata/URL yang dapat diakses pengguna berwenang, bukan ID IndexedDB browser. `background` ketika terisi juga ditambah metadata foto yang sama. URL dapat berubah/expired; `photo_id` adalah identitas stabil. Nama/unit barang dibaca dari master, tidak hanya snapshot string dari FE.

### 4.4 PUT Save layout

Digunakan untuk create pertama maupun update. Payload adalah **snapshot lengkap**, bukan patch parsial. Contoh berikut mengubah denah revision 3 menjadi revision 4, menambahkan pin berisi dua foto dan satu barang.

```json
{
  "schema_version": 1,
  "version": 3,
  "cols": 48,
  "rows": 30,
  "outline": null,
  "equipment": "handPallet",
  "location_prefix": "GD1",
  "background": { "photo_id": 900, "opacity": 0.35 },
  "shapes": [
    {
      "id": "rack-a01", "kind": "rack", "code": "A01", "name": "Rak bantalan",
      "x": 3, "y": 3, "w": 6, "h": 1, "levels": 4, "bays": 6,
      "capacity": 100, "role": null, "locked": false, "note": "Barang ringan di level atas",
      "attachments": { "items": [], "photos": [ { "photo_id": 901, "caption": "Tampak depan rak" } ] }
    },
    {
      "id": "pin-inspeksi", "kind": "pin", "code": "P01", "name": "Panduan bantalan",
      "x": 10, "y": 3, "w": 1, "h": 1, "levels": 1, "bays": 1,
      "capacity": 0, "role": null, "locked": false, "note": "Contoh susunan dan label",
      "attachments": {
        "items": [ { "barang_gudang_id": 2405, "qty": 3 } ],
        "photos": [ { "photo_id": 902, "caption": "Susunan barang" }, { "photo_id": 903, "caption": "Label SKU" } ]
      }
    },
    {
      "id": "dock-utama", "kind": "dock", "code": "D01", "name": "Entrance",
      "x": 22, "y": 29, "w": 3, "h": 1, "levels": 1, "bays": 1,
      "capacity": 0, "role": null, "locked": true, "note": "",
      "attachments": { "items": [], "photos": [] }
    }
  ],
  "placements": [ { "barang_gudang_id": 2405, "shape_id": "rack-a01", "bay": 2, "level": 1 } ]
}
```

- Create pertama memakai revision terakhir dari GET, biasanya `version: 0`. PUT mengembalikan bentuk GET lengkap dengan revision baru dan data kanonis.
- `shapes`/array attachment/placements wajib hadir, walaupun kosong. Objek/relasi yang hilang dari snapshot dianggap dihapus. `background: null` menghapus hubungan background; tidak langsung menghapus file storage.
- BE menyimpan geometri, primary overrides, item attachments, dan referensi foto dalam satu transaksi. Jika satu referensi baru tidak valid, seluruh Save gagal tanpa perubahan parsial.
- Revision dicek atomik. Jika berbeda, HTTP 409 `LAYOUT_VERSION_CONFLICT`; kembalikan `current_version`. FE mempertahankan draft dan meminta reload/penyelesaian konflik. Jangan auto menimpa atau auto menggabungkan geometri.
- Revision tetap monoton per gudang termasuk setelah Delete/recreate, agar request lama tidak menimpa denah yang baru dibuat ulang. `updated_at` dan `updated_by` ditentukan server.
- Pemanggilan ulang dengan revision lama tidak menerapkan mutasi dua kali. FE refetch setelah berhasil dan baru mereset dirty/undo baseline.

### 4.5 Primary placement, slot, dan data lokasi lama

Entry placement: `{ barang_gudang_id, shape_id, bay, level }`.

- `shape_id` harus storage object (`rack`/`bulk`) pada denah gudang yang sama. Bay/level rack bersifat **1-based** dan harus dalam batas rak. Untuk penempatan umum pada rak, kedua field boleh null. Untuk bulk keduanya null. Jangan menerima hanya bay atau hanya level.
- Kode slot tanpa prefix: `A01-02-1`; dengan prefix: `GD1-A01-02-1`. Kode merupakan label tampilan, bukan primary key relasi. Nama/kode rak dapat berubah tanpa memutus assignment manual.
- Satu barang gudang hanya satu entry override. Beberapa jenis barang boleh berbagi slot; jumlah item di slot menghitung baris, bukan jumlah pcs.
- FE existing juga menempatkan barang secara otomatis dengan mencocokkan field lama `rack`/`level` ke code/nama rack/bulk; assignment manual diprioritaskan. BE perlu mempertahankan hasil resolved location ini saat integrasi.
- Normalisasi legacy mengabaikan kapital/spasi/prefix Rack/Rak/Shelf dan placeholder seperti `TBC`, `-`, `0`, `N/A`. Bila hasilnya ambigu (misalnya kode duplikat), tandai unresolved; jangan memilih lokasi sembarang.
- **Usulan memperjelas unassign:** entry `{ "barang_gudang_id": 2405, "shape_id": null, "bay": null, "level": null }` berarti sengaja tidak ditempatkan dan menonaktifkan fallback legacy untuk baris itu. Tidak ada override berarti fallback legacy boleh dipakai. Ini menghindari barang muncul lagi di rak setelah admin menekan unassign; perilaku local existing menghapus override sehingga fallback bisa aktif lagi.
- GET katalog mengembalikan `placement_source: MANUAL|LEGACY|NONE` dan resolved location. PUT `placements` berisi override saja, termasuk null eksplisit; bukan hasil fallback yang diam-diam ditulis sebagai manual.
- Saat storage object dihapus, BE membersihkan placement-nya secara atomik; simpan override null untuk barang terdampak agar tidak berpindah ke objek lain lewat kecocokan teks. Saat bays/levels dikurangi, slot yang tidak valid harus dipindah/unassign dalam snapshot yang sama atau Save ditolak.
- Jangan menimpa field legacy `rack`, `level`, aisle, atau field stok existing hanya karena denah disimpan. Migrasi/penyatuan sumber lokasi lama perlu keputusan dan pekerjaan tersendiri.

### 4.6 GET katalog/isi lokasi

Query: `page` default 1, `limit` default 20/max 100, `search` nama/SKU, serta filter opsional `shape_id`, `bay`, `level`, `unplaced=true`. Bay/level membutuhkan shape_id rack. Tambahkan `barang_gudang_ids=2405,2408` untuk mengambil detail beberapa ID attachment yang tidak ada pada halaman pencarian pertama.

Bisa dipakai sebelum denah dibuat; seluruh barang gudang masih dapat dicari. Tidak perlu mengambil ribuan barang setiap kali dropdown dibuka.

```json
{
  "success": true,
  "message": "warehouse layout items",
  "data": {
    "page": 1, "total_pages": 1, "total_records": 1, "record_per_page": 20,
    "data": [
      {
        "barang_gudang_id": 2405, "barang_id": 2231, "warehouse_id": 2,
        "name": "Bantalan Kursi Bar Charles Velvet Green (An)", "sku": "bkbcg", "unit": "pcs", "photo": null,
        "stock": 20, "minimum_stock": 5, "stock_status": "ok",
        "placement_source": "MANUAL",
        "placement": { "shape_id": "rack-a01", "shape_code": "A01", "bay": 2, "level": 1, "location_code": "GD1-A01-02-1" },
        "attached_qty": 3, "is_missing": false
      }
    ],
    "stock_as_of": "2026-12-16T10:31:00+07:00"
  }
}
```

`attached_qty` adalah total seluruh item attachments pada denah, bukan stok yang dialokasikan. Jika endpoint stok existing ditambah kemampuan yang sama, endpoint katalog khusus dapat diganti, tetapi BE harus menjamin scoping gudang, pencarian, pagination, unit string, dan ID baris gudang tersebut.

Gudang kosong mengembalikan 200 dengan `data: []` dan total 0. FE sekarang memiliki workaround karena `/v1/barang-gudang/gudang/{id}` dapat mengembalikan 400 pada gudang kosong; jangan menyalin perilaku itu ke API baru.

### 4.7 Upload dan lifecycle foto

POST menggunakan multipart/form-data:

| Field | Aturan |
|---|---|
| `file` | Satu file gambar per request; beberapa foto diunggah melalui beberapa request |
| `purpose` | `OBJECT` atau `FLOOR_PLAN` |

File boleh diunggah **sebelum Save pertama**, sehingga tidak mewajibkan shape/layout ID yang sudah persisted. Scope tetap tenant + warehouse_id. Setelah upload, FE menambahkan photo_id ke draft shape/background, lalu Save untuk mengikatnya.

```json
{
  "success": true,
  "message": "warehouse layout photo uploaded",
  "data": {
    "photo_id": 902,
    "warehouse_id": 2,
    "purpose": "OBJECT",
    "file_name": "susunan-bantalan.jpg",
    "file_url": "https://files.example.com/layout/902.jpg",
    "mime_type": "image/jpeg",
    "file_size": 180000,
    "width": 1280,
    "height": 960,
    "uploaded_at": "2026-12-16T10:32:00+07:00"
  }
}
```

- Usulan batas BE: JPEG/PNG/WebP, maksimal **2 MiB per file terkirim**; periksa MIME dan hasil decode, bukan ekstensi saja. Ini batas baru yang harus disepakati BE, bukan klaim limit existing. UI background sekarang membatasi 1.500.000 byte; foto objek dikompresi JPEG sisi terpanjang 1280 px quality 0.75. FE boleh mempertahankan kompresi, tetapi BE tetap validasi sendiri.
- Jangan menerima data URL/base64 di snapshot. Simpan binary pada object storage dan metadata di database; URL dari BE, bukan arbitrary URL input.
- Caption dan urutan foto merupakan milik relasi shape–photo, sehingga dapat berbeda bila objek diduplikasi. File yang sama boleh direferensikan beberapa objek dalam gudang yang sama; Delete satu objek tidak boleh merusak galeri objek lain.
- Melepas foto dari draft tidak menghapus binary yang masih direferensikan saved layout. Save yang sukses lebih dahulu menghapus relasi, kemudian DELETE file yang sudah tidak digunakan. DELETE terhadap file yang masih direferensikan mengembalikan 409 `PHOTO_IN_USE`.
- Upload yang tidak pernah diikat karena Cancel/gagal Save dibersihkan setelah grace period **24 jam**. Cleanup harus memeriksa referensi aktual; jangan menghapus file yang masih dipakai atau upload draft yang masih baru.
- Hapus denah membersihkan relasi dan menjadwalkan cleanup file yang tidak digunakan. Delete diulang untuk file yang sudah dihapus dapat dijawab sukses tanpa efek tambahan.
- Foto layout gudang dipisahkan scope/otorisasinya dari Event Layout. Import tidak boleh mengikat file dari tenant lain atau merujuk ID IndexedDB milik browser lain.

### 4.8 DELETE denah

Kirim revision terakhir dalam body JSON `{ "version": 4 }`; tetap cek revision secara atomik seperti PUT. Respons sukses 200 dengan `data: { warehouse_id, has_layout: false, version: 5, layout: null }`.

Hapus shapes, overrides, dan relasi attachments denah tersebut. Barang gudang, master barang, qty, riwayat transaksi, serta foto master inventory tetap ada. Tidak boleh cascade menghapus barang hanya karena objek/denah dihapus.

## 5. Statistik live, checks, dan pick route

### Statistik yang dibutuhkan

- `floor_area_m2 = cols × rows` untuk lantai persegi; jika outline digunakan, gunakan luas poligon dan tandai bahwa geometri checks mengikuti outline.
- Area storage = jumlah luas rack + bulk, area aisle = jumlah luas aisle, area zone = jumlah luas zone. UI sekarang menjumlahkan luas objek, belum menghitung union bila overlap. Kontrak awal mengikuti penjumlahan dan mengembalikan warning overlap; jangan diam-diam memakai rumus lain.
- `storage_percent = round(storage_area_m2 / floor_area_m2 × 100)`; 6/1440 pada contoh dibulatkan menjadi 0. Nilai area tidak dibulatkan ke integer.
- `rack_count` hanya kind rack. `slot_count` mengikuti helper FE: jumlah bays × levels seluruh rack, ditambah satu lokasi umum untuk setiap bulk. Bulk tidak memiliki pembagian bay/level. CSV juga memuat satu lokasi umum per bulk.
- `placed_item_lines + unplaced_item_lines = total_item_lines` atas seluruh barang gudang, termasuk stok 0. Pagination/search katalog tidak boleh mengubah statistik total ini.
- `shape_stats.stock_units` adalah jumlah stok aktual primary placement pada objek, masing-masing baris dihitung sekali. Tidak menjumlahkan item attachments. Rak umum dan slot-slotnya tidak dihitung ganda.
- Status stok mengikuti helper existing: stock <= 0 = `critical`; stock > 0 dan minimum_stock > 0 dan stock <= minimum_stock = `low`; selainnya `ok`. Jika sumber mengandung stok negatif, tampilkan warning data; jangan menormalkan database melalui Save layout.
- Kapasitas dalam **unit**, bukan m³/kg. `capacity_percent` null bila capacity 0; boleh > 100 untuk menunjukkan kelebihan. Campuran satuan adalah indikator kasar UI, bukan perhitungan daya tahan rak.
- Perubahan stok di modul lain harus terlihat pada GET/refetch tanpa Save ulang geometri. Sertakan `stock_as_of`; revision layout tidak berubah hanya karena stok berubah.

### Bedakan validasi penolakan dan peringatan

**Tolak Save (422, tanpa perubahan parsial):** dimensi non-finite/tidak positif, enum/schema tidak dikenal, ID shape duplikat, storage code duplikat, relasi ke shape yang tidak ada, slot di luar rentang, qty attachment tidak positif/noninteger, photo ID tidak valid, atau barang baru yang bukan milik gudang/tenant ini. Batas input shape mengikuti UI minimum 0.5 m; numeric field harus benar-benar angka JSON.

**Boleh Save dengan warnings:** overlap objek penghalang; objek di luar lantai/outline; tidak ada entrance; lokasi tidak terjangkau; storage berada di lorong; lorong/celah terlalu sempit; stok melebihi capacity; total qty item attachments melebihi stok saat ini; item legacy tidak ditemukan/ambigu. UI existing mengizinkan Save denah yang memiliki masalah geometri; jangan mengubahnya menjadi penolakan semua draft.

Kode warning stabil yang diminta: `OVERLAP`, `OUTSIDE`, `NO_ENTRANCE`, `UNREACHABLE`, `IN_AISLE`, `NARROW_AISLE`, `TIGHT_AISLE`, `OVER_CAPACITY`, `OVER_ATTACHED`, `ITEM_MISSING`, `LEGACY_LOCATION_UNRESOLVED`, `INVALID_STOCK`. Sertakan `shape_ids`, `barang_gudang_ids`, message, dan detail angka bila relevan.

Jika barang yang sebelumnya valid kemudian dihapus/keluar gudang, GET menandai `is_missing` dan warning. BE boleh mempertahankan referensi historis existing sampai dibersihkan admin; jangan membuat seluruh denah tidak bisa dibuka/disimpan untuk koreksi. Referensi baru yang tidak valid tetap ditolak.

Ambang lebar lorong UI: manual 1 m, handPallet 1.8 m, reach 2.8 m, forklift 3.6 m. Angka ini **parameter pemeriksaan perencanaan aplikasi**, bukan sertifikasi keselamatan/legal. Kode/versi rules perlu konsisten antara FE dan BE.

### Pick route

Tahap awal tetap dihitung FE dari denah: penghalang rack/bulk/wall/column, pintu/dock awal, lokasi utama barang event yang keluar dari gudang, dan target yang tidak terpetakan. Pin/foto bukan penghalang. Tidak perlu routing engine/server tracking posisi picker untuk memenuhi UI sekarang.

Namun sumber target harus memakai **barang_gudang_id**, event_id, dan qty gudang, bukan mencocokkan nama seperti helper preview saat ini. Bila data movement existing belum membawa ID tersebut, BE perlu menambahkannya pada sumber jadwal/barang event. Barang master yang ada di dua gudang tidak boleh membuat rute mengambil stok gudang lain. Data event diambil lengkap, bukan halaman pertama saja. Tampilkan target tanpa lokasi/tidak terjangkau sebagai missing, bukan dianggap sudah terlayani.

Bila seluruh statistik/routing masih dihitung FE pada tahap awal, FE wajib mengambil seluruh halaman stok. Mengirim `shape_stats` teragregasi dari BE dianjurkan untuk menghindari ribuan baris hanya demi heatmap; endpoint routing baru dapat menjadi fase lanjutan.

## 6. Template, import/export, duplicate, dan labels

- Start template, start empty, presets shelving/long-span/pallet, serta rack row generator menghasilkan draft shapes di FE. BE cukup menerima snapshot; tidak wajib menyimpan definisi generator untuk merekonstruksi denah.
- Duplicate membuat shape_id dan storage code baru. Item attachments/foto boleh disalin sebagai referensi, tetapi primary placement barang tidak otomatis digandakan. Quantity attachment hasil duplicate tetap ikut pemeriksaan over-attached.
- Export JSON existing memakai wrapper `format: "emi-warehouse-layout", version: 1, warehouse, layout`. Itu format file FE, berbeda dari revision API. FE perlu adapter; **jangan mengirim file export mentah sebagai payload API** karena sekarang masih memuat assign camelCase/ID foto lokal/data URL.
- Import masuk ke draft lalu baru disimpan setelah Save. Ketika import dari gudang lain, primary placement dan item attachment IDs harus dilepas atau dipetakan secara eksplisit; jangan membawa barang gudang asal. Referensi foto harus diverifikasi/diunggah ulang bila bukan scope gudang tujuan.
- Import harus memvalidasi size, schema, geometri, ID, dan relasi yang sama dengan Save. Arbitrary URL/imported local ID tidak boleh mengakses file tenant lain. File JSON tidak mengeksekusi script.
- CSV Location list dapat tetap dibuat FE: `location,rack,bay,level,type`. Rack menghasilkan setiap kombinasi bay/level, bulk satu lokasi umum. Prefix/kode mengikuti denah saved. Tidak perlu endpoint CSV baru untuk tahap pertama.

## 7. Error, integrasi, dan penerimaan

Error menggunakan HTTP status yang sesuai dan kode mesin stabil, misalnya:

```json
{
  "success": false,
  "message": "Denah telah diubah pengguna lain. Muat ulang sebelum menyimpan.",
  "code": "LAYOUT_VERSION_CONFLICT",
  "data": { "current_version": 5 }
}
```

401 sesi tidak valid; 403 role tidak boleh menulis; 404 gudang/referensi tidak dapat diakses; 409 konflik revision/file masih dipakai; 413 file terlalu besar; 415 format gambar tidak didukung; 422 validasi field. Response validasi menyertakan path seperti `placements[0].bay`. Daftar kosong bukan error. Timestamp memakai ISO 8601 dengan offset atau UTC eksplisit, tanpa menambah jam dua kali di FE.

Setelah integrasi FE:

- Hook dipisah per GET/PUT/POST/DELETE mengikuti pola repo. Query key menyertakan tenant/user dan warehouse_id, filter/pagination; cache dibersihkan saat logout.
- Save/Delete menginvalidasi detail, daftar layout, katalog placement, dan peta Warehouse Hub terkait. Upload hanya menambah draft sampai Save. Refetch stok tidak menimpa geometri draft yang sedang diedit.
- Preview badge baru dilepas ketika denah dan foto benar-benar menggunakan BE; jangan menjadikan browser sebagai silent fallback saat request gagal. Data browser lama tidak di-upload otomatis tanpa tinjauan admin.

Checklist penerimaan BE/FE:

1. Gudang valid tanpa barang/denah menampilkan empty state dan tetap dapat dibuatkan denah.
2. Save template lalu buka dari browser/perangkat lain menghasilkan shape, dimensi, urutan, lock, note, bays/levels, prefix, background, dan foto yang sama.
3. Satu rak berisi banyak barang; satu barang primary pada satu slot; pin memiliki beberapa barang dan 12 foto dengan caption. Foto ke-13 ditolak jelas.
4. Barang master yang sama pada dua gudang tidak tercampur; percobaan mengikat barang/foto tenant lain ditolak.
5. Unassign eksplisit tetap tidak terpetakan walau field rack legacy cocok. Rename shape tidak memutus assignment manual. Hapus rak tidak menghapus stok.
6. Lampiran qty 3 pada barang primary stok 20 tetap menghasilkan heatmap 20. Over-attached memberikan warning dan tidak mengurangi stok.
7. Kurangi bays/levels: relasi slot yang invalid ditolak atau diperbaiki atomik dalam snapshot, tidak dangling.
8. Cancel setelah upload/ubah foto tidak merusak saved layout. Delete foto yang dipakai objek duplikat ditolak sampai semua relasinya dilepas.
9. Dua admin membuka revision sama; Save pertama berhasil, Save kedua 409, draft kedua tidak hilang dan data pertama tidak tertimpa.
10. Stok berubah lewat transaksi existing; peta memperbarui qty/status setelah refetch tanpa mengubah revision/geometri layout.
11. Heatmap/summary mencakup seluruh data, termasuk barang di halaman katalog berikutnya. Pick route memakai ID gudang/barang yang benar dan melaporkan target missing.
12. Delete layout lalu request Save revision lama tidak menghidupkan/menimpa denah baru. Seluruh stok, transaksi, dan foto master barang tetap utuh.

## 8. Prioritas pengiriman

**Wajib untuk integrasi UI saat ini:** list/detail/save/delete denah; snapshot geometri + placement + lampiran barang; upload/cleanup foto/background; ID dan izin tenant; revision atomik; katalog barang yang bisa dicari; statistik/stock refresh; perilaku gudang kosong.

**Dapat tetap FE:** generator/preset/template, undo/redo, pan/zoom, minimap, import/export adapter, CSV label, lightbox, dan perhitungan pick route awal. Aturan penolakan data/akses/referensi tetap wajib BE walaupun FE sudah memiliki checks.

**Lanjutan, bukan prasyarat:** split qty stok ke beberapa lokasi utama, routing server presisi, posisi picker realtime, riwayat revision permanen dengan restore, dan thumbnail hasil render server. Tidak ada fitur lanjutan ini yang diklaim sudah tersedia dari analisis UI.

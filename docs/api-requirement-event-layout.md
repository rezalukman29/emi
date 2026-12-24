# Kebutuhan API Event Layout

Usulan kontrak untuk **Event Detail → Layout**. Editor saat ini masih preview: layout dan assignment disimpan di browser, foto di IndexedDB. Endpoint di bawah merupakan usulan untuk BE, belum terintegrasi.

## Kebutuhan

- Satu event memiliki satu plan yang dapat berisi beberapa **space**, misalnya Ceremony Room dan Ballroom. Setiap space punya ukuran, bentuk ruangan, gambar latar opsional, dan kumpulan objek pada canvas.
- Setiap objek, termasuk kursi, meja, dekorasi, panggung dan area, dapat memiliki **lebih dari satu barang event** dengan kuantitas masing-masing serta **lebih dari satu foto**.
- Barang yang dipilih berasal dari barang event yang sama. ID yang disimpan adalah ID baris barang event (`fix_list_item.id`), bukan ID master barang, karena satu barang dapat muncul dalam beberapa baris event.
- Menyimpan layout hanya menyimpan posisi dan referensi. Tindakan ini tidak menambah barang ke event, tidak mengubah qty barang event dan tidak mengubah stok gudang.

## Endpoint yang diusulkan

Semua endpoint memakai `User-Id` dan autentikasi yang berlaku. Backend memeriksa kepemilikan tenant dan izin terhadap event maupun foto.

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/v1/events/{event_id}/layout` | Mengambil plan lengkap event |
| PUT | `/v1/events/{event_id}/layout` | Membuat atau menyimpan seluruh plan secara atomik |
| DELETE | `/v1/events/{event_id}/layout` | Menghapus plan event |
| POST | `/v1/events/{event_id}/layout/photos` | Upload satu foto untuk dipakai di plan |
| DELETE | `/v1/events/{event_id}/layout/photos/{photo_id}` | Menghapus foto yang tidak digunakan |

Editor mempunyai tombol **Save layout**, Undo, dan Cancel. Karena itu perubahan space, objek, assignment, dan foto disimpan sebagai satu plan saat Save; backend tidak perlu melakukan write setiap kali objek digeser. Pilihan template, penambahan, edit, duplikasi dan penghapusan space/objek dilakukan pada draft FE, lalu dikirim dengan PUT.

## GET `/v1/events/{event_id}/layout`

Contoh respons untuk event dengan dua space. Pada kursi `C13` ada dua jenis barang event dan dua foto.

```json
{
  "success": true,
  "message": "event layout",
  "data": {
    "event_id": 73,
    "version": 3,
    "updated_at": "2026-12-06T14:30:00+07:00",
    "spaces": [
      {
        "id": "space-ceremony",
        "name": "Akad / ceremony room",
        "width": 24,
        "depth": 18,
        "outline": null,
        "background": null,
        "shapes": [
          {
            "id": "chair-c13",
            "kind": "table",
            "code": "C13",
            "name": "C13",
            "form": "ellipse",
            "x": 16.5,
            "y": 6.75,
            "width": 0.8,
            "depth": 0.8,
            "rotation": -50,
            "seats": 1,
            "locked": false,
            "note": "Kursi tamu",
            "points": null,
            "role": null,
            "items": [
              {
                "event_item_id": 597,
                "name": "Kursi Tiffany White",
                "qty": 1,
                "unit": "pcs",
                "photo_url": "https://example.com/items/kursi.jpg"
              },
              {
                "event_item_id": 598,
                "name": "Bantalan Kursi Putih",
                "qty": 1,
                "unit": "pcs",
                "photo_url": null
              }
            ],
            "photos": [
              { "id": 201, "url": "https://example.com/layout/kursi-depan.jpg", "caption": "Tampak depan" },
              { "id": 202, "url": "https://example.com/layout/kursi-detail.jpg", "caption": "Detail bantalan" }
            ]
          },
          {
            "id": "stage-akad",
            "kind": "stage",
            "code": "AKAD",
            "name": "Akad / altar table",
            "form": "arc",
            "x": 8,
            "y": 2,
            "width": 8,
            "depth": 3,
            "rotation": 0,
            "seats": 0,
            "locked": true,
            "note": "",
            "points": null,
            "role": "ceremony",
            "items": [],
            "photos": []
          }
        ],
        "area_assignments": [
          { "event_item_id": 599, "shape_id": "stage-akad" }
        ]
      },
      {
        "id": "space-ballroom",
        "name": "Main ballroom",
        "width": 40,
        "depth": 30,
        "outline": [[0, 0], [40, 0], [40, 30], [0, 30]],
        "background": null,
        "shapes": [],
        "area_assignments": []
      }
    ]
  }
}
```

Jika plan belum pernah dibuat, usulan respons sukses dengan `data: null`. `version` adalah versi revisi untuk mencegah perubahan pengguna lain tertimpa, bukan versi format JSON. Detail barang pada `items` ditampilkan dari data event terkini; bila baris sudah tidak tersedia, backend tetap mengembalikan `event_item_id` dan penanda data tidak tersedia agar FE dapat meminta pengguna memperbaiki assignment.

### Model space dan objek

| Field | Keterangan |
| --- | --- |
| `spaces[].id`, `shapes[].id` | ID string stabil yang dibuat FE atau disepakati BE; tetap sama selama objek yang sama diedit, termasuk setelah reload |
| `width`, `depth`, `x`, `y` | Angka desimal dalam meter; `x`/`y` adalah posisi relatif terhadap pojok kiri atas space |
| `rotation` | Derajat, berputar terhadap pusat objek |
| `kind` | Jenis objek, misalnya `table`, `stage`, `decor`, `zone`, `wall`, `column`, `dock`, `aisle`, atau `pin`. Kursi pada editor saat ini direpresentasikan sebagai `table` dengan `seats: 1` |
| `form` | Bentuk: `rect`, `ellipse`, `semi`, `arc`, `L`, `U`, `hex`, `oct`, `tri`, atau `poly` |
| `points` | Untuk `poly`, array `[x,y]` relatif terhadap kotak objek, masing-masing 0–1; selain itu null |
| `outline` | Polygon `[x,y]` dalam meter relatif terhadap space; null berarti persegi panjang penuh |
| `background` | Opsional: `{ "photo_id": 203, "url": "https://example.com/layout/venue.jpg", "opacity": 0.5 }` |
| `seats`, `locked`, `note`, `role` | Jumlah kursi pada meja, kunci posisi, catatan dan kategori area; gunakan `0`, `false`, `""`, atau null bila tidak berlaku |
| `items` | Banyak baris barang event dan jumlah yang ditempatkan pada objek; nama/unit/foto pada respons adalah data tampilan |
| `photos` | Banyak foto pada objek; masing-masing memiliki ID, URL dan caption opsional |
| `area_assignments` | Assignment manual **seluruh baris** barang event ke suatu objek untuk ringkasan area/progress, berbeda dari `shapes[].items` yang menyimpan qty kebutuhan pada objek |

UI juga mendukung matching area/sub-area otomatis berdasarkan nama bila assignment manual tidak ada. Usulan: FE tetap melakukan matching otomatis memakai data barang event terkini; API hanya menyimpan `area_assignments` yang dipilih manual. Assignment manual didahulukan. Satu baris hanya boleh memiliki satu `area_assignment` per event, sedangkan `items` dapat menempatkan qty baris yang sama pada beberapa objek/space.

## PUT `/v1/events/{event_id}/layout`

Kirim **seluruh kondisi akhir plan**; objek atau space yang dihapus dari draft tidak disertakan. Request di bawah memperlihatkan dua item dan dua foto pada satu objek:

```json
{
  "version": 3,
  "spaces": [
    {
      "id": "space-ceremony",
      "name": "Akad / ceremony room",
      "width": 24,
      "depth": 18,
      "outline": null,
      "background": null,
      "shapes": [
        {
          "id": "chair-c13",
          "kind": "table",
          "code": "C13",
          "name": "C13",
          "form": "ellipse",
          "x": 16.5,
          "y": 6.75,
          "width": 0.8,
          "depth": 0.8,
          "rotation": -50,
          "seats": 1,
          "locked": false,
          "note": "Kursi tamu",
          "points": null,
          "role": null,
          "items": [
            { "event_item_id": 597, "qty": 1 },
            { "event_item_id": 598, "qty": 1 }
          ],
          "photos": [
            { "id": 201, "caption": "Tampak depan" },
            { "id": 202, "caption": "Detail bantalan" }
          ]
        }
      ],
      "area_assignments": []
    }
  ]
}
```

`version` dikirim dari GET terakhir. Untuk plan baru gunakan `null`; ketika ada perubahan dari sesi lain, BE menolak dengan `409` dan pesan yang jelas agar FE refetch sebelum menyimpan ulang. Seluruh plan divalidasi dan disimpan dalam satu transaksi: jika ada satu item/foto tidak valid, tidak ada perubahan parsial. Respons sukses mengembalikan plan lengkap seperti GET dengan `version` baru.

Contoh PUT di atas sengaja hanya berisi satu space: karena bersifat penggantian penuh, space Ballroom akan terhapus bila sebelumnya ada. FE wajib mengirim **semua** space yang ingin dipertahankan.

### Barang event dan kuantitas

- Satu objek boleh berisi beberapa `event_item_id` berbeda, dan satu baris barang event boleh ditempatkan pada beberapa objek.
- `qty` wajib integer minimal 1. ID harus menunjuk baris barang event milik event yang sama dan masih dapat digunakan.
- Jumlah penempatan yang melebihi qty event saat ini ditampilkan sebagai peringatan pada preview. **Usulan:** BE mengembalikan peringatan dan tetap menyimpan; apakah kelebihan harus ditolak perlu disepakati sebelum dijadikan validasi wajib.
- Nama, unit, foto master, serta data scan in/out dibaca dari barang event terkini, bukan dipercaya dari payload. FE tetap dapat memakai endpoint barang event existing untuk daftar pilihan dan progress.
- `area_assignments` hanya menyimpan `event_item_id` dan `shape_id`; shape harus ada dalam space tersebut. Penempatan qty di `items` dan assignment area adalah dua relasi berbeda dan tidak boleh dihitung ganda sebagai stok.

## Foto layout

### POST `/v1/events/{event_id}/layout/photos`

Upload satu foto per request menggunakan `multipart/form-data` dengan field `file`. Untuk memilih beberapa foto, FE mengirim beberapa request dan mengumpulkan ID hasil upload. Batas ukuran per foto dan tipe yang diterima perlu disepakati dengan BE; UI preview saat ini membatasi hingga 12 foto per objek.

Contoh respons:

```json
{
  "success": true,
  "message": "layout photo uploaded",
  "data": {
    "id": 201,
    "event_id": 73,
    "file_name": "kursi-depan.jpg",
    "mime_type": "image/jpeg",
    "file_size": 245760,
    "url": "https://example.com/layout/kursi-depan.jpg",
    "created_at": "2026-12-06T14:25:00+07:00"
  }
}
```

Foto yang baru di-upload berstatus sementara sampai direferensikan dalam PUT plan. Jika pengguna Cancel, FE dapat meminta DELETE untuk foto sementara; BE juga perlu membersihkan upload sementara yang tidak direferensikan setelah jangka waktu yang disepakati. Penyimpanan file dan akses URL harus aman untuk tenant terkait.

Menghapus foto dari draft cukup menghilangkan ID-nya dari PUT; jangan langsung menghapus file sebelum Save berhasil, karena pengguna masih dapat Cancel. DELETE foto hanya boleh menghapus foto yang tidak lagi direferensikan plan; bila masih digunakan, kembalikan `409`. Penghapusan plan tidak boleh menghapus foto yang masih dipakai referensi lain.

## Validasi dan kondisi error

- Tolak event tidak ditemukan, akses lintas tenant, bentuk atau nilai koordinat tidak valid, ukuran space/objek <= 0, ID space/objek duplikat, assignment ke objek yang tidak ada, qty tidak valid, barang dari event lain, dan foto yang tidak dapat diakses.
- Kembalikan respons 4xx dengan `message` yang dapat ditampilkan. Gunakan `409` untuk konflik versi dan foto yang masih digunakan.
- Foto harus divalidasi tipe dan ukurannya oleh server; jangan hanya bergantung pada validasi FE.
- Update atau hapus layout harus menjaga konsistensi referensi objek, item, dan foto. Jangan mengubah data booking atau stok.
- Timeline riwayat Undo/Redo di editor saat ini bersifat sesi lokal; kontrak minimum tidak mewajibkan riwayat revisi permanen. Audit server atau restore versi lama dapat dibahas terpisah.

## Catatan integrasi

- Struktur dan endpoint di atas merupakan usulan, belum tersedia. Format enum `kind` dan `form` mengikuti editor saat ini agar tidak kehilangan bentuk ketika layout disimpan dan dibuka kembali.
- Preview lama tersimpan di `emi.eventLayout.v2` dan foto di IndexedDB. Migrasi data lama ke server memerlukan strategi upload foto dan penyimpanan plan yang disepakati; tidak terjadi otomatis.

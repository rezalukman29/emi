# Kebutuhan API Event Parties

Dokumen usulan untuk tim backend berdasarkan **Event Detail → Parties**. Tab ini mencatat orang-orang yang terlibat dalam sebuah event beserta peran dan kontaknya. Saat ini datanya masih tersimpan di browser (`emi.eventParties.v1`); endpoint dan respons berikut belum terintegrasi.

## Endpoint yang diusulkan

Semua endpoint menggunakan `User-Id` dan autentikasi yang berlaku. Backend memverifikasi bahwa event dan data parties merupakan milik tenant pengguna.

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/v1/events/{event_id}/parties` | Daftar orang yang terlibat dalam event |
| POST | `/v1/events/{event_id}/parties` | Menambahkan orang |
| GET | `/v1/parties/{id}` | Detail satu orang |
| PUT | `/v1/parties/{id}` | Mengubah data orang |
| DELETE | `/v1/parties/{id}` | Menghapus data orang |

Path mengikuti usulan F-21 pada `docs/backend-notes.md`; metode update di dokumen ini diusulkan PUT. Nama endpoint dan field dapat disepakati bersama BE.

## Role sesuai UI

Satu orang memiliki satu role per record; satu event dapat memiliki banyak orang pada role yang sama.

| Nilai API | Label UI |
| --- | --- |
| `CLIENT` | Client |
| `COUPLE` | Couple / host |
| `PLANNER` | Planner / WO |
| `VENUE` | Venue |
| `VENDOR` | Vendor |
| `CREW` | Crew |
| `MC` | MC / host |
| `PHOTO` | Photo & video |
| `MUSIC` | Music / entertainment |
| `SECURITY` | Security |
| `OTHER` | Other |

Nilai enum uppercase adalah usulan kontrak API; frontend preview saat ini menggunakan nilai lowercase. Nama orang, perusahaan, dan kontak adalah teks bebas; tidak perlu terhubung ke master user atau vendor untuk memenuhi UI saat ini.

## GET `/v1/events/{event_id}/parties`

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `event_id` | integer, wajib, path | ID event |
| `search` | string, opsional, query | Cari tanpa membedakan huruf besar/kecil pada nama, perusahaan, role detail, nomor telepon, dan email |
| `role` | string, opsional, query | Salah satu nilai role di atas; kosong berarti semua role |

Contoh: `GET /v1/events/73/parties?search=dekorasi&role=VENDOR`.

### Contoh respons tanpa filter

```json
{
  "success": true,
  "message": "event parties",
  "data": {
    "event_id": 73,
    "total": 3,
    "counts_by_role": {
      "CLIENT": 1,
      "PLANNER": 0,
      "VENUE": 1,
      "VENDOR": 1
    },
    "missing_key_roles": ["PLANNER"],
    "items": [
      {
        "id": 101,
        "event_id": 73,
        "name": "Rina Kartika",
        "role": "CLIENT",
        "role_detail": "Perwakilan client",
        "company": "PT Acara Bahagia",
        "phone": "081234567890",
        "email": "rina@example.com",
        "is_main": true,
        "note": "Kontak utama untuk persetujuan dekorasi",
        "created_at": "2026-12-01T09:00:00+07:00",
        "updated_at": "2026-12-01T09:00:00+07:00"
      },
      {
        "id": 102,
        "event_id": 73,
        "name": "Reza Lukman",
        "role": "VENUE",
        "role_detail": "Koordinator venue",
        "company": "The Meru",
        "phone": "081222333444",
        "email": "reza@example.com",
        "is_main": true,
        "note": "Tiba pukul 06:00 untuk load-in",
        "created_at": "2026-12-02T10:00:00+07:00",
        "updated_at": "2026-12-02T10:00:00+07:00"
      },
      {
        "id": 103,
        "event_id": 73,
        "name": "Andi Pratama",
        "role": "VENDOR",
        "role_detail": "Florist",
        "company": "Dekorasi Indah",
        "phone": "081298765432",
        "email": "andi@example.com",
        "is_main": false,
        "note": "Membawa bunga untuk area ceremony",
        "created_at": "2026-12-03T11:00:00+07:00",
        "updated_at": "2026-12-03T11:00:00+07:00"
      }
    ]
  }
}
```

- `items` memuat hasil sesuai filter; `total`, `counts_by_role`, dan `missing_key_roles` dihitung dari **seluruh data aktif pada event sebelum filter** agar jumlah chip dan daftar role yang belum terisi tetap benar. Role tanpa orang boleh tidak ada pada `counts_by_role` dan dianggap 0.
- `missing_key_roles` berisi role yang belum memiliki orang dari `CLIENT`, `PLANNER`, dan `VENUE`; saat ketiganya terisi hasilnya `[]`.
- Urutan yang disarankan: sesuai urutan tabel role di atas, lalu `is_main: true` terlebih dahulu, kemudian nama A–Z. FE juga dapat melakukan pengelompokan dari `items`.
- Bila event belum memiliki parties, kembalikan `total: 0`, `items: []`, dan `missing_key_roles: ["CLIENT", "PLANNER", "VENUE"]`.

## POST `/v1/events/{event_id}/parties`

`event_id` diambil dari path. Contoh request sesuai form **Add a person**:

```json
{
  "name": "Reza Lukman",
  "role": "VENUE",
  "role_detail": "Koordinator venue",
  "company": "The Meru",
  "phone": "081222333444",
  "email": "reza@example.com",
  "is_main": true,
  "note": "Tiba pukul 06:00 untuk load-in"
}
```

| Field API | Field UI | Aturan |
| --- | --- | --- |
| `name` | Name | string wajib, tidak kosong setelah trim |
| `role` | Role | string wajib, salah satu enum di atas; default pilihan UI `CLIENT` |
| `role_detail` | Role detail | string opsional, misalnya Florist atau father of the bride |
| `company` | Company | string opsional |
| `phone` | Phone / WhatsApp | string opsional; simpan sebagai string agar angka 0 di depan tetap ada |
| `email` | E-mail | string opsional; bila diisi harus berformat email valid |
| `is_main` | Main contact for this role | boolean, default `false` |
| `note` | Note | string opsional |

Respons sukses mengembalikan objek yang baru dibuat dalam `data`:

```json
{
  "success": true,
  "message": "event party created",
  "data": {
    "id": 102,
    "event_id": 73,
    "name": "Reza Lukman",
    "role": "VENUE",
    "role_detail": "Koordinator venue",
    "company": "The Meru",
    "phone": "081222333444",
    "email": "reza@example.com",
    "is_main": true,
    "note": "Tiba pukul 06:00 untuk load-in",
    "created_at": "2026-12-02T10:00:00+07:00",
    "updated_at": "2026-12-02T10:00:00+07:00"
  }
}
```

## GET / PUT / DELETE `/v1/parties/{id}`

- **GET** mengembalikan satu objek seperti respons POST dalam `data`.
- **PUT** menerima field yang sama seperti POST, termasuk `is_main: false` untuk melepas penanda; respons mengembalikan objek terbaru. `event_id` tidak diubah dari payload.
- **DELETE** menghapus satu record dan mengembalikan `{ "success": true, "message": "event party deleted" }`. Setelah create, update, dan delete berhasil, FE refetch daftar, jumlah chip, dan missing roles.
- UI preview saat ini memiliki aksi **Undo** setelah hapus. Usulan untuk mempertahankannya adalah soft delete dan endpoint restore terpisah; jika BE tidak menyediakan restore, FE perlu mengganti pengalaman hapus tersebut. Endpoint restore belum termasuk kontrak CRUD minimum ini.

## Aturan dan validasi

- Tolak `name` kosong, `role` di luar enum, email yang tidak valid saat diisi, ID yang tidak ada, serta akses lintas tenant; gunakan respons 4xx dengan `message` yang dapat ditampilkan di UI.
- `phone`, `email`, dan field opsional yang tidak diisi dikembalikan sebagai string kosong secara konsisten. FE membentuk tautan telepon, WhatsApp, dan email dari nilai kontak; tidak perlu endpoint khusus.
- Preview saat ini mengizinkan lebih dari satu `is_main: true` dalam satu role. Jika diinginkan hanya satu kontak utama per role per event, aturan penggantian kontak utama perlu disepakati sebelum BE menerapkannya.
- Saat event dihapus, data parties terkait ikut terhapus atau tidak lagi dapat diakses sesuai kebijakan penghapusan event.
- Data lama di localStorage tidak otomatis masuk ke backend. Kebutuhan migrasi perlu disepakati sebelum preview lokal diganti.

Dokumen ini adalah usulan untuk request ke BE; belum ada endpoint atau perubahan UI yang diimplementasikan.

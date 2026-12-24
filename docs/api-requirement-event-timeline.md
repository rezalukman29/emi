# Kebutuhan API Event Timeline

Dokumen usulan untuk tim backend, berdasarkan tab **Event Detail → Timeline**. Nama endpoint dan struktur di bawah merupakan kontrak yang diusulkan, belum tersedia atau terintegrasi.

## Tujuan

Menyimpan agenda per event di server agar dapat dilihat dan dikelola bersama, baik dalam tampilan List maupun Calendar. Saat ini agenda masih tersimpan di browser. Satu tanggal dapat memiliki beberapa agenda.

## Data bawaan

Setiap event memiliki tiga milestone yang ditampilkan otomatis:

| Kode | Nama | Tanggal |
| --- | --- | --- |
| `EVENT_START` | Event starts | `event_start` |
| `EVENT_END` | Event ends | `event_end` |
| `ITEMS_DUE_BACK` | Items due back | `event_end` + 1 hari kalender |

**Usulan:** milestone dihitung dari data event saat GET, bukan dibuat ulang sebagai record setiap kali dibaca. Dengan begitu tanggal ikut berubah ketika tanggal event diedit dan tidak muncul duplikasi. Milestone ditandai `source: "SYSTEM"` serta `editable: false`; CRUD di bawah berlaku untuk agenda yang dibuat pengguna. Jika tanggal sumber belum tersedia, milestone terkait tidak dikembalikan. Jumlah barang untuk Items due back dikembalikan sebagai `item_qty` bila tersedia; jangan mengganti data yang tidak tersedia dengan angka perkiraan.

## Endpoint yang diusulkan

Semua endpoint menggunakan header autentikasi `User-Id` dan autentikasi yang sudah berlaku. Akses dibatasi pada event milik tenant pengguna.

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/v1/events/{event_id}/timeline` | Daftar timeline satu event |
| GET | `/v1/events/{event_id}/timeline/calendar` | Kalender timeline satu event per bulan |
| POST | `/v1/event-timeline` | Membuat agenda |
| GET | `/v1/event-timeline/{id}` | Detail satu agenda |
| PUT | `/v1/event-timeline/{id}` | Mengubah agenda atau statusnya |
| DELETE | `/v1/event-timeline/{id}` | Menghapus agenda |

### GET `/v1/events/{event_id}/timeline`

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `event_id` | integer, wajib, path | ID event |
| `kind` | string, opsional | Filter satu atau beberapa jenis, dipisahkan koma; bila kosong semua jenis |
| `include_milestones` | boolean, opsional | Default `true`; `false` menyembunyikan milestone sistem |

List mengembalikan seluruh tanggal, diurutkan berdasarkan tanggal lalu jam mulai; agenda tanpa jam diletakkan terakhir pada tanggalnya. Filter `kind` berlaku untuk agenda pengguna dengan logika OR, misalnya `?kind=CLIENT,VENDOR` menampilkan agenda CLIENT atau VENDOR. Nilai yang didukung: `CLIENT`, `VENDOR`, `INTERNAL`, `SITE_VISIT`, `DEADLINE`, `PAYMENT`, dan `OTHER`. Tanpa `kind`, semua agenda ditampilkan. Filter ini tidak menyembunyikan milestone sistem; gunakan `include_milestones=false` untuk menyembunyikannya. Setiap pilihan UI mengirim ulang parameter `kind` yang aktif.

#### Contoh respons List

```json
{
  "success": true,
  "message": "event timeline",
  "data": {
    "event_id": 73,
    "items": [
      {
        "event_id": 73,
        "source": "USER",
        "milestone_code": null,
        "editable": true,
        "start_time": "10:00",
        "end_time": "11:00",
        "details": "Membahas konsep panggung",
        "pic": "Dewi",
        "location": "Jakarta",
        "status": "PLANNED",
        "item_qty": null,
        "created_at": "2026-11-30T10:00:00+07:00",
        "updated_at": "2026-11-30T10:00:00+07:00",
        "id": 101,
        "title": "Meeting dengan client",
        "date": "2026-12-01",
        "kind": "CLIENT"
      },
      {
        "event_id": 73,
        "source": "USER",
        "milestone_code": null,
        "editable": true,
        "start_time": "14:00",
        "end_time": "15:00",
        "details": "Konfirmasi pengiriman dekorasi",
        "pic": "Andi",
        "location": "Venue",
        "status": "PLANNED",
        "item_qty": null,
        "created_at": "2026-11-30T10:00:00+07:00",
        "updated_at": "2026-11-30T10:00:00+07:00",
        "id": 102,
        "title": "Koordinasi vendor dekorasi",
        "date": "2026-12-01",
        "kind": "VENDOR"
      },
      {
        "id": null,
        "event_id": 73,
        "source": "SYSTEM",
        "milestone_code": "EVENT_START",
        "editable": false,
        "title": "Event starts",
        "date": "2026-12-10",
        "start_time": null,
        "end_time": null,
        "kind": "WAREHOUSE",
        "details": "",
        "pic": "",
        "location": "",
        "status": null,
        "item_qty": null,
        "created_at": null,
        "updated_at": null
      },
      {
        "id": null,
        "event_id": 73,
        "source": "SYSTEM",
        "milestone_code": "EVENT_END",
        "editable": false,
        "title": "Event ends",
        "date": "2026-12-12",
        "start_time": null,
        "end_time": null,
        "kind": "WAREHOUSE",
        "details": "",
        "pic": "",
        "location": "",
        "status": null,
        "item_qty": null,
        "created_at": null,
        "updated_at": null
      },
      {
        "id": null,
        "event_id": 73,
        "source": "SYSTEM",
        "milestone_code": "ITEMS_DUE_BACK",
        "editable": false,
        "title": "Items due back",
        "date": "2026-12-13",
        "start_time": null,
        "end_time": null,
        "kind": "WAREHOUSE",
        "details": "",
        "pic": "",
        "location": "",
        "status": null,
        "item_qty": 25,
        "created_at": null,
        "updated_at": null
      }
    ]
  }
}
```

Contoh ini memuat dua agenda pada tanggal yang sama dan tiga milestone bawaan; event berlangsung pada 10–12 Desember 2026. `id` null pada milestone sistem; FE menggunakan kombinasi `event_id` dan `milestone_code` sebagai key.

### GET `/v1/events/{event_id}/timeline/calendar`

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `event_id` | integer, wajib, path | ID event |
| `month` | string, wajib, query | Bulan dalam format `YYYY-MM` |
| `kind` | string, opsional, query | Filter satu atau beberapa jenis, dipisahkan koma; bila kosong semua jenis |
| `include_milestones` | boolean, opsional, query | Default `true`; `false` menyembunyikan milestone sistem |

Filter `kind` berlaku untuk agenda pengguna dengan logika OR, misalnya `?kind=CLIENT,VENDOR` menampilkan agenda CLIENT atau VENDOR. Nilai yang didukung: `CLIENT`, `VENDOR`, `INTERNAL`, `SITE_VISIT`, `DEADLINE`, `PAYMENT`, dan `OTHER`. Tanpa `kind`, semua agenda ditampilkan. Filter ini tidak menyembunyikan milestone sistem; gunakan `include_milestones=false` untuk menyembunyikannya. Setiap pilihan UI mengirim ulang parameter `kind` yang aktif.

#### Contoh respons `?month=2026-12`

Gunakan bentuk `month`, `summary`, dan `days` seperti `/v1/event-calendar`; setiap `days[].events` berisi agenda atau milestone pada tanggal tersebut. Hanya tanggal yang memiliki data dikembalikan, seperti kalender existing.

```json
{
  "success": true,
  "message": "event timeline calendar",
  "data": {
    "event_id": 73,
    "month": "2026-12",
    "summary": {
      "events_this_month": 5
    },
    "days": [
      {
        "date": "2026-12-01",
        "events": [
          {
            "event_id": 73,
            "source": "USER",
            "milestone_code": null,
            "editable": true,
            "start_time": "10:00",
            "end_time": "11:00",
            "details": "Membahas konsep panggung",
            "pic": "Dewi",
            "location": "Jakarta",
            "status": "PLANNED",
            "item_qty": null,
            "created_at": "2026-11-30T10:00:00+07:00",
            "updated_at": "2026-11-30T10:00:00+07:00",
            "id": 101,
            "title": "Meeting dengan client",
            "date": "2026-12-01",
            "kind": "CLIENT"
          },
          {
            "event_id": 73,
            "source": "USER",
            "milestone_code": null,
            "editable": true,
            "start_time": "14:00",
            "end_time": "15:00",
            "details": "Konfirmasi pengiriman dekorasi",
            "pic": "Andi",
            "location": "Venue",
            "status": "PLANNED",
            "item_qty": null,
            "created_at": "2026-11-30T10:00:00+07:00",
            "updated_at": "2026-11-30T10:00:00+07:00",
            "id": 102,
            "title": "Koordinasi vendor dekorasi",
            "date": "2026-12-01",
            "kind": "VENDOR"
          }
        ]
      },
      {
        "date": "2026-12-10",
        "events": [
          {
            "id": null,
            "event_id": 73,
            "source": "SYSTEM",
            "milestone_code": "EVENT_START",
            "editable": false,
            "title": "Event starts",
            "date": "2026-12-10",
            "start_time": null,
            "end_time": null,
            "kind": "WAREHOUSE",
            "details": "",
            "pic": "",
            "location": "",
            "status": null,
            "item_qty": null,
            "created_at": null,
            "updated_at": null
          }
        ]
      },
      {
        "date": "2026-12-12",
        "events": [
          {
            "id": null,
            "event_id": 73,
            "source": "SYSTEM",
            "milestone_code": "EVENT_END",
            "editable": false,
            "title": "Event ends",
            "date": "2026-12-12",
            "start_time": null,
            "end_time": null,
            "kind": "WAREHOUSE",
            "details": "",
            "pic": "",
            "location": "",
            "status": null,
            "item_qty": null,
            "created_at": null,
            "updated_at": null
          }
        ]
      },
      {
        "date": "2026-12-13",
        "events": [
          {
            "id": null,
            "event_id": 73,
            "source": "SYSTEM",
            "milestone_code": "ITEMS_DUE_BACK",
            "editable": false,
            "title": "Items due back",
            "date": "2026-12-13",
            "start_time": null,
            "end_time": null,
            "kind": "WAREHOUSE",
            "details": "",
            "pic": "",
            "location": "",
            "status": null,
            "item_qty": 25,
            "created_at": null,
            "updated_at": null
          }
        ]
      }
    ]
  }
}
```

`summary.events_this_month` pada endpoint ini adalah jumlah seluruh entri timeline yang dikembalikan dalam bulan tersebut, termasuk milestone jika diminta. Struktur dan field tiap objek pada `days[].events` sama seperti `items[]` pada List. FE memakai `event_start` dan `event_end` dari detail event untuk highlight rentang event pada kalender.

### POST `/v1/event-timeline`

```json
{
  "event_id": 73,
  "title": "Meeting dengan client",
  "date": "2026-12-01",
  "start_time": "10:00",
  "end_time": "11:00",
  "kind": "CLIENT",
  "details": "Membahas konsep panggung",
  "pic": "Dewi",
  "location": "Jakarta"
}
```

| Field | Aturan |
| --- | --- |
| `event_id` | integer, wajib, harus milik tenant |
| `title` | string, wajib, tidak boleh kosong setelah trim; label modal **What** |
| `date` | string, wajib, tanggal valid `YYYY-MM-DD` |
| `start_time`, `end_time` | opsional, `HH:mm` 24 jam atau null; jika keduanya diisi, `end_time >= start_time` pada tanggal yang sama |
| `kind` | wajib: `CLIENT`, `VENDOR`, `INTERNAL`, `SITE_VISIT`, `DEADLINE`, `PAYMENT`, `OTHER` |
| `details`, `pic`, `location` | string opsional; `location` adalah teks bebas pada field **Where**, bukan `location_id` |

Status awal `PLANNED`; respons mengembalikan objek agenda lengkap seperti contoh List, dengan ID dari backend dan `source: "USER"`.

### GET / PUT / DELETE `/v1/event-timeline/{id}`

- **GET** mengembalikan objek agenda lengkap dalam `data`.
- **PUT** menerima field yang sama dengan POST dan `status`: `PLANNED`, `DONE`, atau `CANCELLED`. Untuk perubahan status saja, usulan dukung partial update sehingga `{"status":"DONE"}` tidak mengosongkan field lain. Jika BE memilih full update, mohon sepakati agar FE selalu mengirim seluruh field.
- **DELETE** menghapus agenda pengguna dan mengembalikan `{ "success": true, "message": "event timeline deleted" }`. Milestone sistem tidak dapat diubah atau dihapus melalui endpoint agenda.
- Setelah create/update/delete berhasil, FE melakukan refetch List atau Calendar yang sedang aktif, termasuk ringkasan terkait.

Contoh filter:

```http
GET /v1/events/73/timeline?kind=CLIENT,VENDOR
GET /v1/events/73/timeline/calendar?month=2026-12&kind=CLIENT,VENDOR&include_milestones=false
```

Dengan contoh data di atas, permintaan pertama mengembalikan dua agenda dan tiga milestone; permintaan kedua hanya mengembalikan dua agenda pada 1 Desember. `summary.events_this_month` pada permintaan kedua bernilai `2`.

## Validasi dan kondisi error

- Tolak `kind`, `status`, tanggal, bulan, dan jam yang tidak valid dengan respons 4xx dan `message` yang dapat ditampilkan kepada pengguna.
- Tolak `end_time < start_time`, event tidak ditemukan, akses lintas tenant, serta operasi ke agenda yang tidak ditemukan atau tidak berhak diakses.
- Tanggal event maupun agenda adalah tanggal lokal kalender; jangan menggeser hari akibat konversi UTC. Timestamp audit sebaiknya ISO 8601 dengan zona waktu.
- Bila event dihapus, agenda terkait harus ikut terhapus atau tidak lagi dapat diakses.

## Catatan integrasi

- Endpoint dan nama field di atas adalah usulan untuk disepakati BE dan FE. Belum ada perubahan aplikasi atau API yang diterapkan oleh dokumen ini.
- `SITE_VISIT` dipetakan ke nilai UI existing `site`; enum lain juga perlu dipetakan ke nilai frontend yang saat ini lowercase.
- UI existing memiliki milestone tambahan berdasarkan scan dan opsi preparation plan. Kebutuhan minimum dalam dokumen ini adalah tiga milestone di atas dan CRUD agenda; sumber milestone scan tambahan serta template perlu kesepakatan terpisah jika tetap dipakai setelah integrasi.
- Agenda lama di localStorage tidak otomatis berpindah ke backend; kebutuhan migrasi perlu disepakati sebelum preview lokal diganti.

# Requirement API — Checklist Settings

Tanggal requirement: 8 Desember 2026. Status per 10 Desember 2026: **kontrak GET/PUT diverifikasi di Swagger dan Checklist Settings sudah terintegrasi**. Validasi menggunakan mock API; request tenant terautentikasi serta aturan tugas/e-mail belum diuji langsung.

## 1. Tujuan dan cakupan

Menyimpan konfigurasi Checklist Settings pada server, menggantikan preview browser `emi.checklistSettings.v1`. Pengaturan berlaku untuk **seluruh event dalam satu tenant/perusahaan**, termasuk event yang sudah ada dan event baru. Pengaturan tidak dibagi per pengguna atau per event.

Acuan UI dan nilai default: `src/pages/EventChecklistSettingsPage.tsx` dan `src/lib/checklistSettings.ts`. Nama field serta enum mengikuti usulan `ChecklistSettingsDTO` di `src/hooks/api/eventChecklistContract.ts`. Dokumen ini memperinci kontrak settings; CRUD template, tugas, foto, dan sign-off tetap merupakan modul Event Checklist.

Pengaturan ini tidak mengubah Event Settings, status event, scanning barang, atau stok.

## 2. Endpoint dan akses

| Method | Endpoint | Kegunaan | Akses |
| --- | --- | --- | --- |
| GET | `/v1/event-checklist-settings` | Konfigurasi efektif milik tenant | Pengguna login yang berhak mengakses checklist |
| PUT | `/v1/event-checklist-settings` | Simpan seluruh konfigurasi secara atomik | ADMIN |

Header mengikuti API existing: `User-Id` dan `User-Token`; PUT menggunakan `Content-Type: application/json`. BE menentukan tenant dan role dari sesi yang tervalidasi. Tidak menerima `tenant_id`, `company_id`, role, atau daftar penerima e-mail dari payload.

Ini merupakan satu konfigurasi per tenant: tidak perlu endpoint create/delete, pagination, atau `event_id`. Jika belum pernah disimpan, GET tetap mengembalikan HTTP 200 dengan nilai default. PUT pertama membuat konfigurasi tersebut.

## 3. Field payload dan default

Semua 17 field berikut wajib dikirim saat PUT. Nilai `false` adalah nilai valid dan harus tersimpan.

| Field | Tipe / nilai | Default | Pemetaan UI |
| --- | --- | --- | --- |
| `photos_enabled` | boolean | `true` | Photo evidence |
| `max_photos_per_task` | integer, 1–20 | `5` | Max photos per task |
| `allow_gallery_upload` | boolean | `true` | Kebalikan checkbox Camera only on phones |
| `notes_enabled` | boolean | `true` | Task notes |
| `require_note_for_exception` | boolean | `true` | Require a note for N/A and Issue |
| `not_applicable_enabled` | boolean | `true` | Not applicable (N/A) |
| `issues_enabled` | boolean | `true` | Report an issue |
| `sign_off_enabled` | boolean | `true` | Sign-off per group |
| `sign_off_signer` | `supervisor`, `client`, `both` | `supervisor` | Who signs |
| `require_signature` | boolean | `true` | Require a drawn signature |
| `lock_after_sign_off` | boolean | `true` | Lock tasks after sign-off |
| `notify_admins_enabled` | boolean | `true` | E-mail admins when a task is ticked |
| `notify_admins_when` | `all`, `required` | `all` | Every task / Required tasks only |
| `due_dates_enabled` | boolean | `true` | Due dates |
| `assignees_enabled` | boolean | `true` | Assignees |
| `allow_extra_tasks` | boolean | `true` | Add tasks on an event |
| `delete_permission` | `everyone`, `admin`, `nobody` | `admin` | Who can delete tasks |

Enum menggunakan huruf kecil sesuai kontrak FE. `both` berarti supervisor **dan** client; `required` mengacu ke flag `required` pada tugas, bukan kewajiban foto/report.

## 4. GET konfigurasi

```http
GET /v1/event-checklist-settings
```

Contoh response untuk admin, mengikuti pilihan pada UI:

```json
{
  "success": true,
  "message": "checklist settings",
  "data": {
    "settings": {
      "photos_enabled": true,
      "max_photos_per_task": 5,
      "allow_gallery_upload": true,
      "notes_enabled": true,
      "require_note_for_exception": true,
      "not_applicable_enabled": true,
      "issues_enabled": true,
      "sign_off_enabled": true,
      "sign_off_signer": "supervisor",
      "require_signature": true,
      "lock_after_sign_off": true,
      "notify_admins_enabled": true,
      "notify_admins_when": "all",
      "due_dates_enabled": true,
      "assignees_enabled": true,
      "allow_extra_tasks": true,
      "delete_permission": "admin"
    },
    "notification_recipients": [
      {
        "user_id": 160,
        "name": "Rina Kartika",
        "email": "rina@example.com"
      },
      {
        "user_id": 171,
        "name": "Budi Santoso",
        "email": "budi@example.com"
      }
    ],
    "notification_recipients_total": 2,
    "updated_at": "2026-12-08T09:30:00+07:00",
    "updated_by": {
      "id": 160,
      "name": "Rina Kartika"
    }
  }
}
```

- `data.settings` memuat DTO konfigurasi. Wrapper ini memperinci usulan kontrak awal yang hanya menyebut DTO langsung; hook FE nantinya perlu membaca `data.settings`.
- `notification_recipients` adalah daftar admin penerima potensial, tetap dapat ditampilkan ketika notifikasi dimatikan; bukan bukti e-mail sudah dikirim.
- Daftar penerima dan totalnya hanya dikembalikan kepada ADMIN. Untuk pengguna lain, kedua field tersebut **dihilangkan**; `settings` tetap lengkap.
- Daftar penerima dihitung BE dari seluruh user tenant, tidak dibatasi halaman pertama API user. Gunakan role ADMIN yang otoritatif, user aktif, e-mail valid, dan deduplikasi alamat. Jangan menggantungkan role pada `is_admin` saja karena login ADMIN dapat memiliki `is_admin: 0`.
- `updated_at` dan `updated_by` bernilai `null` jika tenant masih menggunakan default yang belum pernah disimpan. Timestamp menggunakan ISO 8601 dengan offset zona waktu.

## 5. PUT konfigurasi

Payload berbentuk **flat**, hanya field konfigurasi; tidak menyertakan wrapper `settings`, penerima e-mail, atau metadata.

```http
PUT /v1/event-checklist-settings
Content-Type: application/json
```

```json
{
  "photos_enabled": true,
  "max_photos_per_task": 5,
  "allow_gallery_upload": true,
  "notes_enabled": true,
  "require_note_for_exception": true,
  "not_applicable_enabled": true,
  "issues_enabled": true,
  "sign_off_enabled": true,
  "sign_off_signer": "supervisor",
  "require_signature": true,
  "lock_after_sign_off": true,
  "notify_admins_enabled": true,
  "notify_admins_when": "all",
  "due_dates_enabled": true,
  "assignees_enabled": true,
  "allow_extra_tasks": true,
  "delete_permission": "admin"
}
```

Response HTTP 200 memiliki struktur yang sama dengan GET, `message: "checklist settings updated"`, serta metadata penyimpan terbaru. Simpan seluruh field dalam satu transaksi; jika satu field invalid, tidak ada perubahan parsial.

Nilai wajib mengikuti tipe di tabel: bukan string `"true"`/`"false"`, bukan `null`, dan `max_photos_per_task` bukan pecahan. Tolak enum, field hilang, serta field tambahan yang tidak didukung dengan HTTP 422. Jika fitur induk dimatikan, pilihan turunannya tetap disimpan agar tersedia lagi ketika dinyalakan; BE tidak memaksa pilihan turunan menjadi `false`.

## 6. Aturan penerapan pada Event Checklist

Aturan berikut harus diterapkan BE pada endpoint aksi checklist, sehingga berlaku juga untuk akses API langsung.

### Foto dan catatan

- Jika `photos_enabled=true`, tugas dengan `requires_photo=true` wajib memiliki minimal satu foto sebelum status menjadi `done`. Jika foto dimatikan, syarat foto tidak aktif; flag dan foto lama tetap disimpan.
- Batasi upload aktif per tugas sesuai `max_photos_per_task`. Jika batas diturunkan di bawah jumlah foto existing, jangan hapus foto lama; tolak penambahan sampai jumlahnya di bawah batas. Foto yang sudah dihapus tidak dihitung.
- `allow_gallery_upload=false` meminta FE memakai kamera pada perangkat ponsel. Ini kebijakan pemilihan berkas di klien; BE tidak dapat membuktikan asal kamera hanya dari file upload. Batas jumlah dan validasi file tetap ditegakkan BE.
- Jika `notes_enabled=true` dan `require_note_for_exception=true`, perubahan status ke `na` atau `issue` wajib memiliki catatan yang tidak kosong setelah trim.
- Tugas dengan `requires_report=true` tetap wajib memiliki laporan/catatan sebelum `done`, walaupun catatan umum dimatikan. Field laporan perlu tetap tersedia untuk tugas tersebut.
- Mematikan catatan tidak menghapus catatan/laporan existing.

### Status tugas

- `not_applicable_enabled=false` melarang perubahan baru ke `na`; `issues_enabled=false` melarang perubahan baru ke `issue`.
- Status `na`/`issue` yang sudah tersimpan tetap dikembalikan dan tidak diubah otomatis. Tugas dapat diselesaikan/dibuka kembali sesuai izin yang berlaku.
- `done` dan `na` dihitung resolved. `issue` yang belum diselesaikan menghalangi sign-off grup, termasuk issue pada tugas opsional. Semua tugas wajib harus resolved sebelum sign-off.
- Mengembalikan tugas ke `open` tidak menghapus foto atau laporan. Semua perubahan status dicatat pada activity log.

### Sign-off per grup

- Grup checklist tidak harus mengikuti stage event. Sign-off berlaku untuk grup yang dipilih, bukan otomatis mengganti status event.
- `supervisor`: satu sign-off supervisor; `client`: satu sign-off client; `both`: dua sign-off, masing-masing kategori. Kategori penanda tangan berbeda dari role login pengguna.
- Setiap sign-off menyimpan nama, kategori, waktu, pelaku pencatatan, dan tanda tangan jika diwajibkan. Jika `require_signature=true`, tolak tanda tangan kosong.
- Jika `sign_off_enabled=true` dan seluruh kategori yang diwajibkan sudah menandatangani, `lock_after_sign_off=true` mengunci perubahan tugas, foto, dan penghapusan dalam grup. Sign-off parsial pada mode `both` belum mengunci grup.
- Admin dapat membuka kembali melalui aksi reopen khusus dengan alasan dan audit trail; hapus/ubah tugas biasa tidak boleh melewati lock. Riwayat sign-off lama tetap disimpan.
- Konfigurasi efektif mengikuti settings terbaru. Mematikan sign-off/lock menonaktifkan lock tersebut tanpa menghapus sejarah. Mengubah signer ke `both` mempertahankan sign-off yang sesuai dan meminta kategori yang masih kurang.

### Planning dan permissions

- Mematikan due dates/assignees menonaktifkan input dan pemakaian fitur terkait; simpan nilai existing agar tidak hilang saat fitur dinyalakan kembali. Assignee harus berasal dari tenant yang sama.
- `allow_extra_tasks=false` melarang pembuatan tugas tambahan langsung di event. Ini tidak menghapus tugas existing atau menghentikan pembuatan tugas dari template oleh sistem.
- `delete_permission=everyone`: pengguna tenant yang memiliki akses perubahan checklist dapat menghapus; `admin`: hanya ADMIN; `nobody`: tidak ada yang dapat menghapus langsung, termasuk ADMIN sampai kebijakan diubah.
- Aturan penghapusan juga berlaku pada penghapusan grup yang akan menghapus tugas di dalamnya. Grup terkunci tetap perlu reopen terlebih dahulu. Simpan audit penghapusan.

## 7. Notifikasi e-mail admin

BE mengirim e-mail ketika tugas **bertransisi dari status selain `done` ke `done`**, bila `notify_admins_enabled=true`. Mode `all` berlaku untuk seluruh tugas; `required` hanya tugas dengan `required=true`.

- Jangan mengirim saat GET, menyimpan settings, perubahan catatan saja, perubahan ke N/A/Issue/open, atau request status `done` ulang ketika sudah `done`.
- Jika tugas dibuka kembali lalu ditandai done lagi, itu transisi baru dan dapat mengirim notifikasi baru.
- Ambil penerima dari admin aktif tenant pada waktu transisi; jangan menerima alamat dari klien. Jika tidak ada penerima valid, tugas tetap berhasil dan delivery dicatat sebagai skipped.
- Isi minimal: nama/kode event, grup, tugas, nama pelaku, waktu lengkap dengan zona, dan tautan Event Detail/checklist.
- Gunakan queue/outbox dengan ID transisi unik agar retry request/worker tidak menghasilkan job duplikat untuk transisi yang sama. Simpan perubahan tugas, activity, dan job dalam satu transaksi. Kegagalan layanan e-mail tidak membatalkan tugas yang sudah berhasil disimpan; lakukan retry dan catat status delivery.
- Halaman settings tidak membutuhkan endpoint kirim e-mail manual. Outbox lokal pada preview bukan pengiriman e-mail sungguhan.

## 8. Perilaku FE saat integrasi

1. Buka halaman: GET settings, tampilkan loading/error/retry, lalu isi draft dari response.
2. Mengubah toggle/input hanya mengubah draft; tidak melakukan PUT per perubahan.
3. Save: PUT semua field, gunakan hasil server sebagai konfigurasi tersimpan, lalu invalidasi/refetch settings dan checklist yang terdampak. Tampilkan berhasil hanya setelah API sukses.
4. Discard: kembalikan draft ke konfigurasi terakhir dari server.
5. Reset to recommended defaults: isi draft dengan nilai default tabel; pengguna tetap harus menekan Save. Tidak perlu endpoint reset terpisah.
6. Jika Save gagal, pertahankan draft. Jangan mengganti kegagalan API dengan localStorage seolah berhasil. Pengguna lain/perangkat lain mendapatkan konfigurasi terbaru saat refetch.
7. Non-admin tidak dapat membuka pengaturan admin atau melakukan PUT; tetap gunakan konfigurasi server saat menjalankan checklist.

## 9. Error response

| HTTP | Kondisi |
| --- | --- |
| 401 | Sesi/token tidak valid |
| 403 | Non-admin mencoba PUT atau pengguna tidak berhak mengakses checklist |
| 422 | Payload settings tidak valid; pada aksi tugas: bukti/catatan wajib belum lengkap atau fitur dilarang |
| 423 | Khusus aksi tugas/foto/grup: grup terkunci setelah sign-off |
| 500 | Kesalahan server; konfigurasi sebelumnya tetap berlaku |

Contoh validasi PUT:

```json
{
  "success": false,
  "message": "validation failed",
  "errors": [
    {
      "field": "max_photos_per_task",
      "message": "max_photos_per_task must be an integer between 1 and 20"
    }
  ]
}
```

## 10. Acceptance criteria BE/FE

- Tenant baru mendapatkan seluruh default melalui GET tanpa perlu create manual.
- Save seluruh toggle ke `false`, reload, dan login dari perangkat lain tetap menghasilkan nilai yang tersimpan.
- Employee tidak dapat PUT; user tenant lain tidak dapat membaca/mengubah konfigurasi maupun penerima e-mail tenant ini.
- Max foto 0, 21, pecahan, enum tidak dikenal, dan field mandatory yang hilang ditolak tanpa perubahan parsial.
- Reset/Discard tidak mengubah data server sebelum Save.
- Mode kamera-only terpetakan terbalik dengan `allow_gallery_upload`.
- Mematikan fitur tidak menghapus foto, catatan, status, assignee, due date, atau riwayat tanda tangan existing.
- Tugas wajib foto/report serta catatan exception divalidasi pada endpoint aksi BE, bukan hanya UI.
- Grup dengan tugas wajib belum resolved atau issue terbuka tidak dapat sign-off; mode `both` memerlukan dua kategori.
- Lock dan izin hapus tidak dapat dilewati melalui endpoint foto, tugas, atau penghapusan grup.
- Satu transisi done menghasilkan satu job per penerima, retry tidak menggandakan job; gangguan e-mail tidak menggagalkan penyimpanan tugas.
- Daftar penerima menampilkan admin aktif seluruh tenant, termasuk admin di luar halaman pertama daftar user.

Dokumen ini hanya requirement settings dan aturan yang bergantung padanya. GET/PUT settings telah diintegrasikan; hasil pengiriman e-mail dan penegakan aturan pada endpoint tugas masih perlu diuji saat integrasi tugas checklist.

# Kebutuhan API Event Finance

Dokumen usulan untuk tim backend berdasarkan **Event Detail → Finance**. Saat ini kontrak, invoice, pembayaran, biaya manual, dan extra charges masih disimpan di browser. Biaya rental dan outsource berasal dari data backend. Nama endpoint dan struktur di bawah merupakan usulan untuk disepakati dengan BE.

## Endpoint yang diusulkan

Semua endpoint memakai autentikasi dan header `User-Id` yang berlaku. BE memvalidasi akses tenant serta hak pengguna terhadap event dan data keuangan.

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/v1/events/{event_id}/finance` | Mengambil data Finance dan ringkasan event |
| PUT | `/v1/events/{event_id}/finance/contract` | Menyimpan nama client dan nilai kontrak |
| POST | `/v1/events/{event_id}/finance/invoice-schedule` | Membuat invoice DP dan pelunasan dari kontrak |
| GET | `/v1/events/{event_id}/finance/invoices` | Daftar invoice event |
| GET | `/v1/invoices/{invoice_id}` | Detail invoice dan pembayaran untuk View / Print |
| PATCH | `/v1/invoices/{invoice_id}` | Mengubah status draft menjadi sent |
| POST | `/v1/invoices/{invoice_id}/payments` | Mencatat pembayaran invoice |
| POST | `/v1/events/{event_id}/finance/costs` | Menambahkan biaya manual |
| DELETE | `/v1/events/{event_id}/finance/costs/{cost_id}` | Menghapus biaya manual |
| POST | `/v1/events/{event_id}/finance/extra-charges` | Menambahkan biaya tambahan untuk client |
| POST | `/v1/events/{event_id}/finance/extra-charges/invoice` | Membuat invoice dari extra charges yang belum ditagihkan |

## Ketentuan umum

- Nominal dikirim sebagai angka rupiah tanpa pemisah ribuan; perhitungan dilakukan di BE menggunakan presisi yang aman untuk uang. Contoh: `123000` ditampilkan FE sebagai `Rp123.000`.
- Tanggal menggunakan `YYYY-MM-DD`; timestamp audit menggunakan ISO 8601 beserta zona waktu. Tanggal hari ini untuk jatuh tempo mengikuti zona waktu bisnis yang disepakati, misalnya `Asia/Jakarta`.
- Nilai kontrak dan extra charges merupakan nilai sebelum pajak. Nilai pajak dan total invoice disimpan sebagai snapshot ketika invoice dibuat agar perubahan tarif tidak mengubah invoice lama.
- Biaya rental dan outsource dihitung dari data event terkait, bukan disimpan ulang sebagai biaya manual. Sumber saat ini adalah `loan-items.rental_cost` dan `outsource-items.total_cost`. Status yang harus disertakan, terutama data cancelled, perlu disepakati dengan BE.
- Jika sumber biaya otomatis gagal diambil, respons harus menyampaikan error atau status data tidak tersedia; jangan diam-diam menganggap biayanya nol.

### Biaya otomatis pada event

Bagian **Costs** selalu menampilkan dua baris: **Vendor rentals** dan **Outsource**, termasuk saat event belum memiliki barang rental atau outsource. BE selalu mengembalikan `summary.rental_cost` dan `summary.outsource_cost`; nilainya `0` jika tidak ada data terkait yang memenuhi ketentuan perhitungan.

- **Vendor rentals** (`rental_cost`): jumlah `rental_cost` dari barang rental yang terkait dengan `event_id` tersebut. Jika sumber hanya menyimpan biaya per unit, total setiap barang adalah `qty × rental_cost_per_unit`.
- **Outsource** (`outsource_cost`): jumlah `total_cost` dari barang outsource yang terkait dengan `event_id` tersebut.
- Biaya kedua baris dihitung ulang dari data sumber saat Finance dimuat, sehingga perubahan barang atau biayanya tercermin dalam ringkasan event. Data dari event lain dan rental tanpa event tidak termasuk.
- Kedua baris bersifat otomatis: tidak dibuat, diubah, atau dihapus melalui endpoint biaya manual. Baris tetap ditampilkan meskipun nilainya nol.

Ketentuan status yang masuk perhitungan, khususnya apakah barang berstatus cancelled dikecualikan, masih perlu disepakati dengan BE.

## GET `/v1/events/{event_id}/finance`

Mengembalikan data untuk empat kartu ringkasan, Contract, Costs, Invoices, dan Extra charges. Jika event belum memiliki data finance, kembalikan struktur kosong dengan nilai angka `0` dan array kosong.

Contoh respons sesuai tampilan:

```json
{
  "success": true,
  "message": "event finance",
  "data": {
    "event_id": 73,
    "currency": "IDR",
    "contract": { "client_name": "Reza", "value": 123000 },
    "tax_rate": 11,
    "summary": {
      "contract_value": 123000,
      "extra_charges_total": 153000,
      "revenue": 276000,
      "rental_cost": 0,
      "outsource_cost": 0,
      "manual_cost": 10000,
      "total_cost": 10000,
      "margin": 266000,
      "margin_percentage": 96,
      "invoiced_total": 36630,
      "paid_total": 13320,
      "outstanding_total": 23310,
      "overpaid_total": 0
    },
    "costs": [
      { "id": 41, "category": "TRANSPORT", "amount": 10000, "note": "" }
    ],
    "invoices": [
      { "id": 101, "number": "INV-2612-001", "description": "Extra charges", "kind": "EXTRA", "subtotal": 20000, "tax_rate": 11, "tax_amount": 2200, "total": 22200, "paid_amount": 0, "outstanding_amount": 22200, "due_date": "2026-12-13", "status": "SENT" },
      { "id": 102, "number": "INV-2612-002", "description": "Extra charges", "kind": "EXTRA", "subtotal": 12000, "tax_rate": 11, "tax_amount": 1320, "total": 13320, "paid_amount": 13320, "outstanding_amount": 0, "due_date": "2026-12-13", "status": "PAID" },
      { "id": 103, "number": "INV-2612-003", "description": "Extra charges", "kind": "EXTRA", "subtotal": 1000, "tax_rate": 11, "tax_amount": 110, "total": 1110, "paid_amount": 0, "outstanding_amount": 1110, "due_date": "2026-12-13", "status": "DRAFT" }
    ],
    "extra_charges": [
      { "id": 201, "type": "BROKEN", "description": "2 kursi patah", "amount": 20000, "invoice_id": 101 },
      { "id": 202, "type": "LOST", "description": "peniti hilang", "amount": 12000, "invoice_id": 102 },
      { "id": 203, "type": "LATE", "description": "HT telat", "amount": 1000, "invoice_id": 103 },
      { "id": 204, "type": "BROKEN", "description": "panggung roboh", "amount": 120000, "invoice_id": null }
    ]
  }
}
```

### Rumus ringkasan

| Field | Perhitungan |
| --- | --- |
| `extra_charges_total` | Jumlah semua extra charges, baik sudah maupun belum ditagihkan |
| `revenue` | Kontrak + semua extra charges, sebelum pajak |
| `total_cost` | Biaya rental + outsource + biaya manual |
| `margin` | Revenue − total cost |
| `margin_percentage` | `margin / revenue × 100`, dibulatkan; `null` jika revenue nol |
| `invoiced_total` | Jumlah total invoice termasuk pajak |
| `paid_total` | Jumlah pembayaran invoice |
| `outstanding_total` | Jumlah sisa tiap invoice: `max(0, total − paid_amount)` |
| `overpaid_total` | Jumlah kelebihan tiap invoice: `max(0, paid_amount − total)` |

Contoh: Rp123.000 + Rp153.000 = Rp276.000; margin Rp276.000 − Rp10.000 = Rp266.000. Total invoice Rp36.630 dikurangi pembayaran Rp13.320 menghasilkan tagihan tersisa Rp23.310. Extra charge Rp120.000 belum ditagihkan sehingga tidak masuk `invoiced_total`.

## Contract

### PUT `/v1/events/{event_id}/finance/contract`

```json
{ "client_name": "Reza", "value": 123000 }
```

`client_name` berupa teks bebas, `value` angka nonnegatif. Respons mengembalikan objek kontrak tersimpan. Menyimpan perubahan kontrak tidak mengubah nominal invoice yang sudah dibuat.

## Invoice dan pembayaran

### POST `/v1/events/{event_id}/finance/invoice-schedule`

Membuat invoice DP dan pelunasan dari nilai kontrak. UI saat ini menyediakan opsi persentase DP, tanggal jatuh tempo DP, jumlah hari sebelum event untuk pelunasan, serta pilihan pajak.

```json
{
  "dp_percentage": 50,
  "dp_due_date": "2026-12-06",
  "final_days_before_event": 7,
  "apply_tax": true
}
```

BE mengambil tanggal mulai event dan tarif pajak yang berlaku. Nominal DP dibulatkan ke rupiah, nominal pelunasan adalah sisa kontrak; pajak dihitung dan dibulatkan untuk masing-masing invoice. Bila tanggal pelunasan hasil perhitungan sudah lewat, preview menggunakan tujuh hari setelah hari ini. Respons mengembalikan kedua invoice dalam array `data.invoices`, masing-masing berstatus `DRAFT`. Pembuatan dilakukan secara atomik dan dicegah bila jadwal kontrak sudah ada; mekanisme retry/idempotency perlu disepakati agar invoice tidak ganda. Validasi batas persentase dan kasus invoice bernilai nol perlu disepakati.

### GET `/v1/invoices/{invoice_id}`

Data cukup untuk menampilkan dan mencetak invoice tanpa bergantung pada local storage:

```json
{
  "success": true,
  "message": "invoice detail",
  "data": {
    "id": 101,
    "event_id": 73,
    "event_name": "Bvlgari NYE 2026",
    "number": "INV-2612-001",
    "client_name": "Reza",
    "description": "Extra charges",
    "kind": "EXTRA",
    "status": "SENT",
    "due_date": "2026-12-13",
    "subtotal": 20000,
    "tax_rate": 11,
    "tax_amount": 2200,
    "total": 22200,
    "paid_amount": 5000,
    "outstanding_amount": 17200,
    "lines": [{ "description": "Broken item: 2 kursi patah", "amount": 20000, "extra_charge_id": 201 }],
    "payments": [{ "id": 301, "amount": 5000, "date": "2026-12-06", "method": "TRANSFER", "note": "Pembayaran pertama" }],
    "created_at": "2026-12-06T09:00:00+07:00",
    "updated_at": "2026-12-06T10:00:00+07:00"
  }
}
```

Nomor invoice dibuat unik oleh BE. Status tersimpan yang diusulkan: `DRAFT`, `SENT`, `PAID`. Status tampilan seperti sebagian dibayar dan overdue dapat diturunkan dari pembayaran dan tanggal jatuh tempo; definisinya harus konsisten di daftar dan detail. Invoice draft tidak dianggap overdue. Daftar invoice pada GET Finance dan endpoint daftar mengembalikan nilai perhitungan yang sama.

### PATCH `/v1/invoices/{invoice_id}`

```json
{ "status": "SENT" }
```

Digunakan tombol **Mark sent** untuk invoice draft. BE memvalidasi transisi dan mengembalikan invoice terbaru. Aksi ini mencatat perubahan status; pengiriman email tidak dicakup oleh UI saat ini.

### POST `/v1/invoices/{invoice_id}/payments`

```json
{ "amount": 5000, "date": "2026-12-06", "method": "TRANSFER", "note": "Pembayaran pertama" }
```

`amount` wajib lebih dari nol, `date` wajib, `note` opsional. Metode: `TRANSFER`, `CASH`, `GIRO`, `OTHER`. BE menyimpan riwayat pembayaran, menghitung ulang saldo dan status, lalu mengembalikan pembayaran dan invoice terbaru. Mendukung beberapa pembayaran untuk satu invoice. Preview saat ini menerima pembayaran melebihi tagihan dan menampilkan kelebihannya; kebijakan penerimaan overpayment perlu dikonfirmasi bersama BE. Pembayaran pada draft membuat invoice dianggap sent, dan menjadi paid ketika jumlah pembayaran mencapai total.

## Biaya manual

### POST `/v1/events/{event_id}/finance/costs`

```json
{ "category": "TRANSPORT", "amount": 10000, "note": "Pengiriman perlengkapan" }
```

Kategori sesuai UI: `TRANSPORT`, `CREW`, `PRODUCTION`, `CONSUMPTION`, `OTHER`. `amount` wajib lebih dari nol; `note` opsional. Respons mengembalikan biaya yang dibuat beserta ID. Biaya otomatis rental dan outsource hanya dibaca dari sumbernya dan tidak dapat dihapus melalui endpoint biaya manual.

### DELETE `/v1/events/{event_id}/finance/costs/{cost_id}`

Menghapus biaya manual milik event dan mengembalikan respons sukses. Ringkasan event dihitung ulang setelah perubahan.

## Extra charges

### POST `/v1/events/{event_id}/finance/extra-charges`

```json
{ "type": "BROKEN", "description": "panggung roboh", "amount": 120000 }
```

Jenis sesuai UI: `BROKEN`, `LOST`, `LATE`, `OTHER`. Deskripsi wajib, nominal wajib lebih dari nol. Respons mengembalikan record dengan `invoice_id: null` sampai ditagihkan. Charge merupakan catatan biaya untuk client; tidak otomatis mengubah stok atau laporan barang rusak.

### POST `/v1/events/{event_id}/finance/extra-charges/invoice`

Tombol **Invoice open extra charges** membuat satu invoice dari seluruh charge yang belum ditagihkan pada saat tombol ditekan:

```json
{ "extra_charge_ids": [204], "due_date": "2026-12-13", "apply_tax": true }
```

BE memvalidasi seluruh ID milik event dan belum terhubung ke invoice, membuat invoice draft berisi satu baris per charge, lalu mengisi `invoice_id` pada setiap charge. Semua langkah harus atomik agar charge tidak tertagih dua kali. Jika ada ID yang sudah ditagihkan, kembalikan konflik dan jangan membuat invoice parsial. UI preview menggunakan jatuh tempo tujuh hari setelah pembuatan dan tarif pajak yang berlaku. Respons mengembalikan invoice beserta daftar charge yang terhubung.

## Respons dan validasi

Respons sukses mengikuti pola API existing `{ "success": true, "message": "...", "data": ... }`; respons gagal memakai `success: false` dan pesan yang dapat ditampilkan. Usulan: `400` untuk payload tidak valid, `401/403` untuk autentikasi atau akses, `404` untuk event/data yang tidak ditemukan, dan `409` untuk konflik status atau charge yang sudah ditagihkan. Semua ID relasi harus diverifikasi terhadap event dan tenant, termasuk invoice, biaya, dan pembayaran.

Setelah setiap perubahan, FE dapat memanggil ulang GET Finance agar ringkasan dan daftar konsisten. Fitur ini belum terintegrasi ke BE; nama endpoint, kebijakan status sumber biaya, pajak, dan overpayment perlu dikonfirmasi sebelum implementasi.

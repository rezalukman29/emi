# Requirement API — Project Finance

Tanggal: 16 Desember 2026. **Status: usulan untuk BE; belum diverifikasi tersedia di Swagger.**

## 1. Tujuan dan kondisi sekarang

Menu **Project Finance** menampilkan kontrak, biaya, margin, serta tagihan seluruh event milik tenant. UI berada di `src/pages/FinancePage.tsx`.

- Daftar event dan biaya rent/outsource sudah berasal dari BE.
- Ringkasan Project Finance masih membaca kontrak, invoice, pembayaran, biaya manual, dan extra charges dari `localStorage['emi.finance.v1']`. Karena itu, angkanya dapat berbeda dari Finance pada Event Detail.
- **Finance pada Event Detail sudah terintegrasi.** Endpoint baru harus mengagregasi data server yang sama, tanpa membuat sumber kontrak/invoice/pembayaran kedua.
- Referensi kontrak per event: [api-requirement-event-finance.md](api-requirement-event-finance.md) dan DTO aktual `src/interfaces/EventFinanceApi.ts`.

Scope permintaan ini adalah **GET overview dan export**. Aksi **Open** menuju Event Detail → Finance dan memakai CRUD existing. Tidak meminta CRUD finance baru, entitas client baru, reminder, atau PDF invoice pada tahap ini. Data browser lama tidak otomatis diimpor ke server.

## 2. Endpoint

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/v1/project-finance` | Ringkasan, jumlah setiap tab, dan daftar finance per event dengan pagination |
| GET | `/v1/project-finance/export` | CSV seluruh hasil filter, menggunakan perhitungan dan urutan yang sama dengan daftar |

Header mengikuti autentikasi existing, termasuk `User-Id`. BE menentukan tenant dan role dari sesi terautentikasi; tidak mempercayai tenant/role dari query atau body. Kedua endpoint hanya dapat diakses **ADMIN**, sesuai halaman sekarang; EMPLOYEE mendapat HTTP 403.

Semua nominal berupa JSON number dalam rupiah, tanpa `Rp`, titik ribuan, atau string terformat. Tanggal menggunakan `YYYY-MM-DD`; timestamp menyertakan offset. Perhitungan hari menggunakan **Asia/Jakarta**, bukan timezone browser.

## 3. GET daftar

```http
GET /v1/project-finance?page=1&limit=20&filter=ALL&sort_by=event_start&sort=DESC
```

| Query | Tipe | Default | Ketentuan |
| --- | --- | --- | --- |
| `page` | integer | `1` | Minimal 1 |
| `limit` | integer | `20` | 1–100 |
| `search` | string | kosong | Pencarian nama event, kode event, atau nama client; trim dan tidak membedakan huruf besar/kecil |
| `filter` | string | `ALL` | `ALL`, `TO_COLLECT`, `OVERDUE`, `NO_CONTRACT` |
| `sort_by` | string | `event_start` | `event_name`, `event_start`, `lifecycle_status`, `contract_value`, `total_cost`, `margin`, `invoiced_total`, `paid_total`, `outstanding_total`, `overdue_total` |
| `sort` | string | `DESC` | `ASC` atau `DESC` |

Daftar mencakup **semua event aktif secara data milik tenant**, termasuk event tanpa kontrak dan seluruh lifecycle. Event yang sudah dihapus dikecualikan. Jangan membatasi agregasi pada 100 event pertama atau pada daftar lifecycle yang ditulis tetap di FE. Satu event muncul satu kali.

Pengurutan diterapkan sebelum pagination; gunakan `event_id` sebagai pembanding kedua dengan arah yang sama agar hasil stabil. Tanggal atau margin `null` diletakkan terakhir pada kedua arah sort.

### Scope ringkasan dan tab

- **Dataset dasar:** seluruh event tenant yang cocok dengan `search`.
- `summary` dan `counts` dihitung dari dataset dasar, **sebelum** filter tab dan pagination. Mengganti tab tidak mengubah angka kartu atau jumlah tab lainnya.
- `filter` menentukan daftar `data` dan `total_records` saja. Search memengaruhi daftar, ringkasan, serta counts.
- `counts.all`: jumlah event dalam dataset dasar.
- `counts.to_collect`: jumlah event dengan `outstanding_total > 0`.
- `counts.overdue`: jumlah event dengan `overdue_total > 0`.
- `counts.no_contract`: jumlah event dengan nilai kontrak `null` atau `0`.
- Tab dapat beririsan: satu event bisa masuk To collect, Overdue, dan No contract sekaligus. Counts bukan jumlah invoice.

### Contoh response nyata

Contoh berikut dihitung pada **16 Desember 2026 WIB**. Event 33 memiliki satu invoice overdue Rp22.200, satu invoice lunas Rp13.320, dan satu invoice draft Rp1.110. Event 94 memiliki invoice Rp500.000, terbayar Rp200.000, jatuh tempo 20 Desember. Event 73 belum memiliki kontrak/invoice, tetapi memiliki biaya vendor Rp5.000.

```json
{
  "success": true,
  "message": "project finance",
  "data": {
    "page": 1,
    "total_pages": 1,
    "total_records": 3,
    "prev": null,
    "next": null,
    "record_per_page": 20,
    "meta": {
      "currency": "IDR",
      "timezone": "Asia/Jakarta",
      "today": "2026-12-16",
      "generated_at": "2026-12-16T10:00:00+07:00"
    },
    "summary": {
      "due_in_7_days": 300000,
      "overdue_total": 22200,
      "outstanding_total": 323310,
      "average_margin_percentage": 76,
      "margin_total": 966000,
      "margin_revenue_total": 1276000,
      "margin_event_count": 2
    },
    "counts": {
      "all": 3,
      "to_collect": 2,
      "overdue": 1,
      "no_contract": 1
    },
    "data": [
      {
        "event_id": 94,
        "event_name": "Grand Opening Kafe Kita",
        "event_code": "261201",
        "event_start": "2026-12-01",
        "event_end": "2026-12-02",
        "lifecycle_status": "on-going",
        "contract": { "client_name": "PT Kafe Kita", "value": 1000000, "is_set": true },
        "summary": {
          "revenue": 1000000,
          "extra_charges_total": 0,
          "rental_cost": 200000,
          "outsource_cost": 50000,
          "manual_cost": 50000,
          "total_cost": 300000,
          "margin": 700000,
          "margin_percentage": 70,
          "invoiced_total": 500000,
          "paid_total": 200000,
          "outstanding_total": 300000,
          "overpaid_total": 0,
          "overdue_total": 0,
          "due_in_7_days": 300000
        },
        "billing": {
          "invoice_count": 1,
          "status": "PARTIAL",
          "next_due_invoice": {
            "id": 201,
            "number": "INV-2612-004",
            "due_date": "2026-12-20",
            "status": "PARTIAL",
            "total": 500000,
            "paid_amount": 200000,
            "outstanding_amount": 300000
          }
        }
      },
      {
        "event_id": 33,
        "event_name": "Saropah Wedding",
        "event_code": "SW33",
        "event_start": "2026-10-24",
        "event_end": "2026-10-25",
        "lifecycle_status": "returned-completed",
        "contract": { "client_name": "Reza", "value": 123000, "is_set": true },
        "summary": {
          "revenue": 276000,
          "extra_charges_total": 153000,
          "rental_cost": 0,
          "outsource_cost": 0,
          "manual_cost": 10000,
          "total_cost": 10000,
          "margin": 266000,
          "margin_percentage": 96,
          "invoiced_total": 36630,
          "paid_total": 13320,
          "outstanding_total": 23310,
          "overpaid_total": 0,
          "overdue_total": 22200,
          "due_in_7_days": 0
        },
        "billing": {
          "invoice_count": 3,
          "status": "OVERDUE",
          "next_due_invoice": {
            "id": 101,
            "number": "INV-2612-001",
            "due_date": "2026-12-13",
            "status": "OVERDUE",
            "total": 22200,
            "paid_amount": 0,
            "outstanding_amount": 22200
          }
        }
      },
      {
        "event_id": 73,
        "event_name": "Bvlgari NYE 2026",
        "event_code": "BNYE26",
        "event_start": "2026-10-01",
        "event_end": "2026-10-02",
        "lifecycle_status": "upcoming",
        "contract": { "client_name": "", "value": 0, "is_set": false },
        "summary": {
          "revenue": 0,
          "extra_charges_total": 0,
          "rental_cost": 5000,
          "outsource_cost": 0,
          "manual_cost": 0,
          "total_cost": 5000,
          "margin": -5000,
          "margin_percentage": null,
          "invoiced_total": 0,
          "paid_total": 0,
          "outstanding_total": 0,
          "overpaid_total": 0,
          "overdue_total": 0,
          "due_in_7_days": 0
        },
        "billing": { "invoice_count": 0, "status": "NO_INVOICES", "next_due_invoice": null }
      }
    ]
  }
}
```

`prev`/`next` berisi nomor halaman atau `null` jika tidak tersedia. Jika kosong: `data: []`, `total_records: 0`, `total_pages: 0`, `page: 1`, `prev: null`, `next: null`; nominal dan counts menjadi 0, persentase margin menjadi `null`.

## 4. Sumber angka dan rumus

Gunakan layanan perhitungan yang sama dengan `GET /v1/events/{event_id}/finance`. Field ringkasan per event memakai nama existing, ditambah `overdue_total` dan `due_in_7_days`.

| Field | Aturan |
| --- | --- |
| `contract.value` | Nilai kontrak sebelum pajak dari Finance event; kosong dinormalisasi menjadi 0 |
| `contract.is_set` | `value > 0`; sesuai UI sekarang, nilai 0 berarti belum diset |
| `extra_charges_total` | Semua extra charges valid pada event, termasuk yang belum di-invoice |
| `revenue` | Kontrak + extra charges, sebelum pajak |
| `rental_cost` | Total biaya barang vendor rental yang dibuat untuk **event ini** |
| `outsource_cost` | Total biaya barang outsource yang dibuat untuk **event ini** |
| `manual_cost` | Total biaya manual valid pada Finance event |
| `total_cost` | Rental + outsource + manual; tidak menghitung ulang biaya otomatis sebagai manual |
| `margin` | Revenue − total cost; boleh negatif |
| `margin_percentage` | Pembulatan ke integer terdekat dari `margin / revenue × 100`; `null` jika revenue 0 |
| `invoiced_total` | Jumlah total invoice termasuk pajak, **termasuk draft**, mengikuti Finance existing |
| `paid_total` | Jumlah pembayaran valid, bukan nominal invoice yang hanya ditandai sent |
| `outstanding_total` | Jumlah `max(invoice.total − invoice.paid_amount, 0)` per invoice, termasuk draft |
| `overpaid_total` | Jumlah `max(invoice.paid_amount − invoice.total, 0)` per invoice; tidak menutup invoice lain otomatis |
| `overdue_total` | Sisa tagihan invoice non-draft dengan `due_date < today` |
| `due_in_7_days` | Sisa tagihan invoice non-draft dengan `today <= due_date <= today + 7 hari`, inklusif |

**Vendor rentals dan Outsource selalu memiliki field, walaupun nilainya 0.** Sumbernya record rental/outsource milik event tersebut, bukan semua transaksi vendor. Rental gudang tanpa event dan production RESTOCK tidak ikut. Perlakuan record cancelled/deleted mengikuti kebijakan BE Finance per event yang sama; jangan membuat kebijakan berbeda untuk overview. Jika kebijakan tersebut belum ditetapkan, BE perlu menyepakatinya sebelum acceptance.

Invoice yang dihapus atau dibatalkan, jika status itu didukung API existing, mengikuti aturan pengecualian Finance per event. Jangan memasukkan extra charges ke revenue dua kali ketika dibuatkan invoice; invoice adalah penagihan revenue tersebut. Pembayaran tidak menambah revenue atau mengurangi biaya.

### Empat kartu ringkasan

1. **Due in 7 days:** jumlah `due_in_7_days` seluruh event dataset dasar.
2. **Overdue:** jumlah `overdue_total` seluruh event dataset dasar.
3. **To collect (all):** jumlah `outstanding_total` seluruh event dataset dasar. Draft ikut nilai rencana tagihan ini, tetapi tidak ikut overdue atau due in 7 days.
4. **Average margin:** mempertahankan perilaku UI berupa **margin tertimbang**, bukan rata-rata persentase setiap event. Hanya event dengan `contract.is_set = true` masuk basis kartu ini. `margin_total` adalah jumlah margin kelompok tersebut; `margin_revenue_total` adalah jumlah revenue kelompok tersebut; persentase = pembulatan `margin_total / margin_revenue_total × 100`. Jika tidak ada basis revenue, kirim `null`. `margin_event_count` menyatakan jumlah event dalam kelompok ini.

Event tanpa kontrak tetap muncul di tabel beserta biayanya. UI dapat menampilkan `—` untuk margin event tanpa kontrak, walaupun nilai margin hitungan tetap dikirim untuk transparansi dan export. Contoh di atas: kartu margin `966000 / 1276000 = 76%`; biaya Rp5.000 pada event tanpa kontrak tidak masuk basis kartu margin.

### Billing per event

`billing.status` adalah status **agregat untuk UI**, bukan perubahan enum status invoice di database. Gunakan prioritas:

1. Tidak ada invoice → `NO_INVOICES`.
2. Ada overdue → `OVERDUE`.
3. Semua sisa tagihan 0 → `PAID`.
4. Semua invoice yang masih memiliki sisa merupakan draft → `DRAFT`.
5. Ada pembayaran pada invoice non-draft yang masih memiliki sisa → `PARTIAL`.
6. Selain itu → `SENT`.

`next_due_invoice` adalah invoice dengan sisa > 0 dan due date paling awal; termasuk draft seperti perilaku UI sekarang. Urutkan ID sebagai pembanding kedua. Status efektif invoice yang dikirim dapat berupa `DRAFT`, `SENT`, `PARTIAL`, `OVERDUE`, atau `PAID`. Prioritas efektifnya: lunas, draft, overdue, partial, sent. Jangan mewajibkan BE mengubah enum penyimpanan hanya untuk label efektif ini.

Jika tidak ada sisa tagihan, `next_due_invoice` adalah `null`. Invoice tanpa tanggal valid tidak boleh diklasifikasikan overdue; kirim `due_date: null` bila data legacy kosong dan letakkan setelah invoice dengan tanggal valid.

## 5. Export CSV

```http
GET /v1/project-finance/export?filter=OVERDUE&sort_by=overdue_total&sort=DESC
```

- Query `search`, `filter`, `sort_by`, dan `sort` sama dengan daftar; `page`/`limit` tidak digunakan.
- Export **semua hasil filter**, bukan hanya halaman yang sedang terlihat. Terapkan otorisasi dan scope tenant yang sama.
- Response `Content-Type: text/csv; charset=utf-8` dan `Content-Disposition: attachment; filename="project-finance-2026-12-16.csv"`. Expose `Content-Disposition` melalui CORS agar FE dapat membaca nama file.
- Kolom: `event_id`, `event_name`, `event_code`, `event_start`, `event_end`, `lifecycle_status`, `client_name`, `contract_value`, `revenue`, `extra_charges_total`, `rental_cost`, `outsource_cost`, `manual_cost`, `total_cost`, `margin`, `margin_percentage`, `invoiced_total`, `paid_total`, `outstanding_total`, `overpaid_total`, `overdue_total`, `due_in_7_days`, `invoice_count`, `billing_status`.
- Nominal memakai angka mentah, tanggal ISO, nilai `null` berupa sel kosong. Escape koma, kutip, dan baris baru secara benar; teks pengguna tidak dieksekusi sebagai formula spreadsheet.

## 6. Konsistensi, error, dan kebutuhan FE

- Ringkasan, counts, dan daftar dalam satu response memakai waktu/perhitungan yang konsisten. Agregasi dilakukan BE sebelum pagination. Hindari duplikasi biaya akibat join invoice × payment × rental.
- Perubahan kontrak, invoice, pembayaran, extra charges, biaya manual, atau rental/outsource harus tercermin pada GET berikutnya. Setelah mutasi existing sukses, FE akan menginvalidasi query Project Finance dan Finance event terkait.
- Jangan mengganti kegagalan membaca sumber biaya/invoice menjadi angka 0 yang terlihat sukses. Gunakan error response existing dengan `success: false`.
- HTTP 400 untuk query tidak valid; 401 untuk sesi tidak valid; 403 untuk akses selain ADMIN; 5xx untuk kegagalan server. Bukan `success: true` dengan daftar kosong untuk kasus gagal.
- Saat integrasi FE nanti, gunakan hook GET terpisah mengikuti pola repo. Hapus ketergantungan overview pada `useFinance`, rangkaian fetch semua lifecycle, dan pengambilan seluruh loan/outsource di browser. Badge preview baru dilepas setelah overview membaca server.
- Tidak ada perubahan runtime pada pembuatan dokumen ini. Nama endpoint dan field di atas merupakan kontrak yang diajukan, bukan klaim endpoint sudah tersedia.

## 7. Acceptance criteria

- [ ] ADMIN mendapat data tenant sendiri; EMPLOYEE ditolak server, termasuk pada export.
- [ ] Semua lifecycle terhitung; dataset lebih dari 100 event tetap lengkap dan terpaginasikan.
- [ ] Angka per event sama dengan GET Finance event untuk kontrak, extras, biaya, invoice, dan pembayaran yang sama.
- [ ] Event tanpa kontrak/invoice tetap muncul; biaya rental/outsource ditampilkan dan field otomatis tetap ada saat 0.
- [ ] Filter All/To collect/Overdue/No contract serta search bekerja sebelum pagination; counts dan kartu tidak berubah hanya karena pindah halaman/tab.
- [ ] Boundary jatuh tempo diuji: kemarin overdue, hari ini dan hari ke-7 due soon, hari ke-8 tidak; draft tidak overdue/due soon.
- [ ] Invoice lunas, pembayaran sebagian, kelebihan bayar, dan margin negatif dihitung benar. Overpayment satu invoice tidak mengurangi sisa invoice lain.
- [ ] Average margin memakai basis event dengan kontrak, tertimbang revenue, dan `null` saat tidak ada basis; bukan rata-rata persentase baris.
- [ ] Rental/outsource cancelled/deleted konsisten dengan Finance event; transaksi tanpa event dan tenant lain tidak ikut.
- [ ] Pengurutan stabil, data kosong valid, error sumber data tidak disamarkan menjadi 0, dan export memuat seluruh hasil filter.
- [ ] Setelah CRUD Finance event atau rental/outsource, GET overview berikutnya menampilkan angka terbaru tanpa bergantung pada localStorage.

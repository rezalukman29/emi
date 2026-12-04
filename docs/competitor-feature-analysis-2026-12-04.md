# Analisa Fitur EMI vs Kompetitor (riset 4 Des 2026)

Tujuan: membandingkan fitur EMI, satu per satu, dengan software rental event global dan lokal, lalu menentukan apa yang harus dikejar, apa yang menjadi keunggulan, dan apa yang tidak perlu ditiru.

**Kompetitor yang dicek**
- **Global, rental event:**
  - Goodshuffle Pro (party & event rental)
  - Booqable (rental kecil dengan toko online)
  - Rentman (AV & produksi event)
  - Current RMS (AV/lighting, sekarang juga disebut "OnRent Events")
  - TapGoods (party rental)
- **Khusus denah:** Cvent Event Diagramming (dulu Social Tables) dan AllSeated.
- **Lokal Indonesia:** MyRental, INVLY.ID, Sewara, dan Mitra Inventory.

**Catatan sumber.** Sebagian besar data berasal dari halaman vendor dan situs ulasan (Capterra, Software Advice, GetApp). Tanda **?** berarti tidak ditemukan bukti, bukan berarti fiturnya pasti tidak ada.

**Legenda:**
- ✅ ada
- ◐ ada sebagian, atau baru pratinjau di browser
- ❌ belum ada
- ? tidak terverifikasi

---

## 1. Matriks fitur

### A. Inventaris & ketersediaan
| Fitur | EMI | Goodshuffle | Booqable | Rentman | Current RMS | TapGoods | Lokal (MyRental dkk.) |
|---|---|---|---|---|---|---|---|
| Stok per gudang / multi-lokasi | ✅ | ? | ✅ | ✅ | ✅ | ? | ◐ (INVLY multi-cabang) |
| **Ketersediaan per tanggal** (cegah double booking) | ❌ (masih memakai stok rak hari ini, F-11) | ✅ conflict detection | ✅ real-time | ✅ | ✅ shortage, opsi wajib ada stok | ✅ | ✅ (MyRental: cegah double booking) |
| Barang bernomor seri / aset | ❌ | ? | ◐ | ✅ | ✅ aset & barcode | ? | ❌ |
| **Paket / kit** sebagai satu barang | ◐ (group item per event) | ? | ✅ bundle | ✅ | ✅ kit + container | ? | ◐ |
| Karantina rusak/hilang + perbaikan | ❌ (E-2: unit hilang ikut terhitung kembali) | ◐ (biaya kerusakan) | ? | ✅ | ✅ (karantina, jadwal inspeksi) | ✅ (maintenance) | ❌ |
| Stock opname | ✅ (dengan approval) | ? | ? | ✅ | ✅ | ? | ◐ |
| Riwayat per barang | ✅ | ? | ? | ✅ | ✅ | ✅ usage | ❌ |

### B. Event, operasional & gudang
| Fitur | EMI | Goodshuffle | Booqable | Rentman | Current RMS | TapGoods | Lokal |
|---|---|---|---|---|---|---|---|
| Tahap event yang bisa diatur + aturan scan | ✅ | ◐ | ◐ (status order) | ✅ | ✅ | ◐ | ❌ |
| Scan QR / barcode keluar & masuk | ✅ (QR, GROUP/INDIVIDUAL) | ? | ✅ (add-on $9/user) | ✅ | ✅ | ? | ◐ |
| **RFID** | ◐ (halaman admin pratinjau) | ❌? | ❌? | ✅ bawaan | ❌ (menurut Rentman) | ? | ❌ |
| Pick list / pull sheet | ◐ (Warehouse Hub + rute) | ? | ✅ fulfilment | ✅ | ✅ | ✅ picklist | ❌ |
| **Peta gudang + rute ambil barang** | ✅ (**unik**) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Pengiriman & rute truk | ❌ | ✅ dispatch | ◐ | ✅ transport | ✅ kendaraan | ✅ routing | ❌ |
| **Jadwal kru** | ◐ (tab Parties: kontak saja) | ❌ | ❌ | ✅ (planner, skill, jam kerja) | ✅ (resource planner) | ❌ | ❌ |
| Checklist event + bukti foto | ✅ (**jarang ada**) | ? | ❌ | ◐ | ◐ | ? | ❌ |
| Agenda / timeline event | ✅ | ? | ◐ | ✅ | ◐ | ? | ◐ (Sewara: kalender) |
| Sub-rental (pinjam dari vendor lain) | ✅ (Rent / Outsource) | ✅ (paket Standard) | ? | ✅ | ✅ | ? | ❌ |

### C. Jualan & keuangan
| Fitur | EMI | Goodshuffle | Booqable | Rentman | Current RMS | TapGoods | Lokal |
|---|---|---|---|---|---|---|---|
| **Quote / proposal ke klien** | ❌ | ✅ | ✅ | ✅ | ✅ (link persetujuan online) | ✅ | ◐ (Mitra: penawaran) |
| **Kontrak + e-signature** | ❌ | ✅ | ✅ | ✅ | ✅ (terima/tolak online) | ? | ❌ |
| **Pembayaran online / DP** | ❌ | ✅ (Stripe, auto-pay) | ✅ | ◐ | ◐ | ✅ | ◐ |
| **Portal klien** | ❌ | ✅ | ✅ (toko online) | ◐ | ✅ (link quote) | ? | ❌ |
| Invoice & pembayaran | ◐ (pratinjau di browser) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ (MyRental, Sewara PDF) |
| Margin & biaya per event | ◐ (biaya vendor diambil dari data asli) | ? | ◐ | ✅ | ✅ | ✅ profitability | ❌ |
| Integrasi akuntansi | ❌ | ✅ QuickBooks | ✅ | ✅ | ✅ | ? | ❌ |
| **Notifikasi WhatsApp** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (MyRental) |

### D. Denah / layout
| Fitur | EMI | Cvent Diagramming | AllSeated | Rental software lain |
|---|---|---|---|---|
| Denah venue skala nyata + template | ✅ | ✅ | ✅ | ❌ |
| Cek jarak meja, kapasitas, pintu keluar | ✅ | ◐ | ? | ❌ |
| Barang yang dibooking tampil di denah | ✅ (**unik**) | ❌ | ❌ | ❌ |
| Riwayat dan kembali ke versi lama | ✅ (riwayat + "kembali ke sini") | ✅ (version restore) | ? | ❌ |
| Bagikan ke klien (lihat / komentar) | ❌ | ✅ (dengan hak akses) | ✅ | ❌ |
| Kursi sesuai daftar tamu | ❌ | ✅ | ✅ (+ check-in) | ❌ |
| Tampilan 3D | ❌ | ✅ | ✅ | ❌ |

### E. Platform
| Fitur | EMI | Global (umumnya) | Lokal |
|---|---|---|---|
| Bahasa Indonesia, Rupiah, PPN 11% | ✅ | ❌ | ✅ |
| Aplikasi HP untuk kru | ✅ (scan) | ✅ | ◐ |
| Hak akses per role | ◐ | ✅ | ◐ |
| Pengecekan AI (3 Star) | ◐ (pratinjau) | ❌ | ❌ |
| Import/export data massal | ✅ (CSV/Excel) | ✅ | ◐ |

---

## 2. Kesimpulan

**Posisi EMI.** EMI adalah satu-satunya produk dalam riset ini yang menyatukan **gudang (peta + rute), event (tahap, checklist, agenda, layout), dan inventaris sewa** untuk dekorasi event, dalam bahasa Indonesia. Kompetitor global kuat di **jualan** (quote, e-sign, pembayaran). Kompetitor lokal kuat di **kesederhanaan dan WhatsApp**, tapi lemah di operasional.

**Keunggulan yang perlu dijaga dan dipasarkan:**
1. Peta gudang beserta rute ambil barang. Tidak ada kompetitor yang punya.
2. Layout event yang terhubung ke barang yang dibooking, plus cek jarak meja, kapasitas, dan pintu keluar.
3. Checklist dengan bukti foto, tanda tangan, dan riwayat.
4. Aturan tahap event: potong stok, wajib scan, dan QR GROUP/INDIVIDUAL.
5. Pengecekan AI 3 Star.

**Ketinggalan paling besar** (berpengaruh ke penjualan EMI):
1. **Ketersediaan per tanggal.** Semua kompetitor punya. Ini syarat dasar model sewa.
2. **Quote → kontrak/e-sign → DP online → portal klien.** Standar di Goodshuffle, Booqable, dan Current RMS.
3. **Karantina rusak/hilang dan perbaikan.** Current RMS dan Rentman matang di sini. Di EMI, unit yang hilang malah ikut dihitung kembali (bug E-2).
4. **Kit/paket dan barang bernomor seri**, untuk barang bernilai tinggi.
5. **Jadwal kru dan truk.** Senjata utama Rentman dan Current RMS.
6. **Notifikasi WhatsApp.** Kebiasaan pasar Indonesia, dan kompetitor lokal sudah menjualnya.

**Yang tidak perlu ditiru dulu:**
- Toko online seperti Booqable, karena B2C sewa satuan bukan pasar EMI.
- Denah 3D. Biayanya besar, dan nilainya kecil dibanding fitur berbagi denah ke klien.

---

## 3. Rekomendasi & prioritas

| Prioritas | Fitur | Alasan (kompetitor) | Usaha | Butuh backend |
|---|---|---|---|---|
| P0 | Perbaikan stok (E-1…E-7, R-1…R-3) | Tanpa angka yang benar, fitur lain tidak dipercaya | M | Ya |
| P0 | **Ketersediaan per tanggal** + peringatan bentrok saat booking | Semua kompetitor | M | Ya (F-11) |
| P1 | **Quote dari barang yang dibooking** (foto, harga, PDF) → link persetujuan klien | Goodshuffle, Current RMS, Booqable | M | Ya |
| P1 | **E-sign + DP online** (Midtrans / Xendit, VA, QRIS) | Goodshuffle (Stripe), Booqable | M | Ya |
| P1 | **WhatsApp**: kirim quote/invoice, pengingat jatuh tempo, pengingat barang kembali | MyRental (lokal) | S–M | Ya (WA Business API) |
| P1 | **Karantina rusak/hilang** saat pengembalian + biaya kerusakan ke invoice | Current RMS, TapGoods | M | Ya (lanjutan dari E-2) |
| P2 | Kit / paket di katalog + barang bernomor seri (opsional per barang) | Current RMS, Rentman | M–L | Ya |
| P2 | Jadwal kru dan truk di timeline event (dari tab Parties) | Rentman, Current RMS | L | Ya |
| P2 | Bagikan denah ke klien (link baca dan komentar) + PDF dengan legenda | Cvent, AllSeated | S–M | Ya (link publik) |
| P3 | RFID sungguhan (gate + reader genggam) | Rentman | L | Ya (F-22) |
| P3 | Integrasi akuntansi (Jurnal.id / Accurate) | Semua global (QuickBooks) | M | Ya |
| P3 | Kursi berdasarkan daftar tamu + check-in | AllSeated | L | Ya |

**Usaha:** S = ±1 minggu, M = 2–4 minggu, L = lebih dari 1 bulan (perkiraan kasar, untuk 1 developer).

**Usulan urutan rilis:**
1. **Trust**: P0.
2. **Sell**: quote, e-sign, DP online, WhatsApp.
3. **Care**: karantina rusak/hilang dan kit.
4. **Team**: kru, truk, berbagi denah, RFID.

---

## Sumber
- [Current RMS — Inventory Management](https://www.current-rms.com/features/inventory-management)
- [Current RMS — Testing and Maintenance](https://www.current-rms.com/features/testing-and-maintenance)
- [Current RMS — What's New](https://www.current-rms.com/latest-features)
- [Current RMS — Shortages](https://help.current-rms.com/en/articles/660532-view-and-deal-with-shortages)
- [Booqable — Pricing](https://cdn1.booqable.com/pricing/)
- [Booqable — Capterra](https://www.capterra.com/p/138689/Booqable/)
- [Booqable — harga 2026 (pricingsaas)](https://pricingsaas.com/companies/booqable)
- [Goodshuffle Pro — Pricing](https://pro.goodshuffle.com/pricing)
- [Goodshuffle Pro vs Point of Rental](https://pro.goodshuffle.com/blog/goodshuffle-pro-vs-point-of-rental/)
- [Goodshuffle Pro — Capterra](https://www.capterra.com/p/167364/Goodshuffle-Pro/)
- [Goodshuffle Pro — Product Hunt](https://www.producthunt.com/products/goodshuffle-pro)
- [Rentman — Inventory](https://rentman.io/products/inventory-management-software)
- [Rentman vs Current RMS](https://rentman.io/rentman-vs-current-rms)
- [Rentman — Software Advice](https://www.softwareadvice.com/retail/rentman-profile/)
- [TapGoods — Party Rental](https://www.tapgoods.com/pro/event-rental-software/)
- [TapGoods — Order Management](https://www.tapgoods.com/pro/event-rental-software/order-management/)
- [TapGoods — review (getrentalwise)](https://getrentalwise.com/platforms/tapgoods-party-event)
- [Social Tables — Event layout](https://socialtables.com/event-layout-software)
- [AllSeated vs Social Tables](https://perfectvenue.com/post/allseated-vs-social-tables)
- [Cvent Event Diagramming — Capterra](https://www.capterra.com/p/10021770/Cvent-Event-Diagramming)
- [MyRental — Rental dekorasi](https://myrental.id/industries/rental-dekorasi)
- [INVLY.ID](https://www.invly.id/)
- [Sewara](https://www.sewara.my.id/)
- [Rentra — Software sewa alat pesta](https://rentra.id/blog/software-sewa-alat-pesta-untuk-eo-dan-wedding)
- [Mitra Inventory — Google Play](https://play.google.com/store/apps/details?id=com.mitrainfinite.erp)
- [AirPinpoint — Event rental software 2026](https://airpinpoint.com/equipment-tracking/event-rental-software)

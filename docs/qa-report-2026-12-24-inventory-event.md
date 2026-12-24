# Laporan QA: inventory + event (24 Des 2026)

Kode yang diuji: `staging` 5b5af03 yang digabung ke `daniel-staging-web`.

**Cara uji:** (1) tes aturan langsung di kode, (2) aplikasi asli di browser dengan backend tiruan yang menyimpan stok, booking dan scan.
**Belum diuji:** server staging yang sebenarnya (tidak ada login QA), HP sungguhan, dan finalisasi Return/Transfer.

## Ditemukan dan diperbaiki

| # | Tingkat | Skenario | Sebelum | Sesudah |
|---|---|---|---|---|
| Q-1 | Kritis | Stock Opname: pilih gudang, "Start Counting" | Halaman crash | Terbuka |
| Q-2 | Kritis | Event selesai 5 hari lalu, 3 dikirim, 1 kembali | Hub: 0 telat | 1 telat, 2 pcs belum kembali (juga di Event Summary, riwayat, Timeline) |
| Q-3 | Tinggi | Opname gudang berisi 123 barang | Hanya halaman pertama dari server (86-100) | 123 barang |
| Q-4 | Tinggi | Opname: kolom stok aktual dikosongkan | Terkirim sebagai 0 | Ditahan, diminta isi |
| Q-5 | Tinggi | Stok 10, barang sama di 2 area, ubah jadi 10 + 4 | Tersimpan 14, stok -4 | Dibatasi 6 + 4 |
| Q-6 | Tinggi | Scan box, 1 barang sudah selesai | Tercatat 4 scan untuk qty 1 | 1 dari 1 |
| Q-7 | Tinggi | Scan box, 1 baris gagal, diulang | Baris yang berhasil terhitung 2x | Hanya yang gagal diulang |
| Q-8 | Tinggi | 3 pcs sudah di-scan, qty diubah jadi 1 | Tersimpan | Ditolak |
| Q-9 | Sedang | Checkout: baris kedua gagal | Stok di layar tetap 10 (asli 4) | Stok diperbarui, pesan jelas, sisa tetap di keranjang |
| Q-10 | Sedang | Stok dan stok minimum diisi -5 | Terkirim | Ditolak |
| Q-11 | Sedang | Pindah gudang 2,5 pcs | Terkirim 2,5 | Dibulatkan jadi 2 |
| Q-12 | Sedang | Tanggal event 5 bulan setelah tanggal selesai | Tersimpan | Ditolak |
| Q-13 | Sedang | Data jadwal/riwayat gagal dimuat | Tampil "0 telat" / "belum ada riwayat" | Pesan gagal + coba lagi |
| Q-14 | Rendah | Peringatan bentrok, peringatan "belum kembali" GROUP, tanggal pinjam | Load-in dan bulan tengah terlewat; alarm palsu; tanggal bisa basi | Diperbaiki (dari pembacaan kode; bulan dan arah scan punya tes otomatis) |

## Sudah benar

Klik ganda checkout tidak menggandakan booking; penambahan di atas stok dibatasi; tahap scan terkunci sampai semua unit di-scan; hapus event yang masih punya booking ditolak; siklus INDIVIDUAL penuh (booking, scan masuk, scan keluar, tahap "returned"); semua tab Event Detail terbuka.

## Tetap butuh backend

E-1 (ubah qty tidak cek stok), E-2 (Return mengembalikan qty booking, bukan yang kembali), E-5 (scan melebihi qty), R-1 (potong stok di tahap cutting stock), R-2 (QR Type), R-3 (hapus event yang masih punya booking), B-20 (paging stok kehilangan 28 baris). Web hanya mencegah dari layar; API-nya masih menerima.

## Batasan yang diketahui

- Hub hanya menampilkan barang telat sampai 60 hari ke belakang.
- Event GROUP di daftar Event Summary memakai total scan dari server (1 per baris) sampai R-2 selesai, jadi jumlah pcs-nya bisa lebih kecil dari sebenarnya.
- Barang bisa di-scan ulang ("Re-scan") di event GROUP; server menambah hitungannya.

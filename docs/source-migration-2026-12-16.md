# Migrasi empat commit 15 Desember 2026 ke staging

Tanggal migrasi: 16 Desember 2026. Sumber: branch `daniel-staging-web` di repo `emi-final`; tujuan: `staging`. HEAD awal tujuan: `e97796d`. Tidak ada push atau perubahan backend pada pekerjaan ini.

## Commit yang dipindahkan

| Commit sumber | Commit staging | Perubahan |
|---|---|---|
| `1d7732b` | `c333fe9` | Picker Warehouse Hub dapat dicari berdasarkan nama, kota, dan ID; jumlah jenis barang ditampilkan; nama gudang duplikat dibedakan dengan ID; label virtual dilipat. |
| `5414b26` | `452799c` | Panel detail barang terpadu pada Inventory, Warehouse Inventory, dan Event Inventory: angka utama, scan progress untuk baris event, detail manusiawi, aktivitas terbaru, tab History, dan ID teknis yang dapat dibuka. Perbaikan container scroll agar panel sticky bekerja. |
| `5af9dfa` | `47f7f56` | Add Items menggunakan versi B saja; Event Summary memakai KPI, pencarian, sort, filter lifecycle, indikator perlu perhatian, kartu progress scan dan ekspor CSV; kartu clash kalender dirapikan. |
| `249cd37` | `830f22f` | Lima alternatif layout Inventory Detail lewat `?v=1` sampai `?v=5`; koreksi pembacaan stok gudang pada panel master agar menerima `stok`. |

## Lokasi untuk mengecek UI

- **Warehouse Hub:** buka pemilih gudang di halaman Warehouse Hub.
- **Panel barang:** klik baris Inventory, Warehouse Inventory, atau Event Inventory. Tombol History pada Warehouse Inventory langsung membuka tab History di panel yang sama.
- **Add Items:** Event Detail → Add Item. Selector A/B untuk Add Items dihapus; A/B Event Detail tetap tersedia.
- **Event Summary:** `/event-report`; buka satu kartu untuk laporan event terkait.
- **Calendar:** Event Calendar → item clashes.
- **Alternatif Inventory Detail:** buka barang di `/inventory-detail?id=<id-barang>`, lalu pilih Preview 1–5; atau tambahkan `&v=1` hingga `&v=5`. Tombol current mengembalikan halaman existing.

## Status data: BE, preview, dan dummy

| Bagian | Status |
|---|---|
| Warehouse picker | **Data BE**, memakai daftar gudang existing; pilihan gudang tetap memakai mekanisme penyimpanan browser existing. |
| Panel barang terpadu | **Data BE**, memetakan response existing tanpa membuat record contoh atau mengubah stok. |
| History barang | **Data BE yang diagregasi FE**, menggunakan GET event, barang event, opname, dan histori stok existing. Bukan dummy, tetapi pengambilan pertama dapat lambat karena harus membaca beberapa halaman/event. Belum ada endpoint history terpadu khusus barang. |
| Add Items B, Event Summary, clash kalender | **Data BE**, endpoint dan aksi existing dipertahankan. KPI, filter, dan indikator perhatian Event Summary dihitung FE dari seluruh halaman event yang dimuat. |
| Lima layout Inventory Detail | **PREVIEW UI**, berlabel Preview dan belum dipilih sebagai desain final. Data berasal dari GET `/v1/barang/{id}` dan histori existing, bukan fixture dummy. Status rendah/tersedia pada proposal merupakan turunan FE; beberapa angka memakai fallback bila field tidak tersedia, bukan status inventori baru dari BE. |

Empat commit ini tidak menambahkan seed barang/event dummy dan tidak mengganti response BE dengan localStorage. Fitur preview lama yang tidak termasuk integrasi ini tetap belum terintegrasi: tugas/template/sign-off Event Checklist dan notifikasi dari tugas, 3 Star, Warehouse Layout, RFID, serta Event History yang memang berlabel dummy. **Checklist Settings, Event Finance, Event Layout, Event Timeline, dan Event Parties tetap menggunakan integrasi BE staging.**

## Perlindungan integrasi staging

- Tidak ada perubahan pada `src/hooks/api`, `src/interfaces`, `src/service`, atau adapter API hasil integrasi staging.
- Integrasi Finance, Layout termasuk foto/assignment barang event, Timeline, Parties, dan Checklist Settings dari commit staging sebelumnya tidak diganti dengan implementasi preview dari branch sumber.
- Konflik cherry-pick hanya pada tiga dokumen log. Kedua riwayat dipertahankan, termasuk catatan integrasi staging; file kode berhasil digabung tanpa konflik.
- Catatan preview lama dari sumber tidak menjadi acuan status integrasi terbaru: gunakan tabel di atas dan entri integrasi Desember pada log.
- Requirement BE baru belum dibuat, sesuai arahan untuk dikerjakan pada tahap berikutnya. Kebutuhan endpoint history khusus sudah dicatat dalam log sumber; endpoint tersebut belum diimplementasikan dalam migrasi ini.

## Verifikasi pada staging hasil migrasi

- `npm run build`: lulus; peringatan bundle >500 kB masih ada.
- `tsc --noEmit`: lulus.
- `node --test tests/*.test.cjs`: **100/100 lulus**.
- `npm run lint`: baseline **12 error dan 1 warning**, seluruhnya pada `PrintPlanModal.jsx`, `AreaDetailPage.jsx`, dan `AreaPage.jsx` yang tidak berubah pada migrasi ini. Konfigurasi lint existing tidak memeriksa TypeScript.
- Pemeriksaan diff dan conflict marker dilakukan sebelum penyerahan.
- Belum menjalankan uji browser visual atau request tenant terautentikasi pada migrasi ini. Klaim browser/89 tes pada entri 15 Desember adalah catatan validasi penulis commit sumber, bukan hasil pengujian ulang migrasi.

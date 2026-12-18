# Panduan Panel Admin & Autentikasi

Portal Wisuda IAIN Bone dilengkapi sistem Panel Admin terintegrasi di rute `/admin` dengan autentikasi berbasis **NextAuth.js (Google Provider)** yang aman dan praktis.

---

## 1. Arsitektur Autentikasi Admin

```
[Browser Admin] → Klik "Lanjutkan dengan Google" di /admin/login
       ↓
[Google OAuth] → Validasi identitas akun Gmail
       ↓
[NextAuth signIn] → Cek apakah email terdaftar di tabel `admin_users`
       ↓
   Jika Terdaftar → Terbitkan JWT Session (berisi ID, Role, Unit Kerja)
       ↓
[Next.js Middleware] → Validasi JWT via `getToken()`
       ↓
   Valid & Sesuai Role → /admin (dashboard)   |   Invalid → Redirect ke /admin/login dengan error

> **Jalur Alternatif (Admin Absensi):** Panitia lapangan dapat login tanpa Google menggunakan **Token Presensi** (menciptakan *cookie* `absensi_token`). Jalur ini khusus memberikan akses minimalis ke `/admin/kehadiran` dan `/admin/tamu` (mode scan).

> **Jalur Alternatif (Admin Toga):** Panitia Toga dapat login tanpa Google menggunakan **Token Scan Toga** (menciptakan *cookie* `toga_scan_token`). Jalur ini khusus memberikan akses mode Scan-Only ke `/admin/toga?tab=scan` tanpa bisa melihat halaman Rekapitulasi Data.
```

| Aspek | Lama ❌ | Baru ✅ |
|---|---|---|
| Autentikasi | Supabase Auth (Email + Password Manual) | NextAuth.js (Google Login SSO) |
| Session | Supabase Cookie | NextAuth JWT Cookie (httpOnly) |
| Registrasi Admin | Input email & password manual | Input email Gmail saja (tanpa password) |
| Manajemen admin | UI di `/admin/manajemen-admin` | UI di `/admin/manajemen-admin` (Tanpa Password, List otomatis diurutkan sesuai hak akses) |

---

## 2. Akses Panel Admin

1. Buka `/admin/login` dan tekan tombol **"Lanjutkan dengan Google"**.
2. Pilih akun Google (Gmail) Anda.
3. Sistem memverifikasi kredensial ke Google, lalu mengecek tabel `admin_users` untuk memastikan email tersebut memiliki akses admin.
4. Setelah berhasil, diarahkan ke Dashboard Admin (`/admin`). Jika email tidak terdaftar, Anda akan dikembalikan dengan pesan error.

---

## 3. Kamus Role Admin (Tingkat Akses)

| ID Role | Nama Tampilan | Deskripsi | Rute yang Diizinkan |
|---|---|---|---|
| `superadmin` | 👑 Superadmin | Akses penuh ke seluruh sistem. | `/*` |
| `admin_institut` | 🏛️ Admin Institut | Mengelola data wisudawan, toga & pengaturan tingkat institusi. | `/admin`, `/admin/wisudawan`, `/admin/toga`, `/admin/pengaturan`, `/admin/prestasi`, `/admin/perbaikan`, `/admin/informasi` |
| `admin_unit` | 🏫 Admin Unit | **Read-only** — melihat data wisudawan & toga terbatas unit kerja/fakultas masing-masing. Tidak bisa Generate/Print/Override di Prestasi. Tersembunyi: menu Tamu. | `/admin`, `/admin/wisudawan`, `/admin/toga`, `/admin/prestasi`, `/admin/perbaikan`, `/admin/informasi` |
| `admin_absensi` | ✅ Admin Absensi | Khusus pencatatan kehadiran wisudawan dan Tamu VIP pada hari H. | `/admin`, `/admin/kehadiran`, `/admin/tamu` |

> ✅ **Middleware Protection:** Jika admin mengakses rute di luar hak aksesnya, Next.js Middleware otomatis menolak dan mengembalikan ke dashboard.

---

## 4. Fitur Dashboard Admin

### Dashboard Statistik Utama (`/admin`)
Halaman utama yang pertama kali dilihat oleh Admin, menyediakan ringkasan analitik berbasis *Interactive Drill-down* (3 Layer: Universitas → Fakultas → Prodi). **Header halaman admin** dilengkapi tombol **Keluar** (merah) yang muncul di sebelah kiri ikon profil untuk akses logout instan tanpa membuka dropdown.
- **Summary Cards**: Menampilkan Total Wisudawan, Jumlah Terdaftar, Calon Wisudawan, dan Persentase Pendaftaran.
- **10 Metrik Visual**:
  - Tren Pendaftaran Harian (Grafik Garis)
  - Distribusi Jenis Kelamin
  - Sebaran Predikat Kelulusan
  - Partisipasi Organisasi Mahasiswa
  - Status Pengisian Toga
  - Status Kehadiran
  - Sebaran IPK (Cum Laude [≥3.50], Sangat Memuaskan, Memuaskan, Baik)
  - Keterisian Sesi Wisuda
  - Status Prestasi (Akademik & Organisasi)
  - Kepatuhan Pengisian Survei
- **Filter Periode**: Mendukung melihat analitik untuk Semua Periode sekaligus atau filter berdasarkan periode spesifik.
- **Export XLSX**: Tombol khusus yang akan meng-export seluruh metrik ke dalam **12 buah Sheet Excel** (mencakup tingkat Fakultas dan rincian per Prodi).
- **Berdasarkan Terdaftar**: Seluruh metrik (kecuali total pendaftar awal) dihitung eksklusif hanya untuk wisudawan dengan status "Terdaftar".

### Pengaturan Periode (`/admin/periode`)
Halaman manajemen daftar semua periode wisuda. Setiap periode ditampilkan dalam tabel dengan kolom Periode, Tahun, Kuota, Total, Terdaftar, Status, dan Aksi.

- **Status Periode**: `Sedang Dibuka` | `Akan Datang` | `Ditutup` | `Selesai`
- **Kolom Total & Terdaftar**: Untuk periode berstatus `Sedang Dibuka` / `Ditutup`, angka dihitung langsung dari Supabase. Untuk periode berstatus **`Selesai`** yang datanya sudah dibersihkan dari Supabase, angka dibaca secara otomatis dari baris **`Total Wisudawan Aktif`** di tab **`Statistik`** Google Sheets (via action `read_statistik_all` GAS).
- **Tombol Aksi per Baris**:
  - ✏️ **Edit** (hijau) — ubah pengaturan periode.
  - 📦 **Arsip** (kuning, *hanya saat Selesai*) — ekspor data ke Google Sheets. Saat dijalankan, juga menyimpan angka Total & Terdaftar snapshot ke sheet `Ringkasan Periode` untuk backup.
  - 👤 **Bersihkan Wisudawan** (oranye, ikon `UserX`, *hanya saat Selesai*) — menghapus **seluruh baris data wisudawan** di tabel `wisudawan` yang kolom `periode`-nya cocok dengan periode ini dari Supabase. Dialog konfirmasi modal tampil rata-tengah sebelum dieksekusi. Tombol ini dibedakan secara visual (oranye) dari tombol Hapus Periode (merah) untuk mencegah human error.
  - 🗑️ **Hapus** (merah) — hapus seluruh data periode beserta metadatanya.
- **Mengklik nama periode berstatus Selesai** akan mengarahkan ke halaman Arsip periode tersebut (`/admin/arsip/[periodeId]`).

#### Proses Menyelesaikan Periode
Ketika status periode diubah menjadi **Selesai** (via form Edit Periode), sistem secara otomatis:
1. Menyimpan perubahan status periode ke database.
2. Menjalankan `arsipakanPeriode()` yang:
   a. Menghitung Total dan Terdaftar wisudawan pada saat itu, lalu menyimpannya ke sheet **`Ringkasan Periode`** di Google Sheets (action `save_ringkasan_periode`) sebagai cadangan historis.
   b. Mengubah kolom `status_periode` seluruh wisudawan di periode tersebut menjadi **`'Selesai'`** (status asli seperti `'Terdaftar'` tetap tidak berubah).
   c. Mencatat entri log baru `{ status: 'Periode Selesai' }` ke `log_status` masing-masing wisudawan.
   d. Menginvalidasi cache Redis massal untuk NIM-NIM yang terpengaruh.

### Halaman Arsip Periode (`/admin/arsip/[periodeId]`)
Halaman *read-only* untuk meninjau data historis periode yang telah selesai. Hanya dapat diakses oleh `superadmin` dan `admin_institut`. Berisi 4 sub-halaman:

| Sub-halaman | Rute | Keterangan |
|---|---|---|
| Data Wisudawan | `/wisudawan` | Tabel lengkap 36 kolom dengan filter Fakultas, Prodi, Sesi |
| Data Toga | `/toga` | Rekapitulasi distribusi ukuran toga per Fakultas |
| Prestasi | `/prestasi` | Daftar wisudawan berprestasi akademik & prodi |
| Statistik | `/statistik` | Ringkasan analitik: distribusi Fakultas, Prodi, IPK, Toga, Kehadiran |

#### Tombol Arsip ke Google Sheets
Tombol **Arsip** (amber) di halaman `/admin/periode` memulai proses migrasi data ke Google Sheets:
1. Mengambil seluruh data wisudawan periode tersebut dari Supabase.
2. Mengirimnya ke Google Apps Script (`action: export_sheet`) secara **bertahap (chunk 200 baris)** agar tidak melebihi batas request GAS.
3. Menghasilkan dua tab di Spreadsheet:
   - **Wisudawan** — 36 kolom data lengkap (termasuk kolom `STATUS PERIODE`).
   - **Statistik** — ringkasan angka distribusi Fakultas, Prodi, dan lain-lain.

### Pengaturan Periode Aktif (`/admin/pengaturan`)
Pengelolaan periode wisuda aktif, membaca dari tabel `periode_wisuda`:
- **Nama Periode & Status**: Kedua field ditampilkan sejajar dalam satu baris (grid 2 kolom).
- **Kuota Per Fakultas**: Input kuota diisi per-fakultas (5 baris: FSHI, FT, FUD, FEBI, Pascasarjana). Kolom **Total Kuota** dihitung otomatis (readonly) dari penjumlahan seluruh kuota fakultas — tidak ada input kuota manual lagi.
- Jadwal & Tanggal (pendaftaran, pelaksanaan, gladi)
- Tempat Pelaksanaan, Sesi, Jam Sesi
- Pengumuman Tambahan (ditampilkan di profil wisudawan)
- **File Pengumuman Resmi (PDF)** — admin dapat mengunggah file PDF yang otomatis tersimpan ke Google Drive, dan wisudawan dapat mengunduhnya melalui tombol oranye di profil mereka.
- Catatan Pendaftaran (`hint_pendaftaran`) — ditampilkan dengan warna merah di halaman publik dan di kartu Jadwal Wisuda profil
- Link Grup WhatsApp

### Pengaturan Tampilan & Akses (Feature Toggles via `app_settings`)

Halaman Pengaturan menggunakan layout **2-kolom** (menu navigasi kiri 10% / konten kanan 90%) dengan tiga menu:

#### Menu General

| Key | Fungsi | Default |
|---|---|---|
| `default_password` | Password default untuk Calon Wisudawan | `wisuda2026` |
| `allow_edit_profile` | Mengizinkan wisudawan edit data profil | `true` |
| `allow_edit_toga` | Mengizinkan wisudawan ubah ukuran toga | `true` |
| `show_toga_info` | Menampilkan tab & informasi toga di profil | `true` |
| `show_undangan_info` | Menampilkan tab & informasi E-Undangan di profil. Jika `true`, E-Undangan hanya muncul bagi wisudawan yang sudah mengisi survei (kolom `survei = 'TRUE'`). Dikombinasikan dengan `bypass_e_undangan` untuk kontrol lebih rinci. | `true` |
| `bypass_e_undangan` | Jika `true`, E-Undangan ditampilkan ke **seluruh wisudawan** tanpa memandang status survei mereka. Jika `false`, berlaku syarat survei. | `false` |
| `allow_perbaikan` | Mengizinkan wisudawan mengajukan perbaikan data akademik | `true` |
| `allow_absensi_login` | Membuka akses rute `/admin/kehadiran` untuk panitia lapangan tanpa login Google (menggunakan Password Default). Dapat dimatikan saat sesi presensi selesai. | `true` |
| `allow_toga_scan_login` | Membuka akses rute `/admin/toga` (mode scan) untuk panitia toga tanpa login Google (menggunakan Password Default). Saat diakses, tampilan hanya menampilkan tab Scan saja (tanpa Rekapitulasi). | `true` |
| `show_prestasi_card` | Menampilkan Kartu Prestasi (Akademik & Pengurus Organisasi) di halaman profil publik wisudawan (jika memiliki data `prestasi_akd` dan/atau `prestasi_org`) | `true` |
| `contoh_foto_url` | URL publik gambar contoh/referensi foto profil wisudawan bertoga (disimpan di Supabase `cert-assets`). Ditampilkan di halaman panduan upload profil wisudawan dengan fitur zoom (lightbox). | ` ` |

> **Logika Tampilan E-Undangan**:
> - `show_undangan_info = false` → E-Undangan **tidak muncul sama sekali** (kunci abu-abu, pesan "Belum dapat diakses")
> - `show_undangan_info = true` + `bypass_e_undangan = false` → E-Undangan hanya muncul jika **survei wisudawan sudah `TRUE`** (kunci kuning bagi yang belum survei, dengan pesan "Harus isi Survei Alumni")
> - `show_undangan_info = true` + `bypass_e_undangan = true` → E-Undangan muncul ke **semua wisudawan** tanpa syarat survei

Di bagian bawah Menu General, terdapat fitur tambahan:
- **Bersihkan Seluruh Cache Sistem (Upstash)**: Menghapus seluruh statistik, profil, dan temporary state secara paksa dari memori server agar disinkronkan kembali dari database asli.
- **Manajemen Akun Uji Coba (Dummy)**: Tombol pembuat akun simulasi (`DUMMY999`) yang dapat digunakan Admin untuk mencoba alur login, setup profil, edit toga, dan menu wisudawan. Akun simulasi ini secara otomatis dieksklusi dari statistik dasbor dan tabel admin agar tidak merusak data metrik.


#### Menu Prestasi
Menyimpan data yang akan tercetak di sertifikat penghargaan. Dibagi menjadi dua sub-bagian:

**Upload Gambar**
| Key | Keterangan |
|---|---|
| `cert_bg_url` | URL publik gambar latar belakang sertifikat (Supabase Storage). Admin dapat upload PNG/JPG/WEBP (maks 5 MB) langsung dari UI — tersimpan otomatis ke bucket `cert-assets/backgrounds/`. Area upload Background dan Tanda Tangan memiliki lebar yang sama (`w-48 h-32`). |
| `cert_akd_ttd_url` | URL publik gambar Tanda Tangan Pejabat (PNG transparan direkomendasikan, maks 2 MB). Tersimpan di `cert-assets/signatures/`. Gambar dirender sebagai *overlay* di atas area tanda tangan sertifikat. |

**Sertifikat Prestasi Akademik**
| Key | Keterangan |
|---|---|
| `cert_akd_nomor` | Nomor SK Sertifikat Prestasi Akademik (teks bebas, akan muncul sebagai "Berdasarkan Keputusan Rektor [Nomor]") |
| `cert_akd_tanggal` | Tanggal sertifikat (muncul di area tanda tangan) |
| `cert_akd_jabatan` | Jabatan penandatangan sertifikat akademik |
| `cert_akd_nip` | NIP penandatangan sertifikat akademik |
| `cert_akd_nama` | Nama penandatangan sertifikat akademik |

**Sertifikat Prestasi Organisasi**
| Key | Keterangan |
|---|---|
| `cert_org_nomor` | Nomor Sertifikat Prestasi Organisasi |
| `cert_org_tanggal` | Tanggal Sertifikat Prestasi Organisasi |
| `cert_org_jabatan` | Jabatan Penandatangan Sertifikat Organisasi |
| `cert_org_nip` | NIP Penandatangan Sertifikat Organisasi |
| `cert_org_nama` | Nama Penandatangan Sertifikat Organisasi |

#### Menu Toga
Menungatur jadwal pengambilan toga per Fakultas untuk periode aktif. Tampilan mengikuti gaya Menu General (baris per baris, input teks).

| Field | Keterangan |
|---|---|
| Tempat Pengambilan | Lokasi pengambilan toga global (contoh: Gedung Fakultas Tarbiyah) |
| Waktu per Fakultas | Waktu pengambilan untuk 5 Fakultas: Syariah & Hukum Islam, Tarbiyah, Ushuluddin & Dakwah, Ekonomi & Bisnis Islam, Pascasarjana |

> ⚡ Perubahan pengaturan ini langsung aktif di halaman profil wisudawan karena pengambilan data `app_settings` di halaman profil **bypass Redis cache** (`skipCache: true`).

#### Menu Slide
Mengelola aset desain untuk fitur Generate Slide PPTX wisudawan.

| Fitur | Keterangan |
|---|---|
| Upload Bingkai | Tersedia 5 slot unggahan bingkai gambar transparan (PNG/WEBP maks 5 MB) khusus untuk masing-masing Fakultas/Pascasarjana. Ukuran ideal 1080×1920px (portrait). Aset akan tersimpan secara otomatis di Supabase Storage bucket `cert-assets/slide-frames/`. |
| Upload Badge Prestasi | Tersedia 3 slot unggahan gambar transparan (PNG/WEBP) untuk ikon/badge prestasi wisudawan yang akan ditampilkan pada fitur Slide Prestasi. |
| Kode Warna Hex | Tersedia input warna hex per Fakultas dengan color picker yang akan digunakan sebagai aksen dekoratif dan background slide default jika foto/bingkai tidak digunakan. Nilai warna ini akan digunakan langsung oleh `pptxgenjs` di client-side. |

#### Menu Tamu
Mengelola semua data dan aset terkait undangan tamu wisuda:
- **Data Undangan Tamu**: Nomor surat, tanggal, jabatan/nama/NIP penandatangan, nama acara.
- **Lokasi Acara**: Field teks untuk mengisi lokasi/venue acara yang akan tercetak di undangan tamu (contoh: `Gedung Serbaguna IAIN Bone`). Tersimpan di `app_settings` dengan key `tamu_lokasi_acara`. Jika kosong, sistem menggunakan lokasi dari data Periode aktif sebagai fallback.
- **Gambar Latar Depan & Belakang**: Upload PNG/JPG untuk halaman depan dan belakang undangan.
- **Tanda Tangan Digital**: Upload gambar tanda tangan PNG transparan.
- **Susunan Acara**: Textarea multi-baris (Enter = baris baru) yang akan tercetak di halaman 2 undangan.
- **Daftar Tamu VIP**: Textarea multi-baris (Enter = satu nama tamu). Data ini tersimpan di database dengan key `tamu_vip_list` dan digunakan untuk fitur ekspor label kursi VIP. Menyediakan **3 tombol ekspor** tepat di bawah textarea:
  - 🟢 **Ekspor Label Excel**: Menghasilkan file `.xlsx` dari template `template_label_tamu.xlsx` di folder `public/`. Sheet `Daftar` diisi dengan kolom `NO` (nomor urut) dan `NAMA` (UPPERCASE). Header digenerate otomatis berlatar kuning.
  - 📕 **PDF Tamu VIP**: Menghasilkan file `.pdf` ukuran **16 cm × 19,5 cm** dengan layout 2 kolom × 5 baris (10 label per halaman). Setiap label menampilkan nama tamu di tengah (UPPERCASE, bold, font Roboto Condensed) diikuti kata **"Tempat"** di bawahnya. Tidak ada pemenggalan kata.
  - 🟣 **PDF Kursi VIP**: Identik dengan PDF Tamu VIP, namun **tanpa** kata "Tempat" — hanya nama saja. Berguna untuk label tempel di kursi tamu.

#### Menu Survei (Validasi Survei)
Fitur validasi massal untuk menandai wisudawan yang telah mengisi survei alumni:
- **Textarea Daftar NIM**: Admin menempelkan daftar NIM (satu per baris) dari hasil ekspor survei.
- **Simpan Daftar**: Menyimpan daftar NIM ke `app_settings` (key `survei_nim_list`) agar tidak hilang saat refresh halaman.
- **Terapkan ke Wisudawan (Replace Total)**: Menjalankan server action `applySurveiValidation()` dengan logika *reset-then-set*:
  1. **Reset**: Mengosongkan kolom `survei` untuk **seluruh wisudawan** di periode aktif.
  2. **Set**: Mengisi `survei = 'TRUE'` hanya untuk NIM yang ada di daftar.
  3. Menginvalidasi cache Redis untuk semua NIM yang terpengaruh.
- **Ringkasan Hasil**: Setelah selesai, menampilkan berapa NIM berhasil ditandai, berapa yang tidak ditemukan di database (beserta daftarnya).

> ⚠️ Operasi ini bersifat **destructive** — seluruh data survei sebelumnya di periode aktif akan direset terlebih dahulu sebelum data baru diterapkan.

### Data Wisudawan (`/admin/wisudawan`)
Pengelolaan data wisudawan dari Supabase. **Hanya menampilkan wisudawan dengan `status_periode = 'Sedang Dibuka'` (periode aktif)** — data lama dari periode sebelumnya tidak ikut muncul.

> Saat admin mengimpor batch wisudawan baru, kolom `status_periode` otomatis diisi `'Sedang Dibuka'` sesuai status periode aktif saat itu.
- **Toolbar Terpadu & Responsif Mobile**: Kolom pencarian dan semua tombol aksi (Tambah, Export, Sesi, Nomor, Daftar, Label, Slide, Album) berada dalam satu baris sejajar (`h-10`) di desktop. Di perangkat *mobile*, deretan tombol berubah gaya menjadi **Tag Cloud** mungil yang padat (hanya menampilkan ikon tanpa teks).
  - **Cascading Disable Logic**: Tombol di-disable secara berurutan untuk mencegah human error: `Sesi` (hanya aktif saat periode **Sedang Dibuka**) → `Nomor` (hanya aktif jika Sesi sudah terisi semua) → `Daftar`, `Label`, `Slide`, `Album` (hanya aktif jika Nomor urut sudah di-generate).
- **Pencarian Real-time**: Cari berdasarkan NIM atau Nama. Tombol Reset (✕) muncul otomatis saat ada filter aktif.
- **Tampilan Card View Mobile yang Padat**: Khusus pengguna *smartphone*, tabel data dirender sebagai barisan **Kartu (Card)** interaktif yang merangkum seluruh informasi profil dan aksi tanpa perlu *scroll horizontal*, dengan desain padding dan gap minimum agar hemat ruang layar. Mengklik area manapun pada kartu akan mengarah secara instan ke profil wisudawan bersangkutan berkat fitur prefetch otomatis.
- **Panel Aksi Mengambang (Floating Action Bar)**: Untuk aksi penyimpanan yang penting (seperti menyimpan urutan Fakultas, Setelan Toga, atau mode Scan Tamu), tombol aksi dan pemberitahuan (`hint`) akan ditampilkan mengambang di bawah layar tepat di atas menu navigasi utama agar mudah diakses jempol.
- **Filter Dinamis SPA (Single Page Application)** *(Baru)*:
  - Di layar *mobile*, seluruh filter dropdown secara cerdas dikelompokkan dalam satu tombol toggle **Filter Data** (*collapsible*) dengan status default tertutup.
  - Proses pencarian dan filter berjalan 100% di *client-side* tanpa memicu *loading* server atau perubahan URL parameter, sehingga navigasi sangat instan dan beban memori server (Vercel) serta database Supabase berkurang drastis.
  - **Fakultas, Prodi, Status, Kehadiran, Ambil Toga** — pemilihan langsung berefek seketika pada tabel tanpa harus menekan tombol Cari.
  - **Tombol Cari Khusus Teks** — input teks NIM atau Nama membutuhkan penekanan *Enter* atau klik tombol "Cari" di dalam input agar mencegah penundaan (*stuttering*) saat admin mengetik kata yang panjang.
  - **Status Toga** — memunculkan kolom `Uk Toga` di tabel secara dinamis ketika diaktifkan.
  - **Filter Sesi** (`Sesi Satu` / `Sesi Dua` / `Tanpa Sesi`) — memunculkan kolom `Sesi` di tabel secara dinamis ketika diaktifkan.
  - **Filter Pengurutan** — dropdown untuk mengurutkan data berdasarkan: *Waktu Daftar (Terbaru)* (default), *Waktu Daftar (Terlama)*, atau *Urut Sesi* (berdasarkan nomor urut wisuda).
  - **Eksklusi Data Dihapus**: Secara *default*, data wisudawan dengan status `Dihapus` disembunyikan dari tabel dan hitungan statistik. Data tersebut baru tampil ketika filter Status diubah ke **"Dihapus"**.
- **Pengaturan Sesi per Fakultas** (tombol ungu `Sesi`):
  - Admin dapat menetapkan `Sesi Satu` atau `Sesi Dua` untuk setiap Fakultas.
  - Perubahan disimpan dengan tombol **Simpan** (bukan auto-save).
  - Setelah berhasil disimpan: dialog tertutup otomatis, cache Redis semua NIM di fakultas terkait dihapus secara massal (Redis Pipeline), dan tabel `prodi` juga ikut diperbarui kolom `sesi`-nya.
- **Generate Nomor Urut & ID Undangan** (tombol kuning `Nomor`):
  - Men-generate kolom `urut`, `id_undangan`, dan `qr_undangan` untuk wisudawan berstatus **Terdaftar** di periode aktif yang sudah memiliki Sesi.
  - Proses selalu **mereset** nomor lama terlebih dahulu, lalu generate ulang dari awal berdasarkan urutan: **Sesi → Urutan Prodi (kolom `urutan`) → Tanggal Yudisium**.
  - Nomor urut selalu reset ke 1 di setiap Sesi baru.
  - **Format ID Undangan baru**: `UND_[Periode]_[Sesi]_[Urut 3 digit]_[NIM]`.
    - Contoh: `UND_ANGKATAN-XVII-TAHUN-2026_Sesi-Satu_001_20200050001`
  - Dialog 4 fase: Konfirmasi → Loading (spinner + skeleton animasi) → Hasil breakdown per Sesi/Fakultas/Prodi → Error (dengan tombol Coba Lagi).
- **Export Daftar XLSX** (tombol teal `Daftar`):
  - Mengekspor data wisudawan *terdaftar* ke dalam file `.xlsx` dengan **tiga tab** (Sheet): **Sesi Satu**, **Sesi Dua**, dan **Rekap**.
  - Setiap tab sesi mengelompokkan wisudawan per Fakultas (header baris Nama Fakultas kapital + baris header tabel), diurutkan berdasarkan Nomor Urut terkecil.
  - Tab Rekap akan otomatis menghitung statistik Total Terdaftar, Distribusi Ukuran Toga, Distribusi Jenis Kelamin, dan Sebaran IPK di level per Fakultas & Prodi.
  - Kolom Sesi: `No | NAMA | NIM | IPK | Predikat | Prodi`. Menggunakan nama mahasiswa **dengan Gelar**.
  - Proses sepenuhnya *client-side* (tanpa beban server/database).
- **Generate Slide PPTX** (tombol violet `Slide`):
  - Men-generate file presentasi PowerPoint (`.pptx`) berukuran 1080×1920px (portrait) untuk keperluan penayangan di layar acara/videotron.
  - Proses sepenuhnya *client-side* menggunakan `pptxgenjs`.
  - Berisi informasi wisudawan: Nomor Urut, Foto (fetch otomatis dari Google Drive via lh3.googleusercontent dengan *fallback*), Nama lengkap (Title Case 48 pt), NIM, Prodi, Fakultas, IPK, dan Predikat (Title Case di dalam label pastel).
  - Memiliki fitur desain pintar: **Badge Bundar (5 cm)** di pojok kiri atas bingkai (otomatis mengambil singkatan resmi Prodi dari DB) dan ornamen pembatas teks `◈ ━━━━━━ ◈`.
  - Mengambil setting *Warna Tema* dan *Bingkai* secara dinamis berdasarkan fakultas dari `app_settings`.
- **Generate Buku Album Wisudawan** (tombol indigo `Album`) *(Baru)*:
  - Membuka dialog modal dengan pilihan Fakultas (opsional) dan opsi centang "Sertakan Foto Asli".
  - Menghasilkan dokumen format **tiga kolom**: Area Foto | Detail Data (NAMA, NIM, FAKULTAS, PRODI) | Area Tanda Tangan (nomor urut + garis).
  - Menyediakan satu pilihan format ekspor:
    - 🟢 **Export Excel (XLSX)** — Spreadsheet dengan penyisipan foto per baris menggunakan `exceljs`.
  - Jika opsi **"Sertakan Foto Asli"** diaktifkan, semua foto juga secara otomatis dikemas dan diunduh sebagai file **ZIP** (`Foto_Wisudawan_[Fakultas].zip`). Setiap file foto dinamai sesuai NIM wisudawan (`{nim}.jpg`).
  - Data diurutkan sesuai: **Fakultas → Urutan Prodi (dari pengaturan) → Nomor Urut**.
  - Jika opsi foto dimatikan, Area Foto menampilkan kotak kosong "3x4" sebagai panduan *placeholder* dan dokumen dihasilkan instan (tanpa proses unduh foto).
  - Jika opsi foto diaktifkan, foto diunduh satu per satu dari Google Drive dengan *progress bar* yang menampilkan kemajuan secara real-time.
  - Proses sepenuhnya *client-side* — nol beban server Vercel maupun Supabase.
- **Cetak Label Nama Dada** (tombol indigo `Label`, sebelumnya Tag):
  - Membuka **modal pemilihan Fakultas** yang menampilkan jumlah total wisudawan terdaftar untuk fakultas yang dipilih.
  - Menghasilkan file PDF berukuran **Folio (F4) Landscape** (`330mm × 215mm`) berisi **9 label** per halaman (grid 3 kolom × 3 baris), tanpa jarak antar label.
  - **Desain label dua kolom**: Panel kiri merah maroon (Nomor Urut 3-digit besar + Singkatan Fakultas-Prodi), panel kanan putih (logo IAIN Bone + Nama + NIM + teks footer wisuda).
  - **Anti-Hyphenation**: Nama panjang tidak akan dipotong di tengah kata (misal: "Hamjan" tidak menjadi "Ham-jan"). Kata yang tidak muat akan pindah baris secara utuh.
  - **Garis Potong Hitam**: Setiap label dibatasi oleh garis hitam tipis sebagai panduan pemotongan.
  - Proses sepenuhnya *client-side* menggunakan `@react-pdf/renderer`, tanpa beban server Vercel maupun Supabase.
- **Generate Label Kursi** (tombol cyan `Kursi`):
  - Membuka dialog modal untuk mengunduh daftar urut wisudawan dalam format **Label Kursi**.
  - Tombol ini menampilkan **dua pilihan ekspor**:
    - 🟢 **Ekspor Excel (.xlsx)**: Menghasilkan file `.xlsx` (berdasarkan template `template_label_kursi.xlsx` di folder `public/`) dengan dua pasang kolom: `SESI 1 | NIM (Sesi 1)` dan `SESI 2 | NIM (Sesi 2)`. Header baris pertama digenerate otomatis dengan latar kuning bold. Nama ditulis dengan **HURUF BESAR** (UPPERCASE) tanpa gelar akademik.
    - 📕 **Cetak PDF (16×19,5 cm)**: Menghasilkan file `.pdf` dengan ukuran kertas kustom **16 cm × 19,5 cm**. Layout berupa **grid 2 kolom × 5 baris** (10 kotak pasangan per halaman). Setiap kotak berisi pasangan wisudawan dengan nomor urut yang sama: Sesi 1 di bagian atas (dipisahkan garis hitam), Sesi 2 di bagian bawah. Menggunakan font **Roboto Condensed Bold** agar nama panjang tetap rapi dan tidak penggal kata.
  - Data diurutkan berdasarkan nomor urut (`urut`) per sesi.
- **Interaksi Tabel**: Baris tabel wisudawan dapat diklik untuk membuka **Halaman Detail Wisudawan**.
- **Import Batch via Excel**: Unggah file `.xlsx` untuk memasukkan data massal.
  - Template mencakup auto-fill data contoh dan *sheet* Master Fakultas.
  - Dilengkapi fitur **Fuzzy-Match Validation** untuk mencocokkan & memperbaiki otomatis ejaan Fakultas/Prodi.
  - **Validasi Wajib Isi**: Sistem menolak baris yang kosong pada kolom esensial (NIM, Nama, IPK, Predikat, Fakultas, Prodi, Tanggal Yudisium). Kolom Ukuran Toga bersifat opsional.
  - **Parsing Tanggal Khusus**: Membaca file Excel dalam mode *Raw Text* secara ketat untuk kolom Tanggal Yudisium. Wajib berformat **`YYYY-MM-DD`** secara visual pada sel Excel (contoh: `2026-05-13`) untuk mencegah inkonsistensi zona waktu. Format lain akan ditolak secara otomatis.
  - **Validasi Kuota Total**: Setelah semua validasi data lewat, sistem memeriksa sisa kuota periode aktif (`kuota - jumlah_wisudawan_saat_ini`). Jika batch melebihi sisa slot, baris berlebih secara otomatis ditolak dengan pesan **"Kuota wisudawan telah terpenuhi"** — urutan prioritas sesuai urutan baris di file Excel.
  - **Validasi Kuota Per-Fakultas**: Jika kolom `kuota_per_fakultas` di periode aktif terisi, sistem juga memvalidasi kuota per-unit. Baris yang melebihi kuota fakultasnya ditolak dengan pesan **"Kuota wisudawan Fakultas [X] telah terpenuhi"**.
  - **Banner Info Kuota**: Dialog import menampilkan panel ringkasan kuota (Kuota Total / Terisi / Sisa) beserta badge sisa per-Fakultas. Badge berwarna merah jika kuota habis, amber jika hampir penuh, hijau jika masih lega.
  - **Indikator Prediksi di Preview**: Sebelum submit, header preview menampilkan badge tambahan **"Ditolak (Kuota)"** jika jumlah baris valid melebihi sisa kuota yang tersedia.
- **Export Multi-format (Dropdown)**: Unduh seluruh data (termasuk filter yang sedang aktif) melalui menu dropdown cerdas yang menyediakan 4 pilihan format: `.xlsx`, `.csv`, `.sql` (perintah single-insert), dan `.json`. Pilihan CSV, SQL, dan JSON dilindungi otorisasi khusus dan hanya bisa diakses oleh role `superadmin` atau `admin_institut`.
- **Filter Status "Dihapus"**: Saat filter Status diubah ke **"Dihapus"**, tampilan tabel berubah menjadi mode Restore. Tombol Hapus digantikan oleh tombol **Pulihkan** (ikon putar balik hijau) dan, khusus Superadmin, tombol **Hapus Permanen** (ikon tempat sampah merah).
- **Kolom Aksi Cepat**:
  - Lihat Profil — pratinjau profil.
  - Reset Password — reset password ke default.
  - **Hapus Data (Soft Delete)** — mengubah status wisudawan menjadi `'Dihapus'` (tidak dihapus permanen). Data tersembunyi dari seluruh statistik, hitungan toga, kehadiran, dan tampilan utama. Foto di Google Drive **tidak** dihapus saat soft delete agar bisa dipulihkan.
  - **Pulihkan Data** — mengembalikan status wisudawan berstatus `'Dihapus'` kembali ke `'Calon Wisudawan'`. Tersedia secara individual maupun massal (bulk restore).
  - **Hapus Permanen (Hard Delete)** — *khusus Superadmin*: menghapus baris data wisudawan secara permanen dari database beserta foto di Google Drive. Hanya muncul saat filter Status "Dihapus" aktif.

### Detail Wisudawan (`/admin/wisudawan/[nim]`)
Halaman detail khusus panel admin dengan desain *full-width* minimalis.
- **Header Dinamis**: Menampilkan identitas (NIM - Nama).
- **Data Lengkap**: Informasi akun, data akademik, toga, hingga log status riwayat.
- **QR Code Interaktif**: QR Undangan & Toga yang bisa diklik untuk diperbesar, terintegrasi dengan logo institusi di bagian tengah.
- **Panel Aksi**:
  - **Edit Data**: Mengarahkan ke form edit data khusus admin yang komprehensif.
  - **Reset Password**: Tombol *quick-action* reset sandi ke password default.
  - **Hapus**: Tombol hapus data wisudawan dengan dialog konfirmasi (turut menghapus foto di Google Drive).

### Rekapitulasi Toga (`/admin/toga`)
Halaman khusus panitia untuk pengelolaan kebutuhan ukuran Toga dengan layout tabel *full-width*. Halaman dibagi menjadi **tiga tab**:

#### Tab Rekapitulasi
- **Filter Data**: Hanya menghitung wisudawan berstatus **`Terdaftar`** pada periode aktif.
- **Progress Pengisian Toga**: Membandingkan "Total Data" (wisudawan `Terdaftar` periode aktif) melawan jumlah yang "Sudah Isi" dan "Belum Isi" ukuran toga per fakultas.
- **Rekap Pengambilan Toga**: Membandingkan jumlah wisudawan `Terdaftar` yang "Sudah Ambil" (`waktu_toga` terisi via Scan Toga) dan "Belum Ambil" per fakultas beserta total keseluruhan.
- **Rekapitulasi Ukuran**: Ringkasan jumlah Toga yang dibutuhkan per Fakultas untuk masing-masing ukuran (S, M, L, XL, XXL).
- **Export Excel**: Tombol khusus "Export XLSX" yang akan mengunduh file `.xlsx` berisi dua tab:
  - *Data Toga*: List lengkap Nama, Fakultas, dan Ukuran Toga wisudawan.
  - *Rekapitulasi*: Rangkuman statistik jumlah toga per fakultas dan ukuran.

#### Tab Pengaturan
- Admin dapat mengatur waktu pengambilan toga per Fakultas dan tempat pengambilan toga global untuk periode aktif.

#### Tab Scan Toga
Modul pemindai QR untuk mencatat pengambilan toga. Lihat bagian **[Scan QR Toga & Kehadiran](#scan-qr-toga--kehadiran)** untuk detail.

### Manajemen Admin (`/admin/manajemen-admin`) — *Superadmin Only*
- Lihat semua admin beserta role, status, unit kerja, dan waktu login terakhir.
- **Tampilan Responsif Mobile**: Daftar admin dirender sebagai barisan Kartu (Card) dengan label Role dan Status yang disusun padat sejajar dengan tombol aksi.
- **Tambah admin baru**: Masukkan Nama Lengkap, Email Google, Role, dan Unit Kerja (Password tidak lagi dibutuhkan karena menggunakan Google Login).
- **Toggle aktif/nonaktif** akun admin.
- **Ubah role** admin melalui tombol Edit.
- **Hapus admin** secara permanen.

### Perbaikan Data Wisudawan (`/admin/perbaikan`)
Halaman pengelolaan semua pengajuan perbaikan data akademik yang diajukan wisudawan dari **seluruh periode** (tidak dibatasi periode aktif saja).
- **Filter Status**: Tab filter *Semua*, *Proses*, *Diterima*, *Ditolak* disertai hitungan.
- **Pencarian**: Cari berdasarkan NIM atau nama wisudawan.
- **Card per Pengajuan**: Menampilkan identitas wisudawan, status badge, timestamp, dan isi detail pengajuan.
- **Aksi Respon**:
  - ✅ **Terima**: Ubah status menjadi `diterima`, opsional isi catatan admin.
  - ❌ **Tolak**: Ubah status menjadi `ditolak`, opsional isi catatan admin.
- Catatan admin yang diisi akan tampil di sisi wisudawan pada riwayat pengajuan mereka.
- **Tombol "Arsipkan Perbaikan"** *(amber, selalu tampil)*: Mengekspor seluruh data perbaikan periode terpilih ke tab **`Perbaikan`** di Google Sheets (append ke baris paling bawah, tidak menimpa data lama), lalu menghapus data dari DB agar tabel bersih untuk periode berikutnya.
  - `arsipkanPerbaikan(namaPeriode)` — mengambil semua record perbaikan + join wisudawan, format ke array kolom, kirim ke GAS `action: append_perbaikan`, lalu `DELETE` dari `perbaikan_data`.
  - Hanya bisa dijalankan oleh `superadmin` dan `admin_institut`.

### Prestasi Akademik, Prodi & Organisasi (`/admin/prestasi`)
Halaman peringkat dan penghargaan wisudawan berprestasi dengan tiga tab utama: **Prestasi Akademik** (per Fakultas), **Prestasi Prodi** (per Program Studi), dan **Pengalaman Organisasi** (Pengurus UKK/UKM/Ormawa).

Algoritma pengurutan bersifat **deterministik**: IPK tertinggi → Tanggal Yudisium terlama → NIM (tie-breaker) untuk memastikan hasil yang konsisten antara tampilan UI dan data yang tersimpan di database, bahkan saat ada mahasiswa dengan IPK dan tanggal yudisium yang sama persis.

#### Tab Prestasi Akademik
- **Wisudawan Terbaik Institut**: Banner emas di bagian atas menampilkan peraih IPK tertinggi secara keseluruhan (kecuali Pascasarjana).
- **Tabel Peringkat per Fakultas**: Tabel lengkap menampilkan Top 3 wisudawan terbaik per Fakultas dengan kolom: Peringkat, NIM, Wisudawan, Capaian Akademik, Tgl Yudisium, Prestasi, dan Opsi.
- **Warna Baris Peringkat**: Setiap baris diberi warna latar dan garis kiri berwarna sesuai medali (emas, perak, perunggu).
- **Tombol Generate**: Menghitung ulang peringkat dari awal, menyimpan hasilnya ke kolom `prestasi_akd` di tabel `wisudawan`. Setiap Generate me-reset seluruh override manual.
- **Override Manual**: Tombol **Ganti Wisudawan** di setiap baris. Override disimpan di `app_settings` dengan key `prestasi_override_[periode]` pada bagian `akademik`.
- **Print Sertifikat (PDF)**: Men-generate `PIAGAM PENGHARGAAN` untuk setiap wisudawan berprestasi menggunakan `@react-pdf/renderer`. **Format Paragraf**: kalimat penghargaan menyertakan nama **Prodi** wisudawan (misal: "Wisudawan Terbaik Ketiga Prodi Akuntansi Syariah"). Semua PDF dikemas dalam satu file `.zip`. Progress generate ditampilkan real-time di tombol.

#### Tab Prestasi Prodi
- **Tabel Peringkat per Program Studi**: Top 3 wisudawan terbaik per masing-masing Prodi, dikelompokkan berdasarkan Fakultas dengan header baris yang jelas.
- **Tombol Generate Prodi**: Menghitung ulang peringkat terbaik per Prodi secara terpisah dari Prestasi Akademik. Hasil tersimpan ke kolom `prestasi_prodi` di tabel `wisudawan`.
- **Override Manual Prodi**: Tombol **Ganti Wisudawan** per baris, disimpan di `prestasi_override_[periode]` bagian `prodi`.
- **Print Sertifikat Prodi**: Men-generate sertifikat dengan **Format Paragraf Prodi**: kalimat penghargaan menyertakan nama **Prodi** (misal: "Wisudawan Terbaik Kedua Prodi Ekonomi Syariah").

#### Tab Pengalaman Organisasi
- Menampilkan wisudawan `Terdaftar` periode aktif yang mengisi kolom `ormawa` atau `jabatan_dalam_ormawa`.
- **Kolom Aksi (`+` / `-`)**: Pilih mahasiswa yang akan menerima sertifikat organisasi. Baris terpilih otomatis berubah warna hijau, mendapat badge `Sertifikat`, naik ke grup teratas, dan diurutkan alfabetis berdasarkan **Ormawa** lalu **Jabatan**.
- **Tombol Save**: Menyimpan pilihan ke kolom `prestasi_org` dalam format JSONB (`{"ormawa": "...", "jabatan": "..."}`), dan mereset yang tidak dipilih menjadi `NULL`.
- **Export XLSX**: Sheet *Pengalaman Organisasi* menampilkan penerima sertifikat organisasi di bagian atas, dipisahkan dari daftar pengalaman organisasi lainnya (tanpa sertifikat).
- **Generate Slide PPTX & Print Sertifikat**: Slide dan Piagam Penghargaan Organisasi (`Atas Prestasinya Sebagai Pengurus UKK/UKM sebagai [Jabatan] pada [Ormawa]`) memakai pengaturan `cert_org_*` dari menu Pengaturan → Prestasi.

#### Fitur Bersama (Ketiga Tab)
- **Generate Slide PPTX (Prestasi)**: Men-generate file presentasi khusus untuk wisudawan peraih prestasi. Proses *client-side* murni, hanya menyertakan wisudawan yang memiliki data prestasi.
- **Export XLSX**: Menghasilkan file Excel dengan dua sheet (*Prestasi Akademik* dan *Pengalaman Organisasi*).

### Informasi Wisuda (`/admin/informasi`)
Halaman referensi cepat yang menampilkan informasi publik wisuda untuk semua periode — **read-only**, tersedia untuk semua role admin.
- Setiap periode ditampilkan sebagai kartu ringkas dengan status badge, detail jadwal, dan countdown pendaftaran real-time.
- Countdown dihitung dari `tanggal_pendaftaran` periode dan ditampilkan dengan warna hijau emerald (aktif) atau abu-abu (tidak aktif).
- Informasi yang ditampilkan: Tanggal & Tempat Pelaksanaan, Sesi 1 & 2, Jadwal Gladi, Pengumuman, dan Catatan Pendaftaran.

### Tamu VIP (`/admin/tamu`)
Halaman manajemen tamu undangan VIP eksternal. Tersedia 2 fungsionalitas utama:
- **Daftar Tamu**: Menambah, mengedit, menghapus, serta melihat daftar tamu secara *real-time*. Mendukung fitur **Export Excel** dan **Cetak Undangan Massal (Generate PDF)** yang berisi Nomor, Nama, Jabatan, QR Code unik, dan tata tertib, yang disesuaikan formatnya dari menu Pengaturan.
- **Tombol "Bersihkan Daftar Tamu"** *(merah, di header halaman)*: Menghapus **seluruh data tamu** dari database sekaligus untuk mempersiapkan pendataan tamu periode wisuda baru. Hanya bisa dijalankan oleh `superadmin` dan `admin_institut`. Menggunakan konfirmasi dialog sebelum dieksekusi.
- **Scan Kehadiran**: Pindai QR Code tiket undangan tamu menggunakan kamera secara langsung atau pencarian ID manual. Dilengkapi layout floating navigation untuk berpindah antara scan Tamu VIP dan Scan Wisuda di perangkat mobile.

### Scan QR Toga & Kehadiran

Fitur pemindai QR berkecepatan tinggi untuk hari pelaksanaan toga dan wisuda. Menggunakan arsitektur **Redis-first** untuk latensi minimal.

#### Scan Toga (`/admin/toga?tab=scan`)
Digunakan ~5 hari sebelum wisuda untuk mencatat pengambilan toga.
- **Cara kerja**: Pindai `qr_toga` (berisi `id_wisuda`) dari tiket wisudawan.
- **Tampilan hasil**: Ukuran toga ditampilkan dengan font besar agar mudah dibaca operator.
- **Validasi**:
  - Tolak jika ukuran toga belum diisi (`toga_not_filled`).
  - Tolak jika wisudawan sudah pernah mengambil toga (`already_taken`).
- **Tombol "Cache" (ikon Database, biru)**: Wajib diklik sebelum sesi scan dimulai untuk menarik data ke Redis.
- **Tombol "Bersihkan Cache" (ikon Tempat Sampah, merah)**: Menghapus seluruh data cache scan toga dari Redis. Wajib dilakukan saat berganti ke periode baru agar data lama tidak ikut terbaca oleh scanner.
- **Input NIM Manual**: Ketik NIM langsung di kolom pencarian (tampil saat kamera aktif) lalu tekan Enter atau ikon 🔍 untuk proses kehadiran tanpa QR.
- **Layout Dua Kolom (Desktop)**: Saat dibuka di PC/Laptop, tampilan terbagi:
  - **Kolom Kiri**: Area kamera full-height dengan tombol kendali (Cache / Bersihkan / Scan, atau input NIM / Off).
  - **Kolom Kanan**: Tabel riwayat scan toga terbaru (Waktu, NIM, Nama, Prodi) yang diperbarui real-time.

#### Scan Kehadiran (`/admin/kehadiran`)
Digunakan pada hari wisuda untuk mencatat kehadiran.
- **Cara kerja**: Pindai `qr_undangan` (berisi `id_undangan`) dari tiket undangan.
- **Validasi Format**: Wajib berawalan `UND_`. Jika tidak, akan ditolak (menghindari salah scan tiket lain).
- **Validasi Sesi**: Admin memilih "Sesi Aktif" (tombol bulat 1 atau 2). Sistem menolak wisudawan yang sesinya tidak sesuai.
- **Validasi Double-scan**: Tolak jika wisudawan sudah tercatat hadir.
- **Tombol "Cache" (biru)**: Wajib diklik sebelum sesi scan dimulai.
- **Tombol "Bersihkan Cache" (merah)**: Menghapus seluruh data cache undangan dari Redis. Wajib dilakukan saat berganti ke periode baru.
- **Input NIM Manual**: Ketik NIM langsung di kolom pencarian.
- **Badge Info Bawah Tengah**: Menampilkan Sesi aktif dan jumlah data cache beserta **waktu cache terakhir diambil** (contoh: `5 data • 12:00`).
- **Layout Dua Kolom (Desktop)**: Tampilan terbagi:
  - **Kolom Kiri (Kamera)**: Menggunakan rasio *portrait* (`aspectRatio: 0.75`) secara default. *qrbox* (kotak scan) beradaptasi dinamis lebih lebar (`85%`) di layar mobile dengan `min-h-[50vh]`.
  - **Kolom Kanan**: Tabel riwayat kehadiran terbaru yang diperbarui real-time.
- **Export XLSX**: Tombol **Export** di pojok kanan atas panel "Riwayat Kehadiran Terbaru" (desktop) memungkinkan admin mengunduh data kehadiran lengkap (tanpa limit) dalam format `.xlsx` dengan dua sheet:
  - *Kehadiran*: Daftar lengkap seluruh wisudawan hadir (No, NIM, Nama, Fakultas, Prodi, Sesi, Waktu Hadir).
  - *Rekap*: Rekapitulasi jumlah kehadiran per Fakultas & Prodi beserta subtotal per Fakultas dan grand total.

#### Arsitektur Teknis Scan

[Admin klik "Ambil Cache"]
       │
       └─ warmUpTogaCache() / warmUpUndanganCache()
              │
              ├─ Fetch kolom minimal dari Supabase
              └─ Simpan ke Redis via pipeline (Proses Chunking per 200 data):
                   scan:toga:[id_wisuda]     = { nim, nama, toga, waktu_toga, ... } [EX: 172800]
                   scan:undangan:[id_undangan] = { nim, nama, sesi, waktu_hadir, ... } [EX: 172800]
                   scan:meta:toga / scan:meta:undangan = { cached_at, total, periode } [EX: 172800]

[Admin Aktifkan Kamera] → Mulai html5-qrcode (Delay 500ms mencegah React Strict Mode hardware-lock)

[Admin scan QR] → POST /api/scan/toga atau /api/scan/undangan
       │
       ├─ redis.get(scan:toga:[id]) — lookup instant (< 50ms)
       ├─ Validasi: format prefix, toga ada? sesi cocok? sudah discan?
       ├─ redis.set(scan:toga:[id], { ...data, waktu_toga: now }) — atomic update
       └─ supabase.update({ waktu_toga: now }) — fire-and-forget (background)
              │
              └─ Response HTTP dikembalikan tanpa menunggu Supabase selesai

| Key Redis | TTL | Isi |
|---|---|---|
| `scan:toga:[id_wisuda]` | 2 Hari (172800 detik) | Data wisudawan untuk lookup toga |
| `scan:undangan:[id_undangan]` | 2 Hari (172800 detik) | Data wisudawan untuk lookup kehadiran |
| `scan:meta:toga` | 2 Hari (172800 detik) | `{ cached_at, total, periode }` |
| `scan:meta:undangan` | 2 Hari (172800 detik) | `{ cached_at, total, periode }` |

---

## 5. Setup Awal Admin (Wajib Dilakukan Sekali)

### Langkah 1: Jalankan SQL Migration
Buka **Supabase Dashboard → SQL Editor**, tempel dan jalankan isi file `db_migration.sql`.

> File ini membuat tabel `admin_users`, `app_settings`, dan seluruh RLS policies yang diperlukan.

### Langkah 2: Isi Service Role Key
Dari **Supabase Dashboard → Settings → API → `service_role` key**:
```
SUPABASE_SERVICE_ROLE_KEY=eyJ...dari_supabase_dashboard...
```
> ⚠️ **Jangan** commit key ini ke git.

### Langkah 3: Buat Admin Pertama via Halaman Setup
```
http://localhost:3000/setup
```
Isi **nama lengkap** dan **email Google** Anda. (Password tidak perlu diisi karena akan di-generate otomatis oleh backend).
Klik **"Buat Superadmin"**. Setelah selesai, Anda bisa langsung login dengan Google.

> ✅ Halaman `/setup` otomatis tidak bisa diakses lagi setelah admin pertama berhasil dibuat.

---

## 6. File-File Auth Admin

| File | Fungsi |
|---|---|
| `src/app/api/auth/[...nextauth]/route.ts` | Konfigurasi NextAuth API Endpoint |
| `src/lib/auth.ts` | NextAuth Options & logika validasi akun (`signIn` callback memeriksa `admin_users`) |
| `src/middleware.ts` | Proteksi rute `/admin` — validasi JWT `getToken()` (bypass: `/admin/login`, `/admin/kehadiran`, `/admin/tamu`, `/admin/toga`) |
| `src/actions/adminAuth.ts` | `loginAdmin`, `logoutAdmin`, `getAdminSession` |
| `src/actions/adminUsers.ts` | CRUD daftar admin (invite, toggle, delete, update role) |
| `src/actions/settings.ts` | `getSetting`, `updateSetting` — baca/tulis tabel `app_settings` |
| `src/actions/absensiAuth.ts` | `verifyAbsensiPassword` — validasi password + set cookie `absensi_token` (12 jam); `logoutAbsensi` — hapus cookie |
| `src/actions/togaScanAuth.ts` | `verifyTogaScanPassword` — validasi password + set cookie `toga_scan_token` (12 jam); `logoutTogaScan` — hapus cookie |

---

## 7. Server Actions

| Action File | Fungsi |
|---|---|
| `adminAuth.ts` | Autentikasi admin |
| `adminUsers.ts` | Manajemen daftar admin |
| `periode.ts` | Pengaturan periode wisuda |
| `settings.ts` | Konfigurasi sistem & feature toggles |
| `wisudawan.ts` | Data wisudawan, login (hashed password), daftar wisuda, import batch, reset password |
| `perbaikan.ts` | CRUD pengajuan perbaikan data wisudawan; invalidate cache `wisudawan:[nim]` saat status diperbarui |
| `sesi.ts` | Penetapan Sesi per Fakultas; update massal `wisudawan.sesi` & `prodi.sesi`; invalidate cache NIM massal via Redis Pipeline |
| `prodi.ts` | CRUD master data prodi; `updateProdiOrder` — batch update kolom `urutan` untuk drag-and-drop |
| `nomorUndangan.ts` | Generate nomor urut & ID undangan (format `UND_[Periode]_[Sesi]_[Urut]_[NIM]`); reset `urut`/`id_undangan`/`qr_undangan`; batch update + invalidasi Redis Pipeline massal |
| `scanCache.ts` | `warmUpTogaCache`, `warmUpUndanganCache`, `warmUpTamuCache` — pipeline Redis warm-up dari Supabase; `clearScanCache(type)` — hapus seluruh kunci cache scan dari Redis (untuk ganti periode); `getScanMeta` — baca status cache |
| `scanHistory.ts` | `getRecentScans` — fetch 20 data scan kehadiran/toga terbaru dari Supabase untuk kolom riwayat di desktop |
| `prestasiOverrides.ts` | `generatePrestasi` / `generatePrestasiProdi` (hitung ulang + reset override); `setPrestasiOverride` / `removePrestasiOverride` (override manual); `syncPrestasiAkdToDb` / `syncPrestasiProdiToDb` (batch update kolom `prestasi_akd` / `prestasi_prodi` ke Supabase) |
| `wisudawan.ts` | Termasuk `deleteWisudawan` (soft delete → status `'Dihapus'`); `restoreWisudawan` / `restoreWisudawanBulk` (pulihkan ke `'Calon Wisudawan'`); `hardDeleteWisudawan` / `hardDeleteWisudawanBulk` (hapus permanen, khusus superadmin); `cleanWisudawanPeriode(namaPeriode)` — hapus **seluruh baris** wisudawan dari tabel berdasarkan kolom `periode` (untuk bersihkan Supabase setelah arsip ke Google Sheets) |
| `tamu.ts` | CRUD data tamu VIP; `scanTamu` — catat kehadiran tamu; `clearSemuaTamu` — hapus semua data tamu (khusus superadmin & admin_institut, untuk reset periode baru) |
| `arsip.ts` | `arsipakanPeriode` — set `status_periode='Selesai'` pada seluruh wisudawan periode + simpan snapshot Total/Terdaftar ke sheet `Ringkasan Periode` via GAS; `getArsipWisudawan` / `getArsipStatistik` — data halaman Arsip; `migrasiChunkKeGSheets` / `migrasiStatistikKeGSheets` — ekspor ke Google Sheets via GAS |
| `perbaikan.ts` | CRUD pengajuan perbaikan; `arsipkanPerbaikan(namaPeriode)` — ekspor ke GAS tab Perbaikan (append) lalu hapus dari DB; `getPendingPerbaikanCount` — badge notif sidebar |
| `arsipUtils.ts` *(lib)* | Tipe `ArsipWisudawan`, konstanta `ARSIP_HEADERS` (36 kolom), dan fungsi `mapRowToColumns` — helper mapping data ke array kolom ekspor |
| `resetPassword.ts` | `requestPasswordReset` — kirim OTP via GAS; `verifyResetOtp` — validasi OTP dari Redis; `resetPasswordWithOtp` — simpan password baru (hash SHA-256); semua dengan rate limiting via Upstash |

---

## 8. API Routes Scan (Edge-Compatible)

| Route | Method | Fungsi |
|---|---|---|
| `/api/scan/toga` | POST | Lookup `id_wisuda` atau `nim` dari Redis, validasi, catat `waktu_toga` |
| `/api/scan/undangan` | POST | Lookup `id_undangan` atau `nim` dari Redis, validasi sesi, catat `waktu_hadir` |

Kedua route ini menggunakan **Next.js Route Handlers** (bukan Server Actions) untuk overhead minimal. Update ke Supabase dilakukan secara **fire-and-forget** agar response HTTP dikembalikan segera setelah Redis diperbarui.

---

## 8. Notifikasi Toast Global

Seluruh aksi admin (simpan, hapus, error validasi) menggunakan sistem **Toast Notifikasi Global** yang terpusat di `src/components/ui/Toast.tsx`.
- Posisi: **tengah layar** (bukan pojok).
- Tipe: `success` (emerald), `error` (rose), `info` (blue).
- Fitur: ikon besar, *progress bar* otomatis, tombol tutup manual, animasi spring.
- API: `const { showToast } = useToast()` — digunakan di semua Client Component.

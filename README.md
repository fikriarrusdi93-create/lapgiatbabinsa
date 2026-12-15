# SI-BABINSA — Aplikasi Absensi & Laporan Kegiatan Harian Babinsa

Aplikasi web **Mobile-First (Next.js + Tailwind CSS + Supabase Cloud)** untuk pencatatan absensi terintegrasi, laporan kegiatan harian Babinsa di lapangan, monitoring & verifikasi Admin Koramil/Danramil, serta ekspor otomatis **PDF** dan **Excel (.xlsx)** sesuai format resmi **Laporan Kegiatan Babinsa** dan **Pertelaan Kegiatan Babinsa**.

---

## Fitur Utama

1. **Multi-User (Babinsa & Admin Koramil / Danramil)**
   - **Babinsa**: Absensi otomatis saat input kegiatan harian, riwayat bulanan, edit/hapus kegiatan, cetak/ekspor laporan pribadi, dan pengaturan identitas/kop surat.
   - **Admin Koramil / Danramil**: Monitoring status absensi harian seluruh Babinsa, verifikasi laporan (**Setujui** / **Revisi dengan catatan**), serta cetak & ekspor laporan resmi untuk setiap Babinsa.

2. **Input Kegiatan Harian Cepat di Lapangan**
   - Deteksi **GPS otomatis** (`latitude, longitude`) & waktu absen (`WIB`).
   - Kamera HP langsung + **Watermark otomatis GPS, Tanggal, Jam, Satuan, & Desa Binaan** pada foto dokumentasi (dapat diaktifkan/nonaktifkan).
   - Pilihan kategori cepat (*Komsos, Wasbang, Sosialisasi, Bakti TNI, Rapat, Monitoring Wilayah*) dengan template uraian otomatis.
   - Rincian biaya operasional (kolom `KETERANGAN`) dengan **preset 1-klik** (`BBM 15.000 + Kopi 10.000 + Rokok 20.000 = 45.000` atau `BBM 45.000`) serta penambahan item kustom dengan perhitungan **Jumlah** otomatis.

3. **Output Laporan Resmi (Identik dengan Format Administrasi Babinsa)**
   - **Lembar 1 — LAPORAN KEGIATAN BABINSA**: Kop Kodim & Koramil, identitas personel/desa, tabel 5 kolom (`NO | TGL/BLN/THN | KEGIATAN | DOKUMENTASI | KETERANGAN`), foto tertanam, rincian biaya + Jumlah, dan blok tanda tangan.
   - **Lembar 2 — PERTELAAN KEGIATAN BABINSA**: Tabel 4 kolom (`NO | TGL/BLN/THN | KEGIATAN | JUMLAH RP`), baris `JUMLAH TOTAL`, dan blok tanda tangan.
   - Mendukung **Cetak / Save PDF A4 Presisi**, **Download PDF (.pdf)**, dan **Export Excel (.xlsx)** 2 sheet lengkap dengan foto tertanam dan rumus `SUM`.

---

## Cara Menjalankan di Komputer Lokal

Pastikan **Node.js (v18 atau lebih baru)** sudah terpasang.

```bash
npm install
npm run dev
```

Buka browser ke `http://localhost:3000`.

### Mode Demo (Tanpa Setup Database)
Jika file `.env.local` belum diisi kredensial Supabase, aplikasi otomatis berjalan dalam **Mode Demo Lokal** lengkap dengan akun contoh (`Serma HR. Andriyono — Ds. Cimerak`, `Sertu Dadan Permana — Ds. Cijulang`, dan `Admin Koramil / Danramil`) sehingga seluruh alur kerja, cetak PDF, dan ekspor Excel bisa langsung dicoba.

---

## Menghubungkan ke Supabase Cloud (Untuk Akses Online HP & Koramil)

1. Buat proyek gratis di [supabase.com](https://supabase.com).
2. Buka menu **SQL Editor** di dashboard Supabase, salin seluruh isi file [`supabase/schema.sql`](./supabase/schema.sql), lalu klik **Run**.
   - Script ini otomatis membuat tabel `profiles`, tabel `activities`, trigger pembuatan profil, aturan keamanan **Row Level Security (RLS)**, serta Storage bucket `dokumentasi`.
3. (Opsional untuk kemudahan pendaftaran personel) Di menu **Authentication → Providers → Email**, Anda dapat menonaktifkan *Confirm email* agar akun Babinsa baru langsung aktif setelah mendaftar.
4. Salin `.env.example` menjadi `.env.local`, lalu isi dari **Project Settings → API**:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```
5. Jalankan ulang `npm run dev` (atau deploy ke **Vercel** dan masukkan kedua variabel environment tersebut di pengaturan proyek Vercel).

> **Catatan Menjadikan Akun sebagai Admin Koramil:** Saat mendaftar di tab *Daftar Personel*, pilih peran **Admin Koramil**, atau ubah kolom `role` pada tabel `profiles` di Supabase menjadi `'admin'`.

# Sistem Logistik — STT Mandala

Modul **Logistik**: pengajuan kebutuhan barang dari unit kerja, berjalan lewat
4 tahap verifikasi/persetujuan (**MAT-001 → MAT-004**), dan begitu disetujui
penuh otomatis tercatat sebagai barang masuk di **Inventaris**.

Dibangun standalone (Next.js + Supabase), selaras secara desain & pola kode
dengan modul **Inventaris Rektorat** dan **SIMBA** yang sudah ada — kategori
barang, gaya kode dokumen, dan pola laporan+PDF sengaja disamakan supaya
ketiga aplikasi terasa satu ekosistem walau repo-nya terpisah.

## Alur Singkat

```
Pemohon buat Pengajuan (MAT-001)
        │
        ▼
Staf Logistik memverifikasi (MAT-002) ──tolak──▶ Selesai (Ditolak)
        │ setuju
        ▼
Staf Logistik memproses/cek stok (MAT-003) ──tolak──▶ Selesai (Ditolak)
        │ setuju
        ▼
Pimpinan menyetujui akhir (MAT-004) ──tolak──▶ Selesai (Ditolak)
        │ setuju
        ▼
Tercatat otomatis di Inventaris Masuk
```

> **Catatan jujur:** MAT-001 s.d MAT-004 tidak ditemukan didefinisikan secara
> rinci di berkas manapun yang di-share, jadi pemetaan tahap di atas
> (Pengajuan → Verifikasi → Pemrosesan → Persetujuan Akhir) adalah interpretasi
> paling umum dari alur pengadaan 4 tahap. Kalau dosen/kampus punya definisi
> resmi yang beda, tinggal sesuaikan label & urutan di `src/lib/types.ts`
> (`TAHAP_LABEL`, `TAHAP_PENANGGUNG_JAWAB`) — struktur database & kode sudah
> generik terhadap perubahan itu, tidak perlu bongkar logic inti.

## Stack

| Bagian | Teknologi |
|---|---|
| Framework | Next.js 16 (App Router, Server Actions) |
| Bahasa | TypeScript |
| Styling | Tailwind CSS v4 + komponen custom bergaya shadcn/ui |
| Database & Auth | Supabase (Postgres + Row Level Security + Supabase Auth) |
| PDF | @react-pdf/renderer (generate PDF asli di server, bukan print-to-PDF) |
| Grafik | Recharts |
| Hosting | Vercel |

## 1. Setup Supabase

1. Buat project baru di [supabase.com](https://supabase.com) (paket gratis cukup).
2. Buka **SQL Editor** → New query → paste seluruh isi `supabase/schema.sql` → **Run**.
   Ini bikin semua tabel, enum, trigger, RLS policy, dan data master contoh
   (kategori & unit kerja).
3. Buka **Authentication → Providers → Email**, matikan **Confirm email**
   supaya akun baru bisa langsung login tanpa verifikasi email dulu (lebih
   praktis untuk demo/sidang; boleh dinyalakan lagi kalau mau dipakai serius).
4. Buka **Project Settings → API**, salin **Project URL** dan **anon public
   key** — dipakai di langkah berikutnya.
5. *(Opsional, untuk data contoh)* Daftar 1 akun dulu lewat aplikasi
   (langkah 3 di bawah), lalu jalankan `supabase/seed-demo-data.sql` di SQL
   Editor buat dapet 3 contoh pengajuan di berbagai tahap.
6. Jadikan akun pertamamu sebagai admin lewat SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where full_name = 'Nama Kamu Saat Daftar';
   ```

## 2. Jalankan di Lokal

```bash
npm install
cp .env.example .env.local
# isi .env.local dengan Project URL & anon key dari Supabase
npm run dev
```

Buka `http://localhost:3000`, daftar akun baru lewat tab **Daftar**, lalu
jadikan admin lewat SQL seperti langkah 6 di atas supaya bisa akses **Data
Master** & **Pengguna**.

## 3. Deploy ke Vercel

1. Push folder ini ke repo GitHub baru.
2. Di [vercel.com](https://vercel.com) → **Add New Project** → import repo
   tersebut.
3. Isi **Environment Variables**: `NEXT_PUBLIC_SUPABASE_URL` dan
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (nilai yang sama seperti `.env.local`).
4. Deploy. Selesai — tidak perlu server terpisah, semuanya jalan di Vercel +
   Supabase.

### Supaya project Supabase gratis tidak auto-pause

Supabase paket gratis menjeda database kalau tidak ada aktivitas ±7 hari.
Endpoint `/api/ping` sudah disiapkan buat jaga-jaga — daftarkan URL
`https://domain-vercel-kamu.vercel.app/api/ping` di
[cron-job.org](https://cron-job.org) (gratis) supaya dipanggil tiap 3–4 hari
sekali.

## Struktur Folder

```
supabase/
  schema.sql              -- jalankan sekali di awal
  seed-demo-data.sql       -- opsional, data contoh
docs/diagrams/              -- source .puml, siap render lewat plantuml.com
  buat draft BAB III (use case, activity, sequence)
src/
  app/
    login/                 -- halaman masuk & daftar
    (dashboard)/            -- semua halaman setelah login (sidebar+topbar)
      dashboard/            -- ringkasan & antrean "perlu tindakan Anda"
      pengajuan/             -- daftar, buat baru, detail + tombol approval
      master-data/           -- kelola kategori, unit kerja, katalog barang
      laporan/                -- rekap per kategori & per unit kerja + PDF
      inventaris/             -- ledger barang yang sudah lolos MAT-004
      pengguna/                -- atur role & unit kerja (admin)
    api/
      laporan/pdf/            -- generator PDF (pengajuan/kategori/unit)
      ping/                    -- keepalive Supabase
  components/               -- UI primitives + komponen bersama (stage tracker, dst)
  lib/
    supabase/               -- client browser/server + session refresh
    types.ts                 -- semua tipe TS, cerminan skema database
    permissions.ts            -- pengecekan role di server
    pdf/                       -- layout & styling dokumen PDF
  proxy.ts                  -- gerbang autentikasi (nama baru middleware.ts di Next 16)
```

## Peran & Kewenangan

| Peran | Bisa mengajukan | Bertindak di tahap |
|---|---|---|
| Pemohon | ✅ | — (hanya bisa batalkan pengajuan sendiri) |
| Staf Logistik | ✅ | MAT-002 (Verifikasi), MAT-003 (Pemrosesan) |
| Pimpinan | ✅ | MAT-004 (Persetujuan Akhir) |
| Admin | ✅ | Semua tahap + kelola data master & pengguna |

Akun baru yang mendaftar otomatis berperan **Pemohon** dan belum terhubung
ke Unit Kerja — Admin perlu melengkapi unit kerja & (kalau perlu) menaikkan
role lewat halaman **Pengguna**.

## Yang Belum Dibangun (roadmap lanjutan)

Fondasi (skema, auth, alur MAT-001–004, laporan+PDF) sudah jalan penuh dan
sudah lolos `npm run build` tanpa error. Beberapa hal ini masih bisa
ditambahkan kalau ada waktu:

- Notifikasi email tiap perpindahan tahap (Supabase punya slot buat ini,
  tinggal pasang provider seperti Resend).
- Upload lampiran/dokumen pendukung per pengajuan (Supabase Storage sudah
  aktif di project, tinggal bikin bucket + form upload).
- Filter tanggal & pencarian teks di halaman Laporan & daftar Pengajuan.
- Edit/hapus baris barang pada pengajuan yang masih di tahap MAT-001
  (sekarang barang hanya bisa diisi saat pembuatan awal).
- Endpoint publik buat modul Inventaris Rektorat "mendengar" data
  `inventaris_masuk` secara real-time (sekarang integrasinya konseptual,
  masing-masing aplikasi tetap standalone sesuai instruksi tugas).

## Kredit Desain

Palet warna, tipografi (Space Grotesk/Inter/JetBrains Mono), dan pola token
(`bg-surface`, `text-ink-muted`, dst) disamakan dengan proyek SIMBA supaya
konsisten sebagai satu ekosistem sistem informasi STT Mandala.

-- ============================================================================
-- Migrasi 002 — Pemenuhan Sebagian, Harga Aktual, Klasifikasi Barang,
--                Pengajuan Susulan
--
-- Jalankan file ini di SQL Editor project Supabase yang SUDAH pernah
-- menjalankan schema.sql sebelumnya. Aman dijalankan sekali; kalau
-- dijalankan ulang, bagian yang sudah ada otomatis dilewati.
--
-- Fitur baru yang didukung migrasi ini:
-- 1. Tiap item pengajuan sekarang bisa dipenuhi SEBAGIAN (mis. barang stok
--    penjual cuma ada separuh) — dicatat lewat jumlah_disetujui, dengan
--    keterangan_pemenuhan buat menjelaskan alasannya secara narasi.
-- 2. Harga aktual saat pengadaan bisa beda dari estimasi katalog —
--    dicatat lewat harga_aktual (di item) & harga_satuan (dikunci di
--    Inventaris Masuk saat barang diterima).
-- 3. Barang diklasifikasi habis-pakai vs aset tetap (jenis_barang), buat
--    kebutuhan laporan rekap konsumsi.
-- 4. Kalau ada kekurangan (jumlah_disetujui < jumlah), bisa dibuatkan
--    "pengajuan susulan" otomatis yang tertaut ke pengajuan asal.
-- ============================================================================

do $$ begin
  create type public.jenis_barang as enum ('habis_pakai', 'aset_tetap');
exception when duplicate_object then null;
end $$;

alter table public.master_barang
  add column if not exists jenis_barang public.jenis_barang not null default 'habis_pakai';

alter table public.pengajuan
  add column if not exists pengajuan_induk_id uuid references public.pengajuan(id) on delete set null;

alter table public.pengajuan_item
  add column if not exists jumlah_disetujui integer,
  add column if not exists harga_aktual numeric(14, 2),
  add column if not exists keterangan_pemenuhan text;

do $$ begin
  alter table public.pengajuan_item
    add constraint jumlah_disetujui_non_negative check (jumlah_disetujui is null or jumlah_disetujui >= 0);
exception when duplicate_object then null;
end $$;

alter table public.inventaris_masuk
  add column if not exists harga_satuan numeric(14, 2);

create index if not exists pengajuan_induk_idx on public.pengajuan(pengajuan_induk_id);

-- pengajuan_item sebelumnya belum punya policy UPDATE sama sekali (cuma
-- select/insert/delete) — sekarang staf logistik & pimpinan perlu bisa
-- mengubah jumlah_disetujui/harga_aktual/keterangan_pemenuhan saat
-- memproses tiap tahap.
do $$ begin
  create policy "pengajuan_item updatable by staff"
    on public.pengajuan_item for update to authenticated
    using (public.is_staff_or_above())
    with check (public.is_staff_or_above());
exception when duplicate_object then null;
end $$;

-- Isi jumlah_disetujui buat data lama yang sudah lebih dulu ada, biar
-- konsisten (default: dianggap dipenuhi penuh sesuai permintaan awal).
update public.pengajuan_item set jumlah_disetujui = jumlah where jumlah_disetujui is null;

-- Policy insert pengajuan sebelumnya cuma izinkan pemohon_id = diri sendiri;
-- sekarang staf/pimpinan/admin juga boleh insert atas nama pemohon lain,
-- dibutuhkan buat fitur "Pengajuan Susulan" otomatis (tetap atas nama
-- pemohon asal, bukan atas nama staf yang men-trigger-nya).
drop policy if exists "pengajuan insertable by authenticated users" on public.pengajuan;
create policy "pengajuan insertable by authenticated users"
  on public.pengajuan for insert to authenticated
  with check (auth.uid() = pemohon_id or public.is_staff_or_above());

comment on column public.pengajuan_item.jumlah_disetujui is
  'Jumlah yang benar-benar dipenuhi/disetujui, bisa lebih kecil dari jumlah (diminta) kalau stok penjual terbatas.';
comment on column public.pengajuan_item.keterangan_pemenuhan is
  'Narasi penjelasan dari Staf Logistik/Pimpinan, mis. alasan pemenuhan sebagian.';

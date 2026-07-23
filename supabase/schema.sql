-- ============================================================================
-- Skema database — Sistem Logistik (Pengajuan & Persetujuan Barang)
-- Sekolah Tinggi Teknologi Mandala
--
-- Cara pakai: Supabase Dashboard project kamu > SQL Editor > New query,
-- paste seluruh isi file ini, klik Run. Aman dijalankan sekali di awal
-- pada project Supabase yang masih kosong.
--
-- Alur singkat: Pemohon bikin Pengajuan (berisi 1+ barang) -> berjalan
-- lewat 4 tahap (MAT-001 s.d MAT-004) -> begitu MAT-004 disetujui Pimpinan,
-- setiap item pengajuan otomatis dicatat sebagai barang masuk di Inventaris.
-- ============================================================================

create extension if not exists "uuid-ossp";

-- ----------------------------------------------------------------------------
-- ENUM TYPES
-- ----------------------------------------------------------------------------

create type public.user_role as enum ('admin', 'pemohon', 'staff_logistik', 'pimpinan');

create type public.tahap_pengajuan as enum ('MAT-001', 'MAT-002', 'MAT-003', 'MAT-004');

create type public.status_pengajuan as enum ('berjalan', 'disetujui', 'ditolak');

create type public.aksi_riwayat as enum ('diajukan', 'diverifikasi', 'diproses', 'disetujui', 'ditolak', 'dibatalkan');

create type public.jenis_barang as enum ('habis_pakai', 'aset_tetap');

-- ----------------------------------------------------------------------------
-- TABEL
-- ----------------------------------------------------------------------------

-- profiles: perluasan dari auth.users bawaan Supabase, nyimpen nama, role & unit kerja
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.user_role not null default 'pemohon',
  unit_kerja_id uuid,
  created_at timestamptz not null default now()
);

-- unit_kerja: unit/fakultas/bagian pemohon (dipakai buat laporan "per satuan")
create table public.unit_kerja (
  id uuid primary key default uuid_generate_v4(),
  nama text not null unique,
  kode text not null unique,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add constraint profiles_unit_kerja_fkey
  foreign key (unit_kerja_id) references public.unit_kerja(id) on delete set null;

-- kategori_barang: data master kategori, dengan kode awalan (konsisten dengan
-- pola kode di modul Inventaris & SIMBA — mis. "ELK" -> ELK-2026-0001)
create table public.kategori_barang (
  id uuid primary key default uuid_generate_v4(),
  nama text not null unique,
  kode_prefix text not null unique,
  deskripsi text,
  created_at timestamptz not null default now()
);

-- master_barang: katalog barang yang bisa diajukan (bukan stok fisik —
-- stok fisik hidup di modul Inventaris rekan tim; di sini cukup katalog +
-- estimasi harga buat kebutuhan pengajuan & laporan)
create table public.master_barang (
  id uuid primary key default uuid_generate_v4(),
  nama text not null,
  kategori_id uuid not null references public.kategori_barang(id) on delete restrict,
  satuan text not null default 'Pcs',
  jenis_barang public.jenis_barang not null default 'habis_pakai',
  harga_estimasi numeric(14, 2),
  deskripsi text,
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

-- pengajuan: header permintaan barang, 1 baris per pengajuan
create table public.pengajuan (
  id uuid primary key default uuid_generate_v4(),
  nomor_pengajuan text not null unique,
  pemohon_id uuid not null references public.profiles(id) on delete restrict,
  unit_kerja_id uuid not null references public.unit_kerja(id) on delete restrict,
  pengajuan_induk_id uuid references public.pengajuan(id) on delete set null,
  tanggal_pengajuan date not null default current_date,
  tahap_saat_ini public.tahap_pengajuan not null default 'MAT-001',
  status public.status_pengajuan not null default 'berjalan',
  perihal text not null,
  catatan_pemohon text,
  alasan_penolakan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- pengajuan_item: detail barang yang diminta dalam satu pengajuan
create table public.pengajuan_item (
  id uuid primary key default uuid_generate_v4(),
  pengajuan_id uuid not null references public.pengajuan(id) on delete cascade,
  master_barang_id uuid not null references public.master_barang(id) on delete restrict,
  jumlah integer not null check (jumlah > 0),
  jumlah_disetujui integer check (jumlah_disetujui is null or jumlah_disetujui >= 0),
  harga_aktual numeric(14, 2),
  keterangan_pemenuhan text,
  catatan text,
  created_at timestamptz not null default now()
);

comment on column public.pengajuan_item.jumlah_disetujui is
  'Jumlah yang benar-benar dipenuhi/disetujui, bisa lebih kecil dari jumlah (diminta) kalau stok penjual terbatas. NULL berarti belum diproses, dianggap = jumlah.';
comment on column public.pengajuan_item.keterangan_pemenuhan is
  'Narasi penjelasan dari Staf Logistik/Pimpinan, mis. alasan pemenuhan sebagian.';

-- riwayat_pengajuan: jejak audit tiap perpindahan tahap (siapa, kapan, catatan apa)
create table public.riwayat_pengajuan (
  id uuid primary key default uuid_generate_v4(),
  pengajuan_id uuid not null references public.pengajuan(id) on delete cascade,
  tahap public.tahap_pengajuan not null,
  aksi public.aksi_riwayat not null,
  aktor_id uuid references public.profiles(id) on delete set null,
  catatan text,
  created_at timestamptz not null default now()
);

-- inventaris_masuk: ledger barang masuk, otomatis tercatat begitu pengajuan
-- lolos MAT-004 (persetujuan akhir Pimpinan) — ini yang jadi jembatan
-- konseptual ke modul Inventaris.
create table public.inventaris_masuk (
  id uuid primary key default uuid_generate_v4(),
  pengajuan_id uuid not null references public.pengajuan(id) on delete restrict,
  pengajuan_item_id uuid not null references public.pengajuan_item(id) on delete restrict,
  master_barang_id uuid not null references public.master_barang(id) on delete restrict,
  jumlah integer not null,
  harga_satuan numeric(14, 2),
  tanggal_masuk date not null default current_date,
  created_at timestamptz not null default now()
);

comment on column public.inventaris_masuk.harga_satuan is
  'Harga per satuan yang dikunci saat barang diterima (harga_aktual kalau diisi, kalau tidak dari harga_estimasi katalog saat itu) — supaya laporan historis tidak berubah kalau harga katalog berubah belakangan.';

create index pengajuan_pemohon_idx on public.pengajuan(pemohon_id);
create index pengajuan_unit_idx on public.pengajuan(unit_kerja_id);
create index pengajuan_status_idx on public.pengajuan(status);
create index pengajuan_tahap_idx on public.pengajuan(tahap_saat_ini);
create index pengajuan_induk_idx on public.pengajuan(pengajuan_induk_id);
create index pengajuan_item_pengajuan_idx on public.pengajuan_item(pengajuan_id);
create index pengajuan_item_barang_idx on public.pengajuan_item(master_barang_id);
create index riwayat_pengajuan_idx on public.riwayat_pengajuan(pengajuan_id);
create index master_barang_kategori_idx on public.master_barang(kategori_id);
create index inventaris_masuk_barang_idx on public.inventaris_masuk(master_barang_id);
create index inventaris_masuk_tanggal_idx on public.inventaris_masuk(tanggal_masuk);

-- ----------------------------------------------------------------------------
-- TRIGGERS
-- ----------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger set_pengajuan_updated_at
before update on public.pengajuan
for each row execute function public.touch_updated_at();

-- Lapisan pertahanan tambahan di level database: RLS "pengajuan updatable by
-- staff or owner" sengaja longgar (biar staff leluasa), jadi trigger ini yang
-- memastikan pemohon (non-staff) hanya bisa membatalkan pengajuan miliknya
-- sendiri (berjalan -> ditolak), tidak bisa mengubah tahap/status lain
-- ataupun data inti pengajuan langsung lewat client.
create or replace function public.guard_pengajuan_update()
returns trigger as $$
begin
  if public.is_staff_or_above() then
    return new;
  end if;

  if old.pemohon_id <> auth.uid() then
    raise exception 'Tidak berwenang mengubah pengajuan milik pengguna lain.';
  end if;

  if new.tahap_saat_ini <> old.tahap_saat_ini
     or new.pemohon_id <> old.pemohon_id
     or new.unit_kerja_id <> old.unit_kerja_id
     or new.nomor_pengajuan <> old.nomor_pengajuan then
    raise exception 'Anda tidak berwenang mengubah tahap atau data inti pengajuan.';
  end if;

  if not (old.status = 'berjalan' and new.status = 'ditolak') then
    raise exception 'Pemohon hanya bisa membatalkan pengajuan yang masih berjalan.';
  end if;

  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger guard_pengajuan_update_trigger
before update on public.pengajuan
for each row execute function public.guard_pengajuan_update();

-- auto-bikin baris profiles begitu ada user baru daftar lewat Supabase Auth
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    'pemohon'
  );
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.unit_kerja enable row level security;
alter table public.kategori_barang enable row level security;
alter table public.master_barang enable row level security;
alter table public.pengajuan enable row level security;
alter table public.pengajuan_item enable row level security;
alter table public.riwayat_pengajuan enable row level security;
alter table public.inventaris_masuk enable row level security;

create or replace function public.current_role()
returns public.user_role as $$
  select role from public.profiles where id = auth.uid();
$$ language sql security definer stable;

create or replace function public.is_admin()
returns boolean as $$
  select public.current_role() = 'admin';
$$ language sql security definer stable;

create or replace function public.is_staff_or_above()
returns boolean as $$
  select public.current_role() in ('admin', 'staff_logistik', 'pimpinan');
$$ language sql security definer stable;

-- profiles: semua user login boleh lihat semua profil (buat nampilin nama
-- pemohon/aktor di UI), tiap orang boleh update profil sendiri, admin boleh
-- update siapa saja (ganti role, unit kerja, dsb).
create policy "profiles viewable by authenticated users"
  on public.profiles for select to authenticated using (true);
create policy "users update own profile"
  on public.profiles for update to authenticated using (auth.uid() = id);
create policy "admin update any profile"
  on public.profiles for update to authenticated using (public.is_admin());

-- data master (unit kerja, kategori, master barang): semua boleh lihat,
-- hanya admin & staff_logistik yang boleh kelola.
create policy "unit_kerja viewable by authenticated users"
  on public.unit_kerja for select to authenticated using (true);
create policy "unit_kerja writable by staff"
  on public.unit_kerja for all to authenticated
  using (public.is_staff_or_above()) with check (public.is_staff_or_above());

create policy "kategori_barang viewable by authenticated users"
  on public.kategori_barang for select to authenticated using (true);
create policy "kategori_barang writable by staff"
  on public.kategori_barang for all to authenticated
  using (public.is_staff_or_above()) with check (public.is_staff_or_above());

create policy "master_barang viewable by authenticated users"
  on public.master_barang for select to authenticated using (true);
create policy "master_barang writable by staff"
  on public.master_barang for all to authenticated
  using (public.is_staff_or_above()) with check (public.is_staff_or_above());

-- pengajuan & item: semua user login boleh lihat (transparansi status),
-- pemohon boleh bikin pengajuan baru, semua boleh update (perpindahan tahap
-- diatur lebih detail lewat Server Actions + pengecekan role di aplikasi,
-- RLS di sini jadi lapisan pertahanan kedua supaya tetap aman walau
-- dipanggil langsung).
create policy "pengajuan viewable by authenticated users"
  on public.pengajuan for select to authenticated using (true);
create policy "pengajuan insertable by authenticated users"
  on public.pengajuan for insert to authenticated
  with check (auth.uid() = pemohon_id or public.is_staff_or_above());
create policy "pengajuan updatable by staff or owner"
  on public.pengajuan for update to authenticated
  using (public.is_staff_or_above() or auth.uid() = pemohon_id);

create policy "pengajuan_item viewable by authenticated users"
  on public.pengajuan_item for select to authenticated using (true);
create policy "pengajuan_item insertable by owner or staff"
  on public.pengajuan_item for insert to authenticated
  with check (
    public.is_staff_or_above()
    or exists (select 1 from public.pengajuan where id = pengajuan_id and pemohon_id = auth.uid())
  );
create policy "pengajuan_item deletable by owner or staff"
  on public.pengajuan_item for delete to authenticated
  using (
    public.is_staff_or_above()
    or exists (select 1 from public.pengajuan where id = pengajuan_id and pemohon_id = auth.uid())
  );
create policy "pengajuan_item updatable by staff"
  on public.pengajuan_item for update to authenticated
  using (public.is_staff_or_above())
  with check (public.is_staff_or_above());

create policy "riwayat_pengajuan viewable by authenticated users"
  on public.riwayat_pengajuan for select to authenticated using (true);
create policy "riwayat_pengajuan insertable as self"
  on public.riwayat_pengajuan for insert to authenticated
  with check (aktor_id = auth.uid() or aktor_id is null);

create policy "inventaris_masuk viewable by authenticated users"
  on public.inventaris_masuk for select to authenticated using (true);
create policy "inventaris_masuk insertable by staff"
  on public.inventaris_masuk for insert to authenticated
  with check (public.is_staff_or_above());

-- ----------------------------------------------------------------------------
-- CONTOH DATA MASTER (boleh diedit/dihapus sesuai kebutuhan STT Mandala —
-- kategori sengaja disamakan dengan modul Inventaris Rektorat biar konsisten)
-- ----------------------------------------------------------------------------

insert into public.kategori_barang (nama, kode_prefix, deskripsi) values
  ('Elektronik', 'ELK', 'Komputer, laptop, printer, proyektor, dsb'),
  ('Furniture', 'FUR', 'Meja, kursi, lemari, rak'),
  ('Peralatan Lab', 'LAB', 'Alat dan mesin laboratorium'),
  ('ATK & Lainnya', 'ATK', 'Alat tulis kantor dan barang habis pakai');

insert into public.unit_kerja (nama, kode) values
  ('Rektorat', 'REK'),
  ('Bagian Umum & Sarpras', 'BUS'),
  ('Bagian Keuangan', 'BKU'),
  ('Fakultas Teknik', 'FTK'),
  ('Bagian Tata Usaha', 'BTU'),
  ('Perpustakaan', 'PPS');

insert into public.master_barang (nama, kategori_id, satuan, jenis_barang, harga_estimasi) values
  ('Kertas HVS A4 80gr', (select id from public.kategori_barang where kode_prefix = 'ATK'), 'Rim', 'habis_pakai', 55000),
  ('Tinta Printer Hitam', (select id from public.kategori_barang where kode_prefix = 'ATK'), 'Botol', 'habis_pakai', 85000),
  ('Laptop Kerja Standar', (select id from public.kategori_barang where kode_prefix = 'ELK'), 'Unit', 'aset_tetap', 8500000),
  ('Proyektor', (select id from public.kategori_barang where kode_prefix = 'ELK'), 'Unit', 'aset_tetap', 4200000),
  ('Kursi Kerja', (select id from public.kategori_barang where kode_prefix = 'FUR'), 'Unit', 'aset_tetap', 650000),
  ('Meja Kerja', (select id from public.kategori_barang where kode_prefix = 'FUR'), 'Unit', 'aset_tetap', 950000);

-- Catatan: baris di public.profiles otomatis kebuat lewat trigger di atas
-- begitu ada yang daftar lewat halaman /login. Untuk jadiin user pertama
-- sebagai admin, jalankan setelah dia daftar:
--   update public.profiles set role = 'admin' where full_name = 'Nama Kamu';

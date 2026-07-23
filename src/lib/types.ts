// Tipe data yang mencerminkan skema di supabase/schema.sql.
// Disatukan di satu file (bukan digenerate) supaya gampang dibaca & diubah
// manual, konsisten dengan pola lib/types.ts di modul Inventaris Rektorat.

export type Role = "admin" | "pemohon" | "staff_logistik" | "pimpinan";

export type Tahap = "MAT-001" | "MAT-002" | "MAT-003" | "MAT-004";

export type StatusPengajuan = "berjalan" | "disetujui" | "ditolak";

export type JenisBarang = "habis_pakai" | "aset_tetap";

export type AksiRiwayat =
  | "diajukan"
  | "diverifikasi"
  | "diproses"
  | "disetujui"
  | "ditolak"
  | "dibatalkan";

export interface Profile {
  id: string;
  full_name: string;
  role: Role;
  unit_kerja_id: string | null;
  created_at: string;
  unit_kerja?: UnitKerja | null;
}

export interface UnitKerja {
  id: string;
  nama: string;
  kode: string;
  created_at: string;
}

export interface KategoriBarang {
  id: string;
  nama: string;
  kode_prefix: string;
  deskripsi: string | null;
  created_at: string;
}

export interface MasterBarang {
  id: string;
  nama: string;
  kategori_id: string;
  satuan: string;
  jenis_barang: JenisBarang;
  harga_estimasi: number | null;
  deskripsi: string | null;
  aktif: boolean;
  created_at: string;
  kategori?: KategoriBarang | null;
}

export interface Pengajuan {
  id: string;
  nomor_pengajuan: string;
  pemohon_id: string;
  unit_kerja_id: string;
  pengajuan_induk_id: string | null;
  tanggal_pengajuan: string;
  tahap_saat_ini: Tahap;
  status: StatusPengajuan;
  perihal: string;
  catatan_pemohon: string | null;
  alasan_penolakan: string | null;
  created_at: string;
  updated_at: string;
  pemohon?: Profile | null;
  unit_kerja?: UnitKerja | null;
  items?: PengajuanItem[];
  pengajuan_induk?: { id: string; nomor_pengajuan: string } | null;
}

export interface PengajuanItem {
  id: string;
  pengajuan_id: string;
  master_barang_id: string;
  jumlah: number;
  jumlah_disetujui: number | null;
  harga_aktual: number | null;
  keterangan_pemenuhan: string | null;
  catatan: string | null;
  created_at: string;
  master_barang?: MasterBarang | null;
}

export interface RiwayatPengajuan {
  id: string;
  pengajuan_id: string;
  tahap: Tahap;
  aksi: AksiRiwayat;
  aktor_id: string | null;
  catatan: string | null;
  created_at: string;
  aktor?: Profile | null;
}

export interface InventarisMasuk {
  id: string;
  pengajuan_id: string;
  pengajuan_item_id: string;
  master_barang_id: string;
  jumlah: number;
  harga_satuan: number | null;
  tanggal_masuk: string;
  created_at: string;
  master_barang?: MasterBarang | null;
  pengajuan?: Pengajuan | null;
}

// ---------- LABEL & METADATA UNTUK UI ----------

export const JENIS_BARANG_LABEL: Record<JenisBarang, string> = {
  habis_pakai: "Habis Pakai",
  aset_tetap: "Aset Tetap",
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  pemohon: "Pemohon",
  staff_logistik: "Staf Logistik",
  pimpinan: "Pimpinan",
};

export const TAHAP_LABEL: Record<Tahap, string> = {
  "MAT-001": "Pengajuan",
  "MAT-002": "Verifikasi",
  "MAT-003": "Pemrosesan",
  "MAT-004": "Persetujuan Akhir",
};

export const TAHAP_DESKRIPSI: Record<Tahap, string> = {
  "MAT-001": "Pemohon mengajukan kebutuhan barang",
  "MAT-002": "Staf Logistik memeriksa kelengkapan & kewajaran pengajuan",
  "MAT-003": "Staf Logistik mengecek ketersediaan stok & menyiapkan pengadaan",
  "MAT-004": "Pimpinan memberi persetujuan akhir",
};

export const TAHAP_URUTAN: Tahap[] = ["MAT-001", "MAT-002", "MAT-003", "MAT-004"];

// Peran yang berhak bertindak (setuju/tolak) di tiap tahap.
export const TAHAP_PENANGGUNG_JAWAB: Record<Tahap, Role[]> = {
  "MAT-001": ["pemohon", "admin"],
  "MAT-002": ["staff_logistik", "admin"],
  "MAT-003": ["staff_logistik", "admin"],
  "MAT-004": ["pimpinan", "admin"],
};

export const STATUS_LABEL: Record<StatusPengajuan, string> = {
  berjalan: "Berjalan",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
};

export const SATUAN_UMUM = [
  "Pcs",
  "Unit",
  "Box",
  "Rim",
  "Lusin",
  "Set",
  "Paket",
  "Botol",
  "Kg",
  "Liter",
] as const;

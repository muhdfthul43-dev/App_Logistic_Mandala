"use server";

import { createClient } from "@/lib/supabase/server";

export async function getLaporanData(filters: any) {
  const supabase = await createClient();

  // Kita mulai query dari pengajuan_item lalu join ke pengajuan untuk dapat datanya
  // Karena laporan berfokus pada "barang yang sudah terbeli"
  let query = supabase
    .from("pengajuan_item")
    .select(`
      *,
      pengajuan!inner(*)
    `)
    .gt("jumlah_terbeli", 0); // HANYA barang yang sudah terbeli

  if (filters.mat && filters.mat.length > 0) {
    query = query.in("pengajuan.mat_kode", filters.mat);
  }

  if (filters.jenis_barang && filters.jenis_barang !== "semua") {
    query = query.eq("jenis_barang", filters.jenis_barang);
  }

  if (filters.status_bayar && filters.status_bayar !== "semua") {
    query = query.eq("pengajuan.status_bayar", filters.status_bayar);
  }

  if (filters.waktu === "tanggal" && filters.tgl_awal && filters.tgl_akhir) {
    query = query
      .gte("tanggal_pembelian", filters.tgl_awal)
      .lte("tanggal_pembelian", filters.tgl_akhir);
  } else if (filters.waktu === "bulan" && filters.bulan && filters.tahun) {
    const start = `${filters.tahun}-${String(filters.bulan).padStart(2, "0")}-01`;
    const end = new Date(filters.tahun, filters.bulan, 0).toISOString().split('T')[0]; // last day of month
    query = query
      .gte("tanggal_pembelian", start)
      .lte("tanggal_pembelian", end);
  } else if (filters.waktu === "tahun" && filters.tahun) {
    const start = `${filters.tahun}-01-01`;
    const end = `${filters.tahun}-12-31`;
    query = query
      .gte("tanggal_pembelian", start)
      .lte("tanggal_pembelian", end);
  }

  const { data, error } = await query.order("tanggal_pembelian", { ascending: true });

  if (error) {
    console.error(error);
    throw new Error(error.message);
  }

  return data;
}

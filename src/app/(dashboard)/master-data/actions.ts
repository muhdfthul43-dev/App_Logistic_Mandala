"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/permissions";

export type ActionResult = { error: string | null };

const STAFF_ROLES = ["admin", "staff_logistik"] as const;

export async function tambahKategori(formData: FormData): Promise<ActionResult> {
  await requireUser([...STAFF_ROLES]);
  const supabase = await createClient();

  const nama = String(formData.get("nama") || "").trim();
  const kodePrefix = String(formData.get("kode_prefix") || "").trim().toUpperCase();
  const deskripsi = String(formData.get("deskripsi") || "").trim();

  if (!nama || !kodePrefix) return { error: "Nama dan kode wajib diisi." };

  const { error } = await supabase
    .from("kategori_barang")
    .insert({ nama, kode_prefix: kodePrefix, deskripsi: deskripsi || null });

  if (error) return { error: error.message.includes("duplicate") ? "Nama/kode kategori sudah dipakai." : error.message };

  revalidatePath("/master-data");
  return { error: null };
}

export async function hapusKategori(id: string): Promise<ActionResult> {
  await requireUser([...STAFF_ROLES]);
  const supabase = await createClient();
  const { error } = await supabase.from("kategori_barang").delete().eq("id", id);
  if (error) return { error: "Gagal menghapus — kategori ini mungkin masih dipakai barang lain." };
  revalidatePath("/master-data");
  return { error: null };
}

export async function tambahUnitKerja(formData: FormData): Promise<ActionResult> {
  await requireUser([...STAFF_ROLES]);
  const supabase = await createClient();

  const nama = String(formData.get("nama") || "").trim();
  const kode = String(formData.get("kode") || "").trim().toUpperCase();

  if (!nama || !kode) return { error: "Nama dan kode wajib diisi." };

  const { error } = await supabase.from("unit_kerja").insert({ nama, kode });
  if (error) return { error: error.message.includes("duplicate") ? "Nama/kode unit kerja sudah dipakai." : error.message };

  revalidatePath("/master-data");
  return { error: null };
}

export async function hapusUnitKerja(id: string): Promise<ActionResult> {
  await requireUser([...STAFF_ROLES]);
  const supabase = await createClient();
  const { error } = await supabase.from("unit_kerja").delete().eq("id", id);
  if (error) return { error: "Gagal menghapus — unit kerja ini mungkin masih dipakai." };
  revalidatePath("/master-data");
  return { error: null };
}

export async function tambahMasterBarang(formData: FormData): Promise<ActionResult> {
  await requireUser([...STAFF_ROLES]);
  const supabase = await createClient();

  const nama = String(formData.get("nama") || "").trim();
  const kategoriId = String(formData.get("kategori_id") || "");
  const satuan = String(formData.get("satuan") || "Pcs").trim();
  const jenisBarang = String(formData.get("jenis_barang") || "habis_pakai");
  const hargaRaw = String(formData.get("harga_estimasi") || "");
  const hargaEstimasi = hargaRaw ? Number(hargaRaw) : null;

  if (!nama || !kategoriId) return { error: "Nama dan kategori wajib diisi." };

  const { error } = await supabase
    .from("master_barang")
    .insert({ nama, kategori_id: kategoriId, satuan, jenis_barang: jenisBarang, harga_estimasi: hargaEstimasi });

  if (error) return { error: error.message };

  revalidatePath("/master-data");
  revalidatePath("/pengajuan/baru");
  return { error: null };
}

export async function toggleAktifMasterBarang(id: string, aktif: boolean): Promise<ActionResult> {
  await requireUser([...STAFF_ROLES]);
  const supabase = await createClient();
  const { error } = await supabase.from("master_barang").update({ aktif }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/master-data");
  revalidatePath("/pengajuan/baru");
  return { error: null };
}

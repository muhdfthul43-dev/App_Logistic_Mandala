"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/permissions";
import { generateNomorPengajuan } from "@/lib/kode-pengajuan";
import { jumlahEfektif, hargaEfektif } from "@/lib/utils";
import { TAHAP_PENANGGUNG_JAWAB, TAHAP_URUTAN, type AksiRiwayat, type Tahap } from "@/lib/types";

export type ActionResult = { error: string | null; pengajuanId?: string };

const itemSchema = z.object({
  master_barang_id: z.string().uuid(),
  jumlah: z.number().int().positive(),
  catatan: z.string().optional(),
});

const buatPengajuanSchema = z.object({
  perihal: z.string().min(5, "Perihal minimal 5 karakter."),
  catatan_pemohon: z.string().optional(),
  items: z.array(itemSchema).min(1, "Minimal satu barang harus diajukan."),
});

const penyesuaianSchema = z.array(
  z.object({
    itemId: z.string().uuid(),
    jumlahDisetujui: z.number().int().min(0),
    keteranganPemenuhan: z.string().optional(),
    hargaAktual: z.number().min(0).optional(),
  })
);

export type PenyesuaianItem = z.infer<typeof penyesuaianSchema>[number];

// ----------------------------------------------------------------------------
// Buat pengajuan baru — siapa pun yang login boleh mengajukan (MAT-001).
// Begitu dibuat, otomatis "naik" ke MAT-002 (menunggu verifikasi).
// ----------------------------------------------------------------------------
export async function buatPengajuan(formData: FormData): Promise<ActionResult> {
  const profile = await requireUser();
  const supabase = await createClient();

  if (!profile.unit_kerja_id) {
    return { error: "Profil Anda belum punya Unit Kerja. Hubungi Admin untuk melengkapi data ini." };
  }

  let itemsRaw: unknown;
  try {
    itemsRaw = JSON.parse(String(formData.get("items") || "[]"));
  } catch {
    return { error: "Data barang tidak valid." };
  }

  const parsed = buatPengajuanSchema.safeParse({
    perihal: String(formData.get("perihal") || ""),
    catatan_pemohon: String(formData.get("catatan_pemohon") || ""),
    items: itemsRaw,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const nomorPengajuan = await generateNomorPengajuan();

  const { data: pengajuan, error: insertError } = await supabase
    .from("pengajuan")
    .insert({
      nomor_pengajuan: nomorPengajuan,
      pemohon_id: profile.id,
      unit_kerja_id: profile.unit_kerja_id,
      perihal: parsed.data.perihal,
      catatan_pemohon: parsed.data.catatan_pemohon || null,
      tahap_saat_ini: "MAT-002" satisfies Tahap,
      status: "berjalan",
    })
    .select("id")
    .single();

  if (insertError || !pengajuan) {
    return { error: "Gagal menyimpan pengajuan: " + (insertError?.message ?? "unknown error") };
  }

  const { error: itemsError } = await supabase.from("pengajuan_item").insert(
    parsed.data.items.map((item) => ({
      pengajuan_id: pengajuan.id,
      master_barang_id: item.master_barang_id,
      jumlah: item.jumlah,
      catatan: item.catatan || null,
    }))
  );

  if (itemsError) {
    return { error: "Gagal menyimpan detail barang: " + itemsError.message };
  }

  await supabase.from("riwayat_pengajuan").insert({
    pengajuan_id: pengajuan.id,
    tahap: "MAT-001",
    aksi: "diajukan" satisfies AksiRiwayat,
    aktor_id: profile.id,
    catatan: "Pengajuan dibuat dan menunggu verifikasi Staf Logistik.",
  });

  revalidatePath("/pengajuan");
  revalidatePath("/dashboard");
  return { error: null, pengajuanId: pengajuan.id };
}

// ----------------------------------------------------------------------------
// Setuju / tolak di tahap mana pun (MAT-002, MAT-003, MAT-004). Tahap &
// role penanggung jawab ditentukan otomatis dari data pengajuan saat ini —
// jadi satu fungsi ini menjalankan seluruh state machine MAT-002..004.
//
// `penyesuaian` (opsional) membawa perubahan jumlah_disetujui / harga_aktual
// / keterangan_pemenuhan per item — dipakai saat mis. stok penjual cuma
// tersedia sebagian. Diterapkan SEBELUM status/tahap berubah, supaya kalau
// ini tahap akhir (MAT-004), Inventaris Masuk mencatat jumlah yang benar.
// ----------------------------------------------------------------------------
export async function tindakanPengajuan(
  pengajuanId: string,
  aksi: "setuju" | "tolak",
  catatan: string,
  penyesuaian?: PenyesuaianItem[]
): Promise<ActionResult> {
  const profile = await requireUser();
  const supabase = await createClient();

  const { data: pengajuan, error: fetchError } = await supabase
    .from("pengajuan")
    .select("*, items:pengajuan_item(id)")
    .eq("id", pengajuanId)
    .single();

  if (fetchError || !pengajuan) {
    return { error: "Pengajuan tidak ditemukan." };
  }
  if (pengajuan.status !== "berjalan") {
    return { error: "Pengajuan ini sudah tidak berjalan (sudah disetujui/ditolak)." };
  }

  const tahapSekarang = pengajuan.tahap_saat_ini as Tahap;
  const berwenang = TAHAP_PENANGGUNG_JAWAB[tahapSekarang];
  if (!berwenang.includes(profile.role)) {
    return { error: `Hanya ${berwenang.join(" / ")} yang berwenang bertindak pada tahap ${tahapSekarang}.` };
  }

  // Terapkan penyesuaian per-item (kalau ada) — ini yang mendukung kasus
  // "stok penjual cuma separuh, sisanya menyusul".
  if (penyesuaian && penyesuaian.length > 0) {
    const parsedPenyesuaian = penyesuaianSchema.safeParse(penyesuaian);
    if (!parsedPenyesuaian.success) {
      return { error: "Data penyesuaian barang tidak valid." };
    }
    const itemIdsMilikPengajuanIni = new Set((pengajuan.items ?? []).map((i: { id: string }) => i.id));

    for (const p of parsedPenyesuaian.data) {
      if (!itemIdsMilikPengajuanIni.has(p.itemId)) continue; // abaikan id nyasar
      const { error: updateError } = await supabase
        .from("pengajuan_item")
        .update({
          jumlah_disetujui: p.jumlahDisetujui,
          keterangan_pemenuhan: p.keteranganPemenuhan?.trim() || null,
          harga_aktual: p.hargaAktual ?? null,
        })
        .eq("id", p.itemId)
        .eq("pengajuan_id", pengajuanId);

      if (updateError) {
        return { error: "Gagal menyimpan penyesuaian barang: " + updateError.message };
      }
    }
  }

  if (aksi === "tolak") {
    if (!catatan || catatan.trim().length < 3) {
      return { error: "Alasan penolakan wajib diisi (minimal 3 karakter)." };
    }
    await supabase
      .from("pengajuan")
      .update({ status: "ditolak", alasan_penolakan: catatan.trim() })
      .eq("id", pengajuanId);

    await supabase.from("riwayat_pengajuan").insert({
      pengajuan_id: pengajuanId,
      tahap: tahapSekarang,
      aksi: "ditolak" satisfies AksiRiwayat,
      aktor_id: profile.id,
      catatan: catatan.trim(),
    });

    revalidatePath(`/pengajuan/${pengajuanId}`);
    revalidatePath("/pengajuan");
    revalidatePath("/dashboard");
    return { error: null, pengajuanId };
  }

  // aksi === "setuju"
  const idxSekarang = TAHAP_URUTAN.indexOf(tahapSekarang);
  const isTahapAkhir = idxSekarang === TAHAP_URUTAN.length - 1;
  const aksiRiwayat: AksiRiwayat =
    tahapSekarang === "MAT-002" ? "diverifikasi" : tahapSekarang === "MAT-003" ? "diproses" : "disetujui";

  if (isTahapAkhir) {
    await supabase.from("pengajuan").update({ status: "disetujui" }).eq("id", pengajuanId);

    // Ambil ulang item dengan jumlah_disetujui/harga_aktual TERBARU (bukan
    // dari `pengajuan.items` di atas yang cuma berisi id, atau yang sudah
    // basi kalau ada penyesuaian barusan) supaya Inventaris Masuk selalu
    // mencatat angka yang benar-benar terealisasi.
    const { data: itemsTerbaru } = await supabase
      .from("pengajuan_item")
      .select("id, master_barang_id, jumlah, jumlah_disetujui, harga_aktual, master_barang:master_barang_id(harga_estimasi)")
      .eq("pengajuan_id", pengajuanId);

    const rows = (itemsTerbaru ?? [])
      .map((item) => {
        const jumlah = jumlahEfektif(item);
        if (jumlah <= 0) return null; // barang yang batal total tidak perlu masuk ledger
        return {
          pengajuan_id: pengajuanId,
          pengajuan_item_id: item.id,
          master_barang_id: item.master_barang_id,
          jumlah,
          harga_satuan: hargaEfektif(item as unknown as Parameters<typeof hargaEfektif>[0]),
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (rows.length > 0) {
      await supabase.from("inventaris_masuk").insert(rows);
    }
    revalidatePath("/inventaris");
  } else {
    const nextTahap = TAHAP_URUTAN[idxSekarang + 1];
    await supabase.from("pengajuan").update({ tahap_saat_ini: nextTahap }).eq("id", pengajuanId);
  }

  await supabase.from("riwayat_pengajuan").insert({
    pengajuan_id: pengajuanId,
    tahap: tahapSekarang,
    aksi: aksiRiwayat,
    aktor_id: profile.id,
    catatan: catatan?.trim() || null,
  });

  revalidatePath(`/pengajuan/${pengajuanId}`);
  revalidatePath("/pengajuan");
  revalidatePath("/dashboard");
  return { error: null, pengajuanId };
}

// ----------------------------------------------------------------------------
// Buat pengajuan susulan dari pengajuan yang sudah disetujui tapi ada
// kekurangan (jumlah_disetujui < jumlah pada salah satu barangnya) — mis.
// stok penjual waktu itu cuma separuh. Hanya berisi sisa kekurangannya,
// tertaut ke pengajuan asal lewat pengajuan_induk_id, dan tetap atas nama
// pemohon asal (siapa pun — pemohon sendiri atau staf — boleh men-trigger).
// ----------------------------------------------------------------------------
export async function buatPengajuanSusulan(pengajuanIndukId: string): Promise<ActionResult> {
  const profile = await requireUser();
  const supabase = await createClient();

  const { data: induk } = await supabase
    .from("pengajuan")
    .select("*, items:pengajuan_item(*)")
    .eq("id", pengajuanIndukId)
    .single();

  if (!induk) return { error: "Pengajuan asal tidak ditemukan." };
  if (induk.pemohon_id !== profile.id && !["admin", "staff_logistik", "pimpinan"].includes(profile.role)) {
    return { error: "Anda tidak berwenang membuat susulan dari pengajuan ini." };
  }
  if (induk.status !== "disetujui") {
    return { error: "Pengajuan susulan hanya bisa dibuat dari pengajuan yang sudah disetujui penuh prosesnya." };
  }

  type ItemInduk = { master_barang_id: string; jumlah: number; jumlah_disetujui: number | null };
  const kekurangan = ((induk.items ?? []) as ItemInduk[])
    .map((item) => ({ master_barang_id: item.master_barang_id, sisa: item.jumlah - jumlahEfektif(item) }))
    .filter((item) => item.sisa > 0);

  if (kekurangan.length === 0) {
    return { error: "Tidak ada kekurangan pada pengajuan ini — semua barang sudah dipenuhi penuh." };
  }

  const nomorPengajuan = await generateNomorPengajuan();

  const { data: pengajuanBaru, error: insertError } = await supabase
    .from("pengajuan")
    .insert({
      nomor_pengajuan: nomorPengajuan,
      pemohon_id: induk.pemohon_id,
      unit_kerja_id: induk.unit_kerja_id,
      pengajuan_induk_id: induk.id,
      perihal: `Susulan dari ${induk.nomor_pengajuan}: ${induk.perihal}`,
      catatan_pemohon: `Dibuat sebagai kelanjutan dari ${induk.nomor_pengajuan} yang belum terpenuhi seluruhnya.`,
      tahap_saat_ini: "MAT-002" satisfies Tahap,
      status: "berjalan",
    })
    .select("id")
    .single();

  if (insertError || !pengajuanBaru) {
    return { error: "Gagal membuat pengajuan susulan: " + (insertError?.message ?? "unknown error") };
  }

  const { error: itemsError } = await supabase.from("pengajuan_item").insert(
    kekurangan.map((k) => ({
      pengajuan_id: pengajuanBaru.id,
      master_barang_id: k.master_barang_id,
      jumlah: k.sisa,
    }))
  );

  if (itemsError) {
    return { error: "Gagal menyimpan detail barang susulan: " + itemsError.message };
  }

  await supabase.from("riwayat_pengajuan").insert({
    pengajuan_id: pengajuanBaru.id,
    tahap: "MAT-001",
    aksi: "diajukan" satisfies AksiRiwayat,
    aktor_id: profile.id,
    catatan: `Dibuat otomatis sebagai susulan dari ${induk.nomor_pengajuan}.`,
  });

  revalidatePath("/pengajuan");
  revalidatePath(`/pengajuan/${pengajuanIndukId}`);
  revalidatePath("/dashboard");
  return { error: null, pengajuanId: pengajuanBaru.id };
}

// ----------------------------------------------------------------------------
// Batalkan pengajuan sendiri selama masih berjalan (belum diproses siapa pun).
// ----------------------------------------------------------------------------
export async function batalkanPengajuan(pengajuanId: string): Promise<ActionResult> {
  const profile = await requireUser();
  const supabase = await createClient();

  const { data: pengajuan } = await supabase
    .from("pengajuan")
    .select("pemohon_id, status, tahap_saat_ini")
    .eq("id", pengajuanId)
    .single();

  if (!pengajuan) return { error: "Pengajuan tidak ditemukan." };
  if (pengajuan.pemohon_id !== profile.id && profile.role !== "admin") {
    return { error: "Anda hanya bisa membatalkan pengajuan milik sendiri." };
  }
  if (pengajuan.status !== "berjalan") {
    return { error: "Pengajuan yang sudah selesai tidak bisa dibatalkan." };
  }

  await supabase.from("pengajuan").update({ status: "ditolak", alasan_penolakan: "Dibatalkan oleh pemohon." }).eq("id", pengajuanId);
  await supabase.from("riwayat_pengajuan").insert({
    pengajuan_id: pengajuanId,
    tahap: pengajuan.tahap_saat_ini,
    aksi: "dibatalkan" satisfies AksiRiwayat,
    aktor_id: profile.id,
    catatan: "Dibatalkan oleh pemohon.",
  });

  revalidatePath(`/pengajuan/${pengajuanId}`);
  revalidatePath("/pengajuan");
  revalidatePath("/dashboard");
  return { error: null, pengajuanId };
}

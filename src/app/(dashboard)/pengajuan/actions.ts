"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/permissions";
import { generateNomorPengajuan } from "@/lib/kode-pengajuan";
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
// ----------------------------------------------------------------------------
export async function tindakanPengajuan(
  pengajuanId: string,
  aksi: "setuju" | "tolak",
  catatan: string
): Promise<ActionResult> {
  const profile = await requireUser();
  const supabase = await createClient();

  const { data: pengajuan, error: fetchError } = await supabase
    .from("pengajuan")
    .select("*, items:pengajuan_item(*)")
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

    const items = (pengajuan.items ?? []) as { id: string; master_barang_id: string; jumlah: number }[];
    if (items.length > 0) {
      await supabase.from("inventaris_masuk").insert(
        items.map((item) => ({
          pengajuan_id: pengajuanId,
          pengajuan_item_id: item.id,
          master_barang_id: item.master_barang_id,
          jumlah: item.jumlah,
        }))
      );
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

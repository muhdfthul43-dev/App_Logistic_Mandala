import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { PengajuanForm } from "./pengajuan-form";

export default async function PengajuanBaruPage() {
  const profile = await requireUserOrRedirect();
  const supabase = await createClient();

  const { data: masterBarang } = await supabase
    .from("master_barang")
    .select("*, kategori:kategori_id(nama, kode_prefix)")
    .eq("aktif", true)
    .order("nama");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Buat Pengajuan Baru</h1>
        <p className="text-sm text-ink-muted">
          Ini adalah tahap <span className="font-mono font-medium">MAT-001</span> — begitu dikirim,
          pengajuan akan masuk ke antrean verifikasi Staf Logistik.
        </p>
      </div>

      <PengajuanForm masterBarangList={masterBarang ?? []} unitKerjaTerisi={!!profile.unit_kerja_id} />
    </div>
  );
}

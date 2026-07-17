import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { MasterDataTabs } from "./master-data-tabs";

export default async function MasterDataPage() {
  await requireUserOrRedirect(["admin", "staff_logistik"]);
  const supabase = await createClient();

  const [{ data: kategori }, { data: unitKerja }, { data: masterBarang }] = await Promise.all([
    supabase.from("kategori_barang").select("*").order("nama"),
    supabase.from("unit_kerja").select("*").order("nama"),
    supabase.from("master_barang").select("*, kategori:kategori_id(nama)").order("nama"),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Data Master</h1>
        <p className="text-sm text-ink-muted">Kelola kategori, unit kerja, dan katalog barang yang bisa diajukan.</p>
      </div>

      <MasterDataTabs
        kategoriList={kategori ?? []}
        unitKerjaList={unitKerja ?? []}
        masterBarangList={masterBarang ?? []}
      />
    </div>
  );
}

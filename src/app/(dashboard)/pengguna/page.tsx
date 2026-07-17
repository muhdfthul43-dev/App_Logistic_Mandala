import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { PenggunaTable } from "./pengguna-table";

export default async function PenggunaPage() {
  await requireUserOrRedirect(["admin"]);
  const supabase = await createClient();

  const [{ data: profiles }, { data: unitKerjaList }] = await Promise.all([
    supabase.from("profiles").select("*, unit_kerja:unit_kerja_id(nama)").order("created_at"),
    supabase.from("unit_kerja").select("*").order("nama"),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Pengguna</h1>
        <p className="text-sm text-ink-muted">
          Atur peran & unit kerja tiap pengguna. Akun baru mendaftar sendiri lewat halaman masuk dan otomatis
          berperan Pemohon — Admin tinggal menyesuaikan di sini.
        </p>
      </div>

      <PenggunaTable profiles={profiles ?? []} unitKerjaList={unitKerjaList ?? []} />
    </div>
  );
}

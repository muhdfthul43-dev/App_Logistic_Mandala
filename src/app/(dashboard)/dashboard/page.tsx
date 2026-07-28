import { ClipboardList, ArchiveRestore, Clock, PackageOpen, Wallet, Activity } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { StatCard } from "@/components/stat-card";
import { formatRupiah } from "@/lib/utils";

export default async function DashboardPage() {
  const profile = await requireUserOrRedirect();
  const supabase = await createClient();

  // 1. Total Record
  const { count: totalRecord } = await supabase
    .from("pengajuan")
    .select("id", { count: "exact", head: true });

  // 2. Sedang Berjalan
  const { count: sedangBerjalan } = await supabase
    .from("pengajuan")
    .select("id", { count: "exact", head: true })
    .neq("mat_kode", "MAT-004");

  // 3. Selesai
  const { count: selesai } = await supabase
    .from("pengajuan")
    .select("id", { count: "exact", head: true })
    .eq("mat_kode", "MAT-004");

  // 4. Stok Parsial (Manual calculate from items)
  // 5. Nominal Sudah / Belum Dibayar
  const { data: allItems } = await supabase
    .from("pengajuan_item")
    .select("jumlah_diajukan, jumlah_terbeli, harga_satuan, pengajuan!inner(status_bayar)");

  let stokParsialCount = 0;
  let nominalSudahDibayar = 0;
  let nominalBelumDibayar = 0;

  if (allItems) {
    allItems.forEach((item: any) => {
      const d = item.jumlah_diajukan || 0;
      const t = item.jumlah_terbeli || 0;
      const harga = item.harga_satuan || 0;
      const bayar = item.pengajuan?.status_bayar;

      if (t > 0 && t < d) {
        stokParsialCount++;
      }

      if (t > 0) {
        if (bayar === "sudah_dibayar") {
          nominalSudahDibayar += (t * harga);
        } else {
          nominalBelumDibayar += (t * harga);
        }
      }
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          Halo, {profile.full_name?.split(" ")[0] || "Admin"} 👋
        </h1>
        <p className="text-sm text-ink-muted">Berikut ringkasan data Sistem Logistik saat ini.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Record" value={`${totalRecord ?? 0} dokumen`} icon={ClipboardList} tone="base" />
        <StatCard label="Sedang Berjalan" value={`${sedangBerjalan ?? 0} record`} icon={Activity} tone="warn" />
        <StatCard label="Selesai (MAT-004)" value={`${selesai ?? 0} record`} icon={CheckCircle2Icon} tone="good" />
        <StatCard label="Stok Parsial" value={`${stokParsialCount} item`} icon={PackageOpen} tone="accent" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          label="NOMINAL SUDAH DIBAYAR"
          value={formatRupiah(nominalSudahDibayar)}
          icon={Wallet}
          tone="good"
          hint="Total nominal untuk barang yang status dokumennya Sudah Dibayar"
        />
        <StatCard
          label="NOMINAL BELUM DIBAYAR"
          value={formatRupiah(nominalBelumDibayar)}
          icon={Clock}
          tone="bad"
          hint="Total nominal untuk barang yang status dokumennya Belum Dibayar"
        />
      </div>
    </div>
  );
}

// Temporary inline icon for missing import
function CheckCircle2Icon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

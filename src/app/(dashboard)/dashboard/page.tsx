import Link from "next/link";
import { ClipboardList, Wallet, CheckCircle2, XCircle, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StageTrackerMini } from "@/components/stage-tracker";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { formatRupiah, formatTanggal } from "@/lib/utils";
import type { Pengajuan, Tahap } from "@/lib/types";

function nilaiInventaris(rows: { jumlah: number; harga_satuan: number | null; master_barang: { harga_estimasi: number | null } | null }[]) {
  return rows.reduce((sum, row) => sum + row.jumlah * (row.harga_satuan ?? row.master_barang?.harga_estimasi ?? 0), 0);
}

export default async function DashboardPage() {
  const profile = await requireUserOrRedirect();
  const supabase = await createClient();

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [
    { count: aktifCount },
    { count: disetujuiBulanIni },
    { count: ditolakBulanIni },
    { data: barangMasukBulanIni },
    { data: barangMasukSemua },
  ] = await Promise.all([
    supabase.from("pengajuan").select("id", { count: "exact", head: true }).eq("status", "berjalan"),
    supabase
      .from("pengajuan")
      .select("id", { count: "exact", head: true })
      .eq("status", "disetujui")
      .gte("updated_at", startOfMonth.toISOString()),
    supabase
      .from("pengajuan")
      .select("id", { count: "exact", head: true })
      .eq("status", "ditolak")
      .gte("updated_at", startOfMonth.toISOString()),
    supabase
      .from("inventaris_masuk")
      .select("jumlah, harga_satuan, master_barang:master_barang_id(harga_estimasi)")
      .gte("tanggal_masuk", startOfMonth.toISOString().slice(0, 10)),
    supabase.from("inventaris_masuk").select("jumlah, harga_satuan, master_barang:master_barang_id(harga_estimasi)"),
  ]);

  const nilaiMasukBulanIni = nilaiInventaris(
    (barangMasukBulanIni ?? []) as unknown as Parameters<typeof nilaiInventaris>[0]
  );
  const nilaiTerealisasiKeseluruhan = nilaiInventaris(
    (barangMasukSemua ?? []) as unknown as Parameters<typeof nilaiInventaris>[0]
  );

  const isPenanggungJawab = profile.role === "staff_logistik" || profile.role === "pimpinan" || profile.role === "admin";

  let tahapFilter: Tahap[] = [];
  if (profile.role === "staff_logistik") tahapFilter = ["MAT-002", "MAT-003"];
  if (profile.role === "pimpinan") tahapFilter = ["MAT-004"];
  if (profile.role === "admin") tahapFilter = ["MAT-002", "MAT-003", "MAT-004"];

  let queueTitle = "Pengajuan Saya Terbaru";
  let queueDescription = "Status terkini dari pengajuan yang Anda buat.";
  let queueQuery = supabase
    .from("pengajuan")
    .select("*, pemohon:pemohon_id(full_name), unit_kerja:unit_kerja_id(nama)")
    .eq("pemohon_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(6);

  if (isPenanggungJawab) {
    queueTitle = "Perlu Tindakan Anda";
    queueDescription = "Pengajuan yang menunggu verifikasi/persetujuan pada tahap Anda.";
    queueQuery = supabase
      .from("pengajuan")
      .select("*, pemohon:pemohon_id(full_name), unit_kerja:unit_kerja_id(nama)")
      .eq("status", "berjalan")
      .in("tahap_saat_ini", tahapFilter)
      .order("created_at", { ascending: true })
      .limit(6);
  }

  const { data: queue } = await queueQuery;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          Halo, {profile.full_name.split(" ")[0]} 👋
        </h1>
        <p className="text-sm text-ink-muted">Berikut ringkasan aktivitas logistik hari ini.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Pengajuan Berjalan" value={aktifCount ?? 0} icon={ClipboardList} tone="accent" />
        <StatCard label="Disetujui Bulan Ini" value={disetujuiBulanIni ?? 0} icon={CheckCircle2} tone="good" />
        <StatCard label="Ditolak Bulan Ini" value={ditolakBulanIni ?? 0} icon={XCircle} tone="bad" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          label="Nominal Terealisasi Bulan Ini"
          value={formatRupiah(nilaiMasukBulanIni)}
          icon={Wallet}
          tone="warn"
          hint="Barang yang sudah masuk Inventaris bulan berjalan"
        />
        <StatCard
          label="Nominal Terealisasi Keseluruhan"
          value={formatRupiah(nilaiTerealisasiKeseluruhan)}
          icon={TrendingUp}
          tone="accent"
          hint="Total sepanjang waktu, dari semua pengajuan yang sudah disetujui"
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>{queueTitle}</CardTitle>
            <CardDescription>{queueDescription}</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/pengajuan">Lihat semua</Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {!queue || queue.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-ink-muted">Tidak ada data untuk ditampilkan saat ini.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>No. Pengajuan</TableHead>
                  <TableHead>Perihal</TableHead>
                  <TableHead>Unit Kerja</TableHead>
                  <TableHead>Tahap</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tanggal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(queue as unknown as Pengajuan[]).map((p) => (
                  <TableRow key={p.id} className="cursor-pointer">
                    <TableCell>
                      <Link href={`/pengajuan/${p.id}`} className="font-mono text-xs font-medium text-accent hover:underline">
                        {p.nomor_pengajuan}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate">{p.perihal}</TableCell>
                    <TableCell className="text-ink-muted">{p.unit_kerja?.nama ?? "-"}</TableCell>
                    <TableCell>
                      <StageTrackerMini tahapSaatIni={p.tahap_saat_ini} status={p.status} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                    </TableCell>
                    <TableCell className="text-ink-muted">{formatTanggal(p.tanggal_pengajuan)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

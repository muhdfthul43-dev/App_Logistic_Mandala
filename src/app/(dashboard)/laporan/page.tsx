import Link from "next/link";
import { FileDown, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/lib/utils";
import { LaporanChart } from "./laporan-chart";

export default async function LaporanPage() {
  await requireUserOrRedirect();
  const supabase = await createClient();

  const [{ data: kategoriList }, { data: unitList }, { data: itemRows }, { data: pengajuanRows }] = await Promise.all([
    supabase.from("kategori_barang").select("*").order("nama"),
    supabase.from("unit_kerja").select("*").order("nama"),
    supabase.from("pengajuan_item").select("jumlah, master_barang:master_barang_id(kategori_id, harga_estimasi)"),
    supabase.from("pengajuan").select("unit_kerja_id, status"),
  ]);

  const kategoriAgg = new Map<string, { jumlahItem: number; totalEstimasi: number }>();
  for (const row of itemRows ?? []) {
    const barang = row.master_barang as unknown as { kategori_id: string; harga_estimasi: number | null } | null;
    if (!barang) continue;
    const current = kategoriAgg.get(barang.kategori_id) ?? { jumlahItem: 0, totalEstimasi: 0 };
    current.jumlahItem += 1;
    current.totalEstimasi += row.jumlah * (barang.harga_estimasi ?? 0);
    kategoriAgg.set(barang.kategori_id, current);
  }

  const unitAgg = new Map<string, { total: number; disetujui: number; berjalan: number; ditolak: number }>();
  for (const row of pengajuanRows ?? []) {
    const current = unitAgg.get(row.unit_kerja_id) ?? { total: 0, disetujui: 0, berjalan: 0, ditolak: 0 };
    current.total += 1;
    if (row.status === "disetujui") current.disetujui += 1;
    if (row.status === "berjalan") current.berjalan += 1;
    if (row.status === "ditolak") current.ditolak += 1;
    unitAgg.set(row.unit_kerja_id, current);
  }

  const chartData = (kategoriList ?? []).map((k) => ({
    nama: k.kode_prefix,
    total: kategoriAgg.get(k.id)?.totalEstimasi ?? 0,
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Laporan</h1>
        <p className="text-sm text-ink-muted">
          Klik kategori atau unit kerja untuk melihat rincian lengkap & mengunduh PDF-nya.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Estimasi Nilai Pengajuan per Kategori</CardTitle>
          <CardDescription>Total estimasi seluruh pengajuan (semua status), dikelompokkan per kategori barang.</CardDescription>
        </CardHeader>
        <CardContent>
          <LaporanChart data={chartData} />
        </CardContent>
      </Card>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Per Kategori Barang</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(kategoriList ?? []).map((k) => {
            const agg = kategoriAgg.get(k.id) ?? { jumlahItem: 0, totalEstimasi: 0 };
            return (
              <Link key={k.id} href={`/laporan/kategori/${k.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardContent className="flex items-center justify-between pt-5">
                    <div>
                      <Badge variant="accent" className="mb-2">
                        {k.kode_prefix}
                      </Badge>
                      <p className="font-medium text-ink">{k.nama}</p>
                      <p className="text-sm text-ink-muted">{agg.jumlahItem} baris pengajuan</p>
                      <p className="text-sm font-medium text-ink">{formatRupiah(agg.totalEstimasi)}</p>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-ink-muted" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Per Unit Kerja</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(unitList ?? []).map((u) => {
            const agg = unitAgg.get(u.id) ?? { total: 0, disetujui: 0, berjalan: 0, ditolak: 0 };
            return (
              <Link key={u.id} href={`/laporan/unit/${u.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardContent className="flex items-center justify-between pt-5">
                    <div>
                      <Badge variant="neutral" className="mb-2">
                        {u.kode}
                      </Badge>
                      <p className="font-medium text-ink">{u.nama}</p>
                      <p className="text-sm text-ink-muted">{agg.total} pengajuan</p>
                      <p className="text-xs text-ink-muted">
                        {agg.disetujui} disetujui · {agg.berjalan} berjalan · {agg.ditolak} ditolak
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-ink-muted" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      <p className="flex items-center gap-1.5 text-xs text-ink-muted">
        <FileDown className="h-3.5 w-3.5" />
        Tombol unduh PDF tersedia di setiap halaman rincian kategori/unit kerja.
      </p>
    </div>
  );
}

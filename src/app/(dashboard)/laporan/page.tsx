import Link from "next/link";
import { FileDown, ChevronRight, Wallet, ClipboardList, PackageOpen } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { formatRupiah, formatAngka } from "@/lib/utils";
import { LaporanChart } from "./laporan-chart";

type ItemRow = { jumlah: number; master_barang: { kategori_id: string; harga_estimasi: number | null } | null };
type InventarisRow = {
  jumlah: number;
  harga_satuan: number | null;
  master_barang: { kategori_id: string; jenis_barang: string; nama: string; satuan: string; harga_estimasi: number | null } | null;
  pengajuan: { unit_kerja_id: string } | null;
};

export default async function LaporanPage() {
  await requireUserOrRedirect();
  const supabase = await createClient();

  const [{ data: kategoriList }, { data: unitList }, { data: itemRowsRaw }, { data: pengajuanRows }, { data: inventarisRowsRaw }] =
    await Promise.all([
      supabase.from("kategori_barang").select("*").order("nama"),
      supabase.from("unit_kerja").select("*").order("nama"),
      supabase.from("pengajuan_item").select("jumlah, master_barang:master_barang_id(kategori_id, harga_estimasi)"),
      supabase.from("pengajuan").select("unit_kerja_id, status"),
      supabase
        .from("inventaris_masuk")
        .select(
          "jumlah, harga_satuan, master_barang:master_barang_id(kategori_id, jenis_barang, nama, satuan, harga_estimasi), pengajuan:pengajuan_id(unit_kerja_id)"
        ),
    ]);

  const itemRows = (itemRowsRaw ?? []) as unknown as ItemRow[];
  const inventarisRows = (inventarisRowsRaw ?? []) as unknown as InventarisRow[];

  // "Diajukan" = estimasi dari SEMUA pengajuan (apapun statusnya) — gambaran demand.
  const kategoriDiajukan = new Map<string, { jumlahItem: number; total: number }>();
  for (const row of itemRows) {
    if (!row.master_barang) continue;
    const current = kategoriDiajukan.get(row.master_barang.kategori_id) ?? { jumlahItem: 0, total: 0 };
    current.jumlahItem += 1;
    current.total += row.jumlah * (row.master_barang.harga_estimasi ?? 0);
    kategoriDiajukan.set(row.master_barang.kategori_id, current);
  }

  // "Terealisasi" = nilai AKTUAL dari barang yang sudah benar-benar masuk
  // Inventaris (sudah lolos MAT-004), pakai harga yang sudah dikunci.
  const kategoriTerealisasi = new Map<string, number>();
  const unitTerealisasi = new Map<string, number>();
  const habisPakaiRekap = new Map<string, { nama: string; satuan: string; jumlah: number; nilai: number }>();
  let totalTerealisasiKeseluruhan = 0;

  for (const row of inventarisRows) {
    if (!row.master_barang) continue;
    const nilai = row.jumlah * (row.harga_satuan ?? row.master_barang.harga_estimasi ?? 0);
    totalTerealisasiKeseluruhan += nilai;

    kategoriTerealisasi.set(row.master_barang.kategori_id, (kategoriTerealisasi.get(row.master_barang.kategori_id) ?? 0) + nilai);

    if (row.pengajuan?.unit_kerja_id) {
      unitTerealisasi.set(row.pengajuan.unit_kerja_id, (unitTerealisasi.get(row.pengajuan.unit_kerja_id) ?? 0) + nilai);
    }

    if (row.master_barang.jenis_barang === "habis_pakai") {
      const key = row.master_barang.nama;
      const current = habisPakaiRekap.get(key) ?? { nama: row.master_barang.nama, satuan: row.master_barang.satuan, jumlah: 0, nilai: 0 };
      current.jumlah += row.jumlah;
      current.nilai += nilai;
      habisPakaiRekap.set(key, current);
    }
  }

  const totalDiajukanKeseluruhan = Array.from(kategoriDiajukan.values()).reduce((s, v) => s + v.total, 0);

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
    diajukan: kategoriDiajukan.get(k.id)?.total ?? 0,
    terealisasi: kategoriTerealisasi.get(k.id) ?? 0,
  }));

  const habisPakaiSorted = Array.from(habisPakaiRekap.values()).sort((a, b) => b.nilai - a.nilai);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Laporan</h1>
        <p className="text-sm text-ink-muted">
          Klik kategori atau unit kerja untuk melihat rincian lengkap & mengunduh PDF-nya.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-ink-muted">
            <ClipboardList className="h-4 w-4" />
            <p className="text-sm">Total Diajukan (estimasi)</p>
          </div>
          <p className="mt-1 font-display text-2xl font-semibold text-ink">{formatRupiah(totalDiajukanKeseluruhan)}</p>
          <p className="text-xs text-ink-muted">Semua pengajuan, apapun statusnya</p>
        </Card>
        <Card className="border-accent/30 p-5">
          <div className="flex items-center gap-2 text-accent">
            <Wallet className="h-4 w-4" />
            <p className="text-sm">Total Nominal Digunakan (Terealisasi)</p>
          </div>
          <p className="mt-1 font-display text-2xl font-semibold text-ink">{formatRupiah(totalTerealisasiKeseluruhan)}</p>
          <p className="text-xs text-ink-muted">Barang yang sudah lolos MAT-004 & masuk Inventaris</p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-ink-muted">
            <PackageOpen className="h-4 w-4" />
            <p className="text-sm">Tingkat Realisasi</p>
          </div>
          <p className="mt-1 font-display text-2xl font-semibold text-ink">
            {totalDiajukanKeseluruhan > 0 ? Math.round((totalTerealisasiKeseluruhan / totalDiajukanKeseluruhan) * 100) : 0}%
          </p>
          <p className="text-xs text-ink-muted">Terealisasi dibanding total yang diajukan</p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nilai per Kategori — Diajukan vs Terealisasi</CardTitle>
          <CardDescription>
            Batang terang = estimasi seluruh pengajuan. Batang gelap = nilai aktual yang sudah masuk Inventaris.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LaporanChart data={chartData} />
        </CardContent>
      </Card>

      {habisPakaiSorted.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Rekap Konsumsi Barang Habis Pakai</CardTitle>
            <CardDescription>
              Total barang habis-pakai yang sudah benar-benar diterima — dipakai buat memperkirakan kapan perlu
              restock berikutnya.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Barang</TableHead>
                  <TableHead>Total Diterima</TableHead>
                  <TableHead>Total Nilai</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {habisPakaiSorted.map((h) => (
                  <TableRow key={h.nama}>
                    <TableCell className="font-medium">{h.nama}</TableCell>
                    <TableCell className="text-ink-muted">
                      {formatAngka(h.jumlah)} {h.satuan}
                    </TableCell>
                    <TableCell className="text-ink-muted">{formatRupiah(h.nilai)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Per Kategori Barang</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(kategoriList ?? []).map((k) => {
            const diajukan = kategoriDiajukan.get(k.id) ?? { jumlahItem: 0, total: 0 };
            const terealisasi = kategoriTerealisasi.get(k.id) ?? 0;
            return (
              <Link key={k.id} href={`/laporan/kategori/${k.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardContent className="flex items-center justify-between pt-5">
                    <div>
                      <Badge variant="accent" className="mb-2">
                        {k.kode_prefix}
                      </Badge>
                      <p className="font-medium text-ink">{k.nama}</p>
                      <p className="text-sm text-ink-muted">{diajukan.jumlahItem} baris pengajuan</p>
                      <p className="text-sm text-ink-muted">Diajukan: {formatRupiah(diajukan.total)}</p>
                      <p className="text-sm font-medium text-ink">Terealisasi: {formatRupiah(terealisasi)}</p>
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
            const terealisasi = unitTerealisasi.get(u.id) ?? 0;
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
                      <p className="text-sm font-medium text-ink">Terealisasi: {formatRupiah(terealisasi)}</p>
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

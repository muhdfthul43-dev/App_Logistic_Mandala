import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileDown } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { StageTrackerMini } from "@/components/stage-tracker";
import { formatRupiah, formatTanggal } from "@/lib/utils";
import type { Pengajuan } from "@/lib/types";

export default async function LaporanUnitDetailPage({ params }: { params: Promise<{ unitId: string }> }) {
  await requireUserOrRedirect();
  const { unitId } = await params;
  const supabase = await createClient();

  const { data: unit } = await supabase.from("unit_kerja").select("*").eq("id", unitId).single();
  if (!unit) notFound();

  const { data: pengajuanList } = await supabase
    .from("pengajuan")
    .select("*, pemohon:pemohon_id(full_name)")
    .eq("unit_kerja_id", unitId)
    .order("tanggal_pengajuan", { ascending: false });

  const rows = (pengajuanList ?? []) as unknown as Pengajuan[];
  const disetujui = rows.filter((p) => p.status === "disetujui").length;
  const berjalan = rows.filter((p) => p.status === "berjalan").length;
  const ditolak = rows.filter((p) => p.status === "ditolak").length;

  const pengajuanIdDisetujui = rows.filter((p) => p.status === "disetujui").map((p) => p.id);
  let totalTerealisasi = 0;
  if (pengajuanIdDisetujui.length > 0) {
    const { data: inventarisRows } = await supabase
      .from("inventaris_masuk")
      .select("jumlah, harga_satuan, master_barang:master_barang_id(harga_estimasi)")
      .in("pengajuan_id", pengajuanIdDisetujui);
    totalTerealisasi = (inventarisRows ?? []).reduce(
      (s, r) => s + r.jumlah * (r.harga_satuan ?? (r.master_barang as unknown as { harga_estimasi: number | null } | null)?.harga_estimasi ?? 0),
      0
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/laporan" className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" />
          Kembali ke laporan
        </Link>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <Badge variant="neutral" className="text-sm">
              {unit.kode}
            </Badge>
            <h1 className="font-display text-2xl font-semibold text-ink">{unit.nama}</h1>
          </div>
          <Button asChild>
            <a href={`/api/laporan/pdf?jenis=unit&id=${unit.id}`} target="_blank" rel="noopener noreferrer">
              <FileDown className="h-4 w-4" />
              Unduh PDF
            </a>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-5">
          <p className="text-sm text-ink-muted">Total</p>
          <p className="font-display text-2xl font-semibold text-ink">{rows.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-ink-muted">Berjalan</p>
          <p className="font-display text-2xl font-semibold text-warn">{berjalan}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-ink-muted">Disetujui</p>
          <p className="font-display text-2xl font-semibold text-good">{disetujui}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-ink-muted">Ditolak</p>
          <p className="font-display text-2xl font-semibold text-bad">{ditolak}</p>
        </Card>
        <Card className="border-accent/30 p-5">
          <p className="text-sm text-accent">Terealisasi</p>
          <p className="font-display text-xl font-semibold text-ink">{formatRupiah(totalTerealisasi)}</p>
        </Card>
      </div>

      {rows.length === 0 ? (
        <Card className="p-10 text-center text-sm text-ink-muted">Belum ada pengajuan dari unit kerja ini.</Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>No. Pengajuan</TableHead>
              <TableHead>Perihal</TableHead>
              <TableHead>Pemohon</TableHead>
              <TableHead>Tahap</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Tanggal</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <Link href={`/pengajuan/${p.id}`} className="font-mono text-xs text-accent hover:underline">
                    {p.nomor_pengajuan}
                  </Link>
                </TableCell>
                <TableCell className="max-w-[220px] truncate">{p.perihal}</TableCell>
                <TableCell className="text-ink-muted">{p.pemohon?.full_name ?? "-"}</TableCell>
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
    </div>
  );
}

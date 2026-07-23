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
import { formatRupiah, formatTanggal, jumlahEfektif, hargaEfektif } from "@/lib/utils";

export default async function LaporanKategoriDetailPage({ params }: { params: Promise<{ kategoriId: string }> }) {
  await requireUserOrRedirect();
  const { kategoriId } = await params;
  const supabase = await createClient();

  const { data: kategori } = await supabase.from("kategori_barang").select("*").eq("id", kategoriId).single();
  if (!kategori) notFound();

  const { data: masterBarangIds } = await supabase.from("master_barang").select("id").eq("kategori_id", kategoriId);
  const barangIds = (masterBarangIds ?? []).map((b) => b.id);

  const { data: items } = await supabase
    .from("pengajuan_item")
    .select(
      "*, master_barang:master_barang_id(nama, satuan, harga_estimasi), pengajuan:pengajuan_id(id, nomor_pengajuan, status, tanggal_pengajuan, unit_kerja:unit_kerja_id(nama))"
    )
    .in("master_barang_id", barangIds.length > 0 ? barangIds : ["00000000-0000-0000-0000-000000000000"])
    .order("created_at", { ascending: false });

  const rows = items ?? [];
  const totalEstimasi = rows.reduce((s, i) => s + i.jumlah * (i.master_barang?.harga_estimasi ?? 0), 0);
  const totalTerealisasi = rows
    .filter((i) => i.pengajuan?.status === "disetujui")
    .reduce((s, i) => s + jumlahEfektif(i) * hargaEfektif(i), 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/laporan" className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" />
          Kembali ke laporan
        </Link>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <Badge variant="accent" className="text-sm">
              {kategori.kode_prefix}
            </Badge>
            <h1 className="font-display text-2xl font-semibold text-ink">{kategori.nama}</h1>
          </div>
          <Button asChild>
            <a href={`/api/laporan/pdf?jenis=kategori&id=${kategori.id}`} target="_blank" rel="noopener noreferrer">
              <FileDown className="h-4 w-4" />
              Unduh PDF
            </a>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-ink-muted">Jumlah Baris Pengajuan</p>
          <p className="font-display text-2xl font-semibold text-ink">{rows.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-ink-muted">Total Diajukan (estimasi)</p>
          <p className="font-display text-2xl font-semibold text-ink">{formatRupiah(totalEstimasi)}</p>
        </Card>
        <Card className="border-accent/30 p-5">
          <p className="text-sm text-accent">Total Terealisasi</p>
          <p className="font-display text-2xl font-semibold text-ink">{formatRupiah(totalTerealisasi)}</p>
        </Card>
      </div>

      {rows.length === 0 ? (
        <Card className="p-10 text-center text-sm text-ink-muted">Belum ada pengajuan untuk kategori ini.</Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>No. Pengajuan</TableHead>
              <TableHead>Barang</TableHead>
              <TableHead>Unit Kerja</TableHead>
              <TableHead>Diminta</TableHead>
              <TableHead>Dipenuhi</TableHead>
              <TableHead>Nilai</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Tanggal</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((item) => {
              const beda = item.pengajuan?.status === "disetujui" && jumlahEfektif(item) !== item.jumlah;
              return (
                <TableRow key={item.id}>
                  <TableCell>
                    <Link href={`/pengajuan/${item.pengajuan?.id}`} className="font-mono text-xs text-accent hover:underline">
                      {item.pengajuan?.nomor_pengajuan}
                    </Link>
                  </TableCell>
                  <TableCell className="font-medium">{item.master_barang?.nama}</TableCell>
                  <TableCell className="text-ink-muted">{item.pengajuan?.unit_kerja?.nama ?? "-"}</TableCell>
                  <TableCell className="text-ink-muted">
                    {item.jumlah} {item.master_barang?.satuan}
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1.5">
                      {item.pengajuan?.status === "disetujui" ? jumlahEfektif(item) : "-"} {item.master_barang?.satuan}
                      {beda && (
                        <Badge variant="warn" className="text-[10px]">
                          Sebagian
                        </Badge>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-ink-muted">
                    {item.pengajuan?.status === "disetujui"
                      ? formatRupiah(jumlahEfektif(item) * hargaEfektif(item))
                      : formatRupiah(item.jumlah * (item.master_barang?.harga_estimasi ?? 0))}
                  </TableCell>
                  <TableCell>{item.pengajuan && <StatusBadge status={item.pengajuan.status} />}</TableCell>
                  <TableCell className="text-ink-muted">{formatTanggal(item.pengajuan?.tanggal_pengajuan)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

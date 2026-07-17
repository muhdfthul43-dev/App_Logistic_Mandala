import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileDown } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StageTracker } from "@/components/stage-tracker";
import { StatusBadge } from "@/components/status-badge";
import { formatRupiah, formatTanggal, formatTanggalWaktu } from "@/lib/utils";
import { ROLE_LABEL, TAHAP_PENANGGUNG_JAWAB, type Pengajuan, type PengajuanItem, type RiwayatPengajuan } from "@/lib/types";
import { ApprovalActions } from "./approval-actions";
import { CancelButton } from "./cancel-button";

export default async function PengajuanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireUserOrRedirect();
  const supabase = await createClient();

  const { data: pengajuanRaw } = await supabase
    .from("pengajuan")
    .select("*, pemohon:pemohon_id(full_name), unit_kerja:unit_kerja_id(nama)")
    .eq("id", id)
    .single();

  if (!pengajuanRaw) notFound();
  const pengajuan = pengajuanRaw as unknown as Pengajuan;

  const [{ data: items }, { data: riwayat }] = await Promise.all([
    supabase
      .from("pengajuan_item")
      .select("*, master_barang:master_barang_id(nama, satuan, harga_estimasi, kategori:kategori_id(nama))")
      .eq("pengajuan_id", id),
    supabase
      .from("riwayat_pengajuan")
      .select("*, aktor:aktor_id(full_name)")
      .eq("pengajuan_id", id)
      .order("created_at", { ascending: true }),
  ]);

  const daftarItem = (items ?? []) as unknown as PengajuanItem[];
  const totalEstimasi = daftarItem.reduce(
    (sum, item) => sum + item.jumlah * (item.master_barang?.harga_estimasi ?? 0),
    0
  );

  const bolehBertindak =
    pengajuan.status === "berjalan" &&
    TAHAP_PENANGGUNG_JAWAB[pengajuan.tahap_saat_ini].includes(profile.role);

  const bolehBatalkan = pengajuan.status === "berjalan" && pengajuan.pemohon_id === profile.id;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link href="/pengajuan" className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" />
          Kembali ke daftar pengajuan
        </Link>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <p className="font-mono text-sm text-ink-muted">{pengajuan.nomor_pengajuan}</p>
            <h1 className="font-display text-2xl font-semibold text-ink">{pengajuan.perihal}</h1>
            <p className="mt-1 text-sm text-ink-muted">
              Diajukan oleh <span className="font-medium text-ink">{pengajuan.pemohon?.full_name}</span> ·{" "}
              {pengajuan.unit_kerja?.nama} · {formatTanggal(pengajuan.tanggal_pengajuan)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={pengajuan.status} />
            <Button asChild variant="outline" size="sm">
              <a href={`/api/laporan/pdf?jenis=pengajuan&id=${pengajuan.id}`} target="_blank" rel="noopener noreferrer">
                <FileDown className="h-4 w-4" />
                Unduh PDF
              </a>
            </Button>
          </div>
        </div>
      </div>

      <Card>
        <CardContent className="overflow-x-auto pt-6">
          <StageTracker tahapSaatIni={pengajuan.tahap_saat_ini} status={pengajuan.status} className="min-w-[560px]" />
        </CardContent>
      </Card>

      {pengajuan.status === "ditolak" && pengajuan.alasan_penolakan && (
        <Card className="border-bad/30 bg-bad-soft p-4">
          <p className="text-sm font-medium text-bad">Alasan penolakan</p>
          <p className="text-sm text-ink">{pengajuan.alasan_penolakan}</p>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Daftar Barang Diajukan</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Barang</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Jumlah</TableHead>
                    <TableHead>Estimasi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {daftarItem.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <p className="font-medium">{item.master_barang?.nama}</p>
                        {item.catatan && <p className="text-xs text-ink-muted">{item.catatan}</p>}
                      </TableCell>
                      <TableCell className="text-ink-muted">{item.master_barang?.kategori?.nama ?? "-"}</TableCell>
                      <TableCell>
                        {item.jumlah} {item.master_barang?.satuan}
                      </TableCell>
                      <TableCell className="text-ink-muted">
                        {formatRupiah((item.master_barang?.harga_estimasi ?? 0) * item.jumlah)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {totalEstimasi > 0 && (
                <div className="flex justify-end border-t border-border px-4 py-3">
                  <p className="text-sm">
                    <span className="text-ink-muted">Total estimasi: </span>
                    <span className="font-semibold text-ink">{formatRupiah(totalEstimasi)}</span>
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {pengajuan.catatan_pemohon && (
            <Card>
              <CardHeader>
                <CardTitle>Catatan Pemohon</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-sm text-ink">{pengajuan.catatan_pemohon}</CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Riwayat Proses</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <ol className="space-y-4 border-l border-border pl-4">
                {((riwayat ?? []) as unknown as RiwayatPengajuan[]).map((r) => (
                  <li key={r.id} className="relative">
                    <span className="absolute -left-[1.32rem] top-1 h-2.5 w-2.5 rounded-full bg-accent" />
                    <p className="text-sm font-medium text-ink">
                      {r.tahap} · {r.aksi}
                      <span className="ml-2 font-normal text-ink-muted">oleh {r.aktor?.full_name ?? "Sistem"}</span>
                    </p>
                    {r.catatan && <p className="text-sm text-ink-muted">{r.catatan}</p>}
                    <p className="text-xs text-ink-muted">{formatTanggalWaktu(r.created_at)}</p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {bolehBertindak && (
            <ApprovalActions pengajuanId={pengajuan.id} tahap={pengajuan.tahap_saat_ini} />
          )}

          <Card>
            <CardHeader>
              <CardTitle>Info Tahap</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-0 text-sm">
              <p className="text-ink-muted">Tahap saat ini</p>
              <p className="font-medium text-ink">{pengajuan.tahap_saat_ini}</p>
              <p className="mt-3 text-ink-muted">Penanggung jawab tahap ini</p>
              <p className="font-medium text-ink">
                {TAHAP_PENANGGUNG_JAWAB[pengajuan.tahap_saat_ini].map((r) => ROLE_LABEL[r]).join(" / ")}
              </p>
            </CardContent>
          </Card>

          {bolehBatalkan && <CancelButton pengajuanId={pengajuan.id} />}
        </div>
      </div>
    </div>
  );
}

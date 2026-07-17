import Link from "next/link";
import { Plus, Inbox } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StageTrackerMini } from "@/components/stage-tracker";
import { StatusBadge } from "@/components/status-badge";
import { formatTanggal } from "@/lib/utils";
import type { Pengajuan, StatusPengajuan } from "@/lib/types";

const FILTERS: { key: string; label: string; status?: StatusPengajuan }[] = [
  { key: "semua", label: "Semua" },
  { key: "berjalan", label: "Berjalan", status: "berjalan" },
  { key: "disetujui", label: "Disetujui", status: "disetujui" },
  { key: "ditolak", label: "Ditolak", status: "ditolak" },
];

export default async function PengajuanListPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const profile = await requireUserOrRedirect();
  const { status } = await searchParams;
  const activeFilter = FILTERS.find((f) => f.key === status) ?? FILTERS[0];

  const supabase = await createClient();
  let query = supabase
    .from("pengajuan")
    .select("*, pemohon:pemohon_id(full_name), unit_kerja:unit_kerja_id(nama)")
    .order("created_at", { ascending: false });

  if (profile.role === "pemohon") {
    query = query.eq("pemohon_id", profile.id);
  }
  if (activeFilter.status) {
    query = query.eq("status", activeFilter.status);
  }

  const { data: pengajuanList } = await query.limit(100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Pengajuan Barang</h1>
          <p className="text-sm text-ink-muted">
            {profile.role === "pemohon" ? "Daftar pengajuan yang Anda buat." : "Seluruh pengajuan di sistem."}
          </p>
        </div>
        <Button asChild>
          <Link href="/pengajuan/baru">
            <Plus className="h-4 w-4" />
            Buat Pengajuan
          </Link>
        </Button>
      </div>

      <div className="flex gap-2 border-b border-border">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "semua" ? "/pengajuan" : `/pengajuan?status=${f.key}`}
            className={`border-b-2 px-3 pb-3 text-sm font-medium transition-colors ${
              activeFilter.key === f.key
                ? "border-accent text-accent"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {!pengajuanList || pengajuanList.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <Inbox className="h-10 w-10 text-ink-muted" />
          <div>
            <p className="font-medium text-ink">Belum ada pengajuan</p>
            <p className="text-sm text-ink-muted">Pengajuan yang cocok dengan filter ini belum ada.</p>
          </div>
        </Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>No. Pengajuan</TableHead>
              <TableHead>Perihal</TableHead>
              <TableHead>Pemohon</TableHead>
              <TableHead>Unit Kerja</TableHead>
              <TableHead>Tahap</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Tanggal</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(pengajuanList as unknown as Pengajuan[]).map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <Link href={`/pengajuan/${p.id}`} className="font-mono text-xs font-medium text-accent hover:underline">
                    {p.nomor_pengajuan}
                  </Link>
                </TableCell>
                <TableCell className="max-w-[240px] truncate">
                  <Link href={`/pengajuan/${p.id}`} className="hover:underline">
                    {p.perihal}
                  </Link>
                </TableCell>
                <TableCell className="text-ink-muted">{p.pemohon?.full_name ?? "-"}</TableCell>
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
    </div>
  );
}

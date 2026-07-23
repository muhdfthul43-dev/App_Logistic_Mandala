import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileDown, GitBranch } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StageTracker } from "@/components/stage-tracker";
import { StatusBadge } from "@/components/status-badge";
import { formatTanggal, formatTanggalWaktu, jumlahEfektif } from "@/lib/utils";
import { ROLE_LABEL, TAHAP_PENANGGUNG_JAWAB, type Pengajuan, type PengajuanItem, type RiwayatPengajuan } from "@/lib/types";
import { PengajuanItemsPanel } from "./pengajuan-items-panel";
import { SusulanBanner } from "./susulan-banner";
import { CancelButton } from "./cancel-button";

export default async function PengajuanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireUserOrRedirect();
  const supabase = await createClient();

  const { data: pengajuanRaw } = await supabase
    .from("pengajuan")
    .select("*, pemohon:pemohon_id(full_name), unit_kerja:unit_kerja_id(nama), pengajuan_induk:pengajuan_induk_id(id, nomor_pengajuan)")
    .eq("id", id)
    .single();

  if (!pengajuanRaw) notFound();
  const pengajuan = pengajuanRaw as unknown as Pengajuan;

  const [{ data: items }, { data: riwayat }, { data: susulanList }] = await Promise.all([
    supabase
      .from("pengajuan_item")
      .select("*, master_barang:master_barang_id(nama, satuan, harga_estimasi, kategori:kategori_id(nama))")
      .eq("pengajuan_id", id),
    supabase
      .from("riwayat_pengajuan")
      .select("*, aktor:aktor_id(full_name)")
      .eq("pengajuan_id", id)
      .order("created_at", { ascending: true }),
    supabase.from("pengajuan").select("id, nomor_pengajuan").eq("pengajuan_induk_id", id),
  ]);

  const daftarItem = (items ?? []) as unknown as PengajuanItem[];

  const bolehBertindak =
    pengajuan.status === "berjalan" &&
    TAHAP_PENANGGUNG_JAWAB[pengajuan.tahap_saat_ini].includes(profile.role);

  const bolehBatalkan = pengajuan.status === "berjalan" && pengajuan.pemohon_id === profile.id;

  const jumlahKekurangan = daftarItem.filter((item) => jumlahEfektif(item) < item.jumlah).length;
  const bisaBuatSusulan =
    pengajuan.status === "disetujui" &&
    jumlahKekurangan > 0 &&
    (susulanList ?? []).length === 0 &&
    (pengajuan.pemohon_id === profile.id || ["admin", "staff_logistik", "pimpinan"].includes(profile.role));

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
            {pengajuan.pengajuan_induk && (
              <Link
                href={`/pengajuan/${pengajuan.pengajuan_induk.id}`}
                className="mt-1 inline-flex items-center gap-1.5 text-xs text-accent hover:underline"
              >
                <GitBranch className="h-3.5 w-3.5" />
                Susulan dari {pengajuan.pengajuan_induk.nomor_pengajuan}
              </Link>
            )}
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

      {bisaBuatSusulan && <SusulanBanner pengajuanId={pengajuan.id} kekuranganCount={jumlahKekurangan} />}

      {susulanList && susulanList.length > 0 && (
        <Card className="flex items-center gap-2 border-accent/30 bg-accent-soft p-4">
          <GitBranch className="h-4 w-4 shrink-0 text-accent" />
          <p className="text-sm text-ink">
            Ada pengajuan susulan:{" "}
            {susulanList.map((s, i) => (
              <span key={s.id}>
                <Link href={`/pengajuan/${s.id}`} className="font-medium text-accent hover:underline">
                  {s.nomor_pengajuan}
                </Link>
                {i < susulanList.length - 1 ? ", " : ""}
              </span>
            ))}
          </p>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <PengajuanItemsPanel
            pengajuanId={pengajuan.id}
            tahap={pengajuan.tahap_saat_ini}
            items={daftarItem}
            editable={bolehBertindak}
          />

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

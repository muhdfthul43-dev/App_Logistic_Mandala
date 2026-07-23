"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, XCircle, Loader2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatRupiah, hargaEfektif, jumlahEfektif } from "@/lib/utils";
import { TAHAP_LABEL, type PengajuanItem, type Tahap } from "@/lib/types";
import { tindakanPengajuan, type PenyesuaianItem } from "../actions";

type EditState = { jumlahDisetujui: string; keteranganPemenuhan: string; hargaAktual: string };

export function PengajuanItemsPanel({
  pengajuanId,
  tahap,
  items,
  editable,
}: {
  pengajuanId: string;
  tahap: Tahap;
  items: PengajuanItem[];
  editable: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<"idle" | "tolak">("idle");
  const [catatanTolak, setCatatanTolak] = useState("");

  const [edits, setEdits] = useState<Record<string, EditState>>(() =>
    Object.fromEntries(
      items.map((item) => [
        item.id,
        {
          jumlahDisetujui: String(jumlahEfektif(item)),
          keteranganPemenuhan: item.keterangan_pemenuhan ?? "",
          hargaAktual: item.harga_aktual != null ? String(item.harga_aktual) : "",
        },
      ])
    )
  );

  function updateEdit(itemId: string, patch: Partial<EditState>) {
    setEdits((prev) => ({ ...prev, [itemId]: { ...prev[itemId], ...patch } }));
  }

  const totalEstimasi = useMemo(
    () =>
      items.reduce((sum, item) => {
        if (!editable) return sum + jumlahEfektif(item) * hargaEfektif(item);
        const edit = edits[item.id];
        const jumlah = Number(edit?.jumlahDisetujui ?? item.jumlah) || 0;
        const harga = edit?.hargaAktual ? Number(edit.hargaAktual) : (item.master_barang?.harga_estimasi ?? 0);
        return sum + jumlah * harga;
      }, 0),
    [items, edits, editable]
  );

  function buildPenyesuaian(): PenyesuaianItem[] {
    return items.map((item) => {
      const edit = edits[item.id];
      return {
        itemId: item.id,
        jumlahDisetujui: Math.max(0, Math.floor(Number(edit?.jumlahDisetujui) || 0)),
        keteranganPemenuhan: edit?.keteranganPemenuhan || undefined,
        hargaAktual: edit?.hargaAktual ? Number(edit.hargaAktual) : undefined,
      };
    });
  }

  function validasiKeterangan(): string | null {
    for (const item of items) {
      const edit = edits[item.id];
      const jumlahBaru = Math.floor(Number(edit?.jumlahDisetujui) || 0);
      if (jumlahBaru !== item.jumlah && !edit?.keteranganPemenuhan?.trim()) {
        return `Isi kolom keterangan untuk "${item.master_barang?.nama}" — jumlah yang dipenuhi beda dari yang diminta, wajib dijelaskan.`;
      }
    }
    return null;
  }

  function handleSetuju() {
    const pesanValidasi = validasiKeterangan();
    if (pesanValidasi) {
      toast.error(pesanValidasi);
      return;
    }
    startTransition(async () => {
      const result = await tindakanPengajuan(pengajuanId, "setuju", "", buildPenyesuaian());
      if (result.error) toast.error(result.error);
      else {
        toast.success("Pengajuan disetujui pada tahap ini.");
        router.refresh();
      }
    });
  }

  function handleTolak() {
    if (catatanTolak.trim().length < 3) {
      toast.error("Alasan penolakan wajib diisi (minimal 3 karakter).");
      return;
    }
    startTransition(async () => {
      const result = await tindakanPengajuan(pengajuanId, "tolak", catatanTolak, buildPenyesuaian());
      if (result.error) toast.error(result.error);
      else {
        toast.success("Pengajuan ditolak.");
        router.refresh();
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Daftar Barang Diajukan</CardTitle>
        {editable && (
          <p className="text-sm text-ink-muted">
            Sesuaikan kolom <span className="font-medium text-ink">Dipenuhi</span> kalau jumlah yang bisa
            direalisasikan beda dari yang diminta (mis. stok penjual terbatas), lalu jelaskan di kolom Keterangan.
          </p>
        )}
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Barang</TableHead>
              <TableHead>Diminta</TableHead>
              <TableHead>{editable ? "Dipenuhi" : "Jumlah"}</TableHead>
              {editable && <TableHead className="min-w-[140px]">Harga Aktual</TableHead>}
              <TableHead className="min-w-[200px]">Keterangan</TableHead>
              {!editable && <TableHead>Estimasi</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const edit = edits[item.id];
              const beda = !editable && item.jumlah_disetujui !== null && item.jumlah_disetujui !== item.jumlah;
              return (
                <TableRow key={item.id}>
                  <TableCell>
                    <p className="font-medium">{item.master_barang?.nama}</p>
                    <p className="text-xs text-ink-muted">{item.master_barang?.kategori?.nama ?? "-"}</p>
                    {item.catatan && <p className="text-xs italic text-ink-muted">Catatan pemohon: {item.catatan}</p>}
                  </TableCell>
                  <TableCell className="text-ink-muted">
                    {item.jumlah} {item.master_barang?.satuan}
                  </TableCell>
                  <TableCell>
                    {editable ? (
                      <Input
                        type="number"
                        min={0}
                        className="w-24"
                        value={edit?.jumlahDisetujui ?? ""}
                        onChange={(e) => updateEdit(item.id, { jumlahDisetujui: e.target.value })}
                      />
                    ) : (
                      <span className="flex items-center gap-1.5">
                        {jumlahEfektif(item)} {item.master_barang?.satuan}
                        {beda && (
                          <Badge variant="warn" className="text-[10px]">
                            Sebagian
                          </Badge>
                        )}
                      </span>
                    )}
                  </TableCell>
                  {editable && (
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        placeholder={formatRupiah(item.master_barang?.harga_estimasi ?? 0)}
                        value={edit?.hargaAktual ?? ""}
                        onChange={(e) => updateEdit(item.id, { hargaAktual: e.target.value })}
                      />
                    </TableCell>
                  )}
                  <TableCell>
                    {editable ? (
                      <Input
                        placeholder="mis. stok penjual cuma separuh..."
                        value={edit?.keteranganPemenuhan ?? ""}
                        onChange={(e) => updateEdit(item.id, { keteranganPemenuhan: e.target.value })}
                      />
                    ) : (
                      <span className="text-sm text-ink-muted">{item.keterangan_pemenuhan ?? "-"}</span>
                    )}
                  </TableCell>
                  {!editable && (
                    <TableCell className="text-ink-muted">{formatRupiah(jumlahEfektif(item) * hargaEfektif(item))}</TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <div className="flex justify-end border-t border-border px-4 py-3">
          <p className="text-sm">
            <span className="text-ink-muted">Total estimasi: </span>
            <span className="font-semibold text-ink">{formatRupiah(totalEstimasi)}</span>
          </p>
        </div>

        {editable && (
          <div className="space-y-3 border-t border-border p-4">
            <p className="text-sm font-medium text-ink">
              Tindakan · {tahap} — {TAHAP_LABEL[tahap]}
            </p>

            {mode === "tolak" && (
              <div className="space-y-1.5">
                <Label htmlFor="catatan-tolak" className="text-xs">
                  Alasan penolakan
                </Label>
                <Textarea
                  id="catatan-tolak"
                  value={catatanTolak}
                  onChange={(e) => setCatatanTolak(e.target.value)}
                  placeholder="Jelaskan alasan penolakan..."
                  rows={3}
                  autoFocus
                />
              </div>
            )}

            {mode === "idle" ? (
              <div className="flex gap-2">
                <Button className="flex-1" onClick={handleSetuju} disabled={isPending}>
                  {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Setujui
                </Button>
                <Button variant="danger" className="flex-1" onClick={() => setMode("tolak")} disabled={isPending}>
                  <XCircle className="h-4 w-4" />
                  Tolak
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setMode("idle")} disabled={isPending}>
                  Batal
                </Button>
                <Button variant="danger" className="flex-1" onClick={handleTolak} disabled={isPending}>
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Kirim Penolakan
                </Button>
              </div>
            )}
            <p className="flex items-start gap-1.5 text-xs text-ink-muted">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Perubahan kolom Dipenuhi/Harga/Keterangan ikut tersimpan meski Anda memilih Tolak.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

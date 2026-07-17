"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { buatPengajuan, type ActionResult } from "../actions";
import type { MasterBarang } from "@/lib/types";

type Row = { key: string; master_barang_id: string; jumlah: string; catatan: string };

function emptyRow(): Row {
  return { key: crypto.randomUUID(), master_barang_id: "", jumlah: "1", catatan: "" };
}

export function PengajuanForm({
  masterBarangList,
  unitKerjaTerisi,
}: {
  masterBarangList: MasterBarang[];
  unitKerjaTerisi: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [clientError, setClientError] = useState<string | null>(null);

  const [state, formAction, pending] = useActionState(async (_prev: ActionResult, formData: FormData) => {
    setClientError(null);

    const items = rows
      .filter((r) => r.master_barang_id && Number(r.jumlah) > 0)
      .map((r) => ({
        master_barang_id: r.master_barang_id,
        jumlah: Number(r.jumlah),
        catatan: r.catatan || undefined,
      }));

    if (items.length === 0) {
      setClientError("Tambahkan minimal satu barang dengan jumlah valid.");
      return { error: null };
    }

    formData.set("items", JSON.stringify(items));
    const result = await buatPengajuan(formData);
    if (!result.error && result.pengajuanId) {
      router.push(`/pengajuan/${result.pengajuanId}`);
    }
    return result;
  }, { error: null } as ActionResult);

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()]);
  }

  function removeRow(key: string) {
    setRows((prev) => (prev.length === 1 ? prev : prev.filter((r) => r.key !== key)));
  }

  if (!unitKerjaTerisi) {
    return (
      <Card className="flex items-start gap-3 border-warn/30 bg-warn-soft p-5">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
        <div>
          <p className="font-medium text-ink">Unit Kerja belum diatur</p>
          <p className="text-sm text-ink-muted">
            Profil Anda belum terhubung ke Unit Kerja mana pun, jadi pengajuan belum bisa dibuat.
            Minta Admin melengkapi ini lewat halaman Pengguna.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="space-y-1.5">
            <Label htmlFor="perihal">Perihal</Label>
            <Input id="perihal" name="perihal" placeholder="mis. Kebutuhan ATK triwulan berjalan" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="catatan_pemohon">Catatan / Justifikasi (opsional)</Label>
            <Textarea
              id="catatan_pemohon"
              name="catatan_pemohon"
              placeholder="Jelaskan kebutuhan atau urgensi pengajuan ini..."
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex items-center justify-between">
            <Label>Daftar Barang</Label>
            <Button type="button" variant="outline" size="sm" onClick={addRow}>
              <Plus className="h-4 w-4" />
              Tambah Baris
            </Button>
          </div>

          <div className="space-y-3">
            {rows.map((row) => (
              <div key={row.key} className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3 sm:grid-cols-[1fr_100px_1fr_auto]">
                <div className="space-y-1">
                  <Label className="text-xs text-ink-muted">Barang</Label>
                  <Select value={row.master_barang_id} onValueChange={(v) => updateRow(row.key, { master_barang_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih barang..." />
                    </SelectTrigger>
                    <SelectContent>
                      {masterBarangList.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.nama} <span className="text-ink-muted">({b.satuan})</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-ink-muted">Jumlah</Label>
                  <Input
                    type="number"
                    min={1}
                    value={row.jumlah}
                    onChange={(e) => updateRow(row.key, { jumlah: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-ink-muted">Catatan (opsional)</Label>
                  <Input
                    value={row.catatan}
                    onChange={(e) => updateRow(row.key, { catatan: e.target.value })}
                    placeholder="mis. warna, spesifikasi"
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeRow(row.key)}
                    disabled={rows.length === 1}
                    aria-label="Hapus baris"
                  >
                    <Trash2 className="h-4 w-4 text-bad" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {(clientError || state.error) && <p className="text-sm text-bad">{clientError || state.error}</p>}

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Batal
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          Kirim Pengajuan
        </Button>
      </div>
    </form>
  );
}

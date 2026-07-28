"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Edit2, Trash2, Loader2 } from "lucide-react";
import { deleteTransaksi } from "../actions";

export function TableTransaksi({ data, mode }: { data: any[], mode: 'berjalan' | 'selesai' }) {
  const [isPending, startTransition] = useTransition();

  const handleDelete = (id: string) => {
    if (confirm("Yakin ingin menghapus transaksi ini?")) {
      startTransition(async () => {
        try {
          await deleteTransaksi(id);
        } catch (e) {
          alert("Gagal menghapus transaksi.");
        }
      });
    }
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-surface-border bg-surface shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-muted text-ink-muted">
          <tr>
            <th className="px-4 py-3 font-medium">No. Dokumen</th>
            <th className="px-4 py-3 font-medium">MAT</th>
            <th className="px-4 py-3 font-medium">Perihal</th>
            <th className="px-4 py-3 font-medium">Jml Item</th>
            <th className="px-4 py-3 font-medium">Status Item</th>
            <th className="px-4 py-3 font-medium">Total Diajukan</th>
            <th className="px-4 py-3 font-medium">Total Terbeli</th>
            <th className="px-4 py-3 font-medium">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-border">
          {data.length === 0 ? (
            <tr>
              <td colSpan={8} className="px-4 py-8 text-center text-ink-muted">
                Belum ada data transaksi.
              </td>
            </tr>
          ) : (
            data.map((row) => {
              // Calculate totals
              let tDiajukan = 0;
              let tTerbeli = 0;
              let sBelum = 0;
              let sSebagian = 0;
              let sPenuh = 0;

              row.items?.forEach((i: any) => {
                const harga = Number(i.harga_satuan) || 0;
                const d = Number(i.jumlah_diajukan) || 0;
                const t = Number(i.jumlah_terbeli) || 0;
                
                tDiajukan += d * harga;
                tTerbeli += t * harga;

                if (t === 0) sBelum++;
                else if (t > 0 && t < d) sSebagian++;
                else sPenuh++;
              });

              let statusItemBadge = <span className="rounded-full bg-bad/10 px-2 py-0.5 text-xs text-bad">🔴 Belum</span>;
              if (sSebagian > 0 || (sBelum > 0 && sPenuh > 0)) {
                statusItemBadge = <span className="rounded-full bg-warn/10 px-2 py-0.5 text-xs text-warn">🟡 Sebagian</span>;
              } else if (sPenuh > 0 && sBelum === 0 && sSebagian === 0) {
                statusItemBadge = <span className="rounded-full bg-good/10 px-2 py-0.5 text-xs text-good">🟢 Penuh</span>;
              }

              return (
                <tr key={row.id} className="hover:bg-surface-muted/50 transition-colors">
                  <td className="px-4 py-3 font-medium">{row.nomor_pengajuan}</td>
                  <td className="px-4 py-3">{row.mat_kode}</td>
                  <td className="px-4 py-3 max-w-[200px] truncate" title={row.perihal}>{row.perihal}</td>
                  <td className="px-4 py-3">{row.items?.length || 0} item</td>
                  <td className="px-4 py-3">{statusItemBadge}</td>
                  <td className="px-4 py-3">Rp {tDiajukan.toLocaleString('id-ID')}</td>
                  <td className="px-4 py-3 font-medium text-good">Rp {tTerbeli.toLocaleString('id-ID')}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Link href={`/form?id=${row.id}`} className="rounded p-1 text-ink-muted hover:bg-surface-muted hover:text-ink">
                        <Edit2 className="h-4 w-4" />
                      </Link>
                      <button 
                        onClick={() => handleDelete(row.id)}
                        disabled={isPending}
                        className="rounded p-1 text-ink-muted hover:bg-bad/10 hover:text-bad"
                      >
                        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

import Link from "next/link";
import { Boxes } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUserOrRedirect } from "@/lib/permissions";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { formatRupiah, formatTanggal } from "@/lib/utils";
import { JENIS_BARANG_LABEL, type JenisBarang } from "@/lib/types";

export default async function InventarisPage() {
  await requireUserOrRedirect();
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("inventaris_masuk")
    .select(
      "*, master_barang:master_barang_id(nama, satuan, harga_estimasi, jenis_barang, kategori:kategori_id(nama, kode_prefix)), pengajuan:pengajuan_id(nomor_pengajuan, unit_kerja:unit_kerja_id(nama))"
    )
    .order("tanggal_masuk", { ascending: false });

  const list = rows ?? [];
  const totalNilai = list.reduce((s, r) => s + r.jumlah * (r.harga_satuan ?? r.master_barang?.harga_estimasi ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Inventaris Masuk</h1>
        <p className="text-sm text-ink-muted">
          Barang yang sudah lolos persetujuan akhir (MAT-004) dan tercatat masuk ke inventaris. Harga yang
          ditampilkan adalah harga aktual saat diterima (kalau diisi), bukan estimasi katalog.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <p className="text-sm text-ink-muted">Total Barang Masuk</p>
          <p className="font-display text-2xl font-semibold text-ink">{list.length} catatan</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-ink-muted">Total Nilai</p>
          <p className="font-display text-2xl font-semibold text-ink">{formatRupiah(totalNilai)}</p>
        </Card>
      </div>

      {list.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <Boxes className="h-10 w-10 text-ink-muted" />
          <div>
            <p className="font-medium text-ink">Belum ada barang masuk</p>
            <p className="text-sm text-ink-muted">
              Barang akan otomatis tercatat di sini begitu ada pengajuan yang disetujui penuh di MAT-004.
            </p>
          </div>
        </Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Barang</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>Jenis</TableHead>
              <TableHead>Jumlah</TableHead>
              <TableHead>Asal Pengajuan</TableHead>
              <TableHead>Unit Kerja</TableHead>
              <TableHead>Nilai</TableHead>
              <TableHead>Tanggal Masuk</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.master_barang?.nama}</TableCell>
                <TableCell>
                  <Badge variant="accent">{r.master_barang?.kategori?.kode_prefix}</Badge>
                </TableCell>
                <TableCell>
                  {r.master_barang?.jenis_barang && (
                    <Badge variant={r.master_barang.jenis_barang === "aset_tetap" ? "accent" : "neutral"}>
                      {JENIS_BARANG_LABEL[r.master_barang.jenis_barang as JenisBarang]}
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  {r.jumlah} {r.master_barang?.satuan}
                </TableCell>
                <TableCell>
                  <Link href={`/pengajuan/${r.pengajuan_id}`} className="font-mono text-xs text-accent hover:underline">
                    {r.pengajuan?.nomor_pengajuan}
                  </Link>
                </TableCell>
                <TableCell className="text-ink-muted">{r.pengajuan?.unit_kerja?.nama ?? "-"}</TableCell>
                <TableCell className="text-ink-muted">
                  {formatRupiah(r.jumlah * (r.harga_satuan ?? r.master_barang?.harga_estimasi ?? 0))}
                </TableCell>
                <TableCell className="text-ink-muted">{formatTanggal(r.tanggal_masuk)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

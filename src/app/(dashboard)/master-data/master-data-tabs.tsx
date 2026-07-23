"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { formatRupiah } from "@/lib/utils";
import { SATUAN_UMUM, JENIS_BARANG_LABEL, type JenisBarang, type KategoriBarang, type MasterBarang, type UnitKerja } from "@/lib/types";
import {
  tambahKategori,
  hapusKategori,
  tambahUnitKerja,
  hapusUnitKerja,
  tambahMasterBarang,
  toggleAktifMasterBarang,
} from "./actions";

type Tab = "kategori" | "unit" | "barang";

export function MasterDataTabs({
  kategoriList,
  unitKerjaList,
  masterBarangList,
}: {
  kategoriList: KategoriBarang[];
  unitKerjaList: UnitKerja[];
  masterBarangList: MasterBarang[];
}) {
  const [tab, setTab] = useState<Tab>("kategori");

  return (
    <div className="space-y-4">
      <div className="flex gap-2 border-b border-border">
        {[
          { key: "kategori" as Tab, label: `Kategori (${kategoriList.length})` },
          { key: "unit" as Tab, label: `Unit Kerja (${unitKerjaList.length})` },
          { key: "barang" as Tab, label: `Master Barang (${masterBarangList.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`border-b-2 px-3 pb-3 text-sm font-medium transition-colors ${
              tab === t.key ? "border-accent text-accent" : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "kategori" && <KategoriTab data={kategoriList} />}
      {tab === "unit" && <UnitKerjaTab data={unitKerjaList} />}
      {tab === "barang" && <MasterBarangTab data={masterBarangList} kategoriList={kategoriList} />}
    </div>
  );
}

function KategoriTab({ data }: { data: KategoriBarang[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await tambahKategori(formData);
      if (result.error) toast.error(result.error);
      else {
        toast.success("Kategori ditambahkan.");
        router.refresh();
        (document.getElementById("form-kategori") as HTMLFormElement)?.reset();
      }
    });
  }

  function handleDelete(id: string) {
    if (!confirm("Hapus kategori ini?")) return;
    startTransition(async () => {
      const result = await hapusKategori(id);
      if (result.error) toast.error(result.error);
      else {
        toast.success("Kategori dihapus.");
        router.refresh();
      }
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardContent className="pt-5">
          <form id="form-kategori" action={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="nama-kat">Nama Kategori</Label>
              <Input id="nama-kat" name="nama" placeholder="mis. Elektronik" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kode-kat">Kode Awalan</Label>
              <Input id="kode-kat" name="kode_prefix" placeholder="mis. ELK" maxLength={5} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="desk-kat">Deskripsi (opsional)</Label>
              <Input id="desk-kat" name="deskripsi" placeholder="Keterangan singkat" />
            </div>
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Tambah Kategori
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="lg:col-span-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kode</TableHead>
              <TableHead>Nama</TableHead>
              <TableHead>Deskripsi</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((k) => (
              <TableRow key={k.id}>
                <TableCell>
                  <Badge variant="accent">{k.kode_prefix}</Badge>
                </TableCell>
                <TableCell className="font-medium">{k.nama}</TableCell>
                <TableCell className="text-ink-muted">{k.deskripsi ?? "-"}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(k.id)} disabled={isPending}>
                    <Trash2 className="h-4 w-4 text-bad" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function UnitKerjaTab({ data }: { data: UnitKerja[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await tambahUnitKerja(formData);
      if (result.error) toast.error(result.error);
      else {
        toast.success("Unit kerja ditambahkan.");
        router.refresh();
        (document.getElementById("form-unit") as HTMLFormElement)?.reset();
      }
    });
  }

  function handleDelete(id: string) {
    if (!confirm("Hapus unit kerja ini?")) return;
    startTransition(async () => {
      const result = await hapusUnitKerja(id);
      if (result.error) toast.error(result.error);
      else {
        toast.success("Unit kerja dihapus.");
        router.refresh();
      }
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardContent className="pt-5">
          <form id="form-unit" action={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="nama-unit">Nama Unit Kerja</Label>
              <Input id="nama-unit" name="nama" placeholder="mis. Fakultas Teknik" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kode-unit">Kode</Label>
              <Input id="kode-unit" name="kode" placeholder="mis. FTK" maxLength={10} required />
            </div>
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Tambah Unit Kerja
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="lg:col-span-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kode</TableHead>
              <TableHead>Nama</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((u) => (
              <TableRow key={u.id}>
                <TableCell>
                  <Badge variant="accent">{u.kode}</Badge>
                </TableCell>
                <TableCell className="font-medium">{u.nama}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(u.id)} disabled={isPending}>
                    <Trash2 className="h-4 w-4 text-bad" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function MasterBarangTab({ data, kategoriList }: { data: MasterBarang[]; kategoriList: KategoriBarang[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [kategoriId, setKategoriId] = useState("");
  const [satuan, setSatuan] = useState("Pcs");
  const [jenisBarang, setJenisBarang] = useState<JenisBarang>("habis_pakai");

  function handleSubmit(formData: FormData) {
    formData.set("kategori_id", kategoriId);
    formData.set("satuan", satuan);
    formData.set("jenis_barang", jenisBarang);
    startTransition(async () => {
      const result = await tambahMasterBarang(formData);
      if (result.error) toast.error(result.error);
      else {
        toast.success("Barang ditambahkan ke katalog.");
        router.refresh();
        (document.getElementById("form-barang") as HTMLFormElement)?.reset();
        setKategoriId("");
        setSatuan("Pcs");
        setJenisBarang("habis_pakai");
      }
    });
  }

  function handleToggle(id: string, aktif: boolean) {
    startTransition(async () => {
      const result = await toggleAktifMasterBarang(id, aktif);
      if (result.error) toast.error(result.error);
      else router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardContent className="space-y-3 pt-5">
          <form id="form-barang" action={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="nama-brg">Nama Barang</Label>
              <Input id="nama-brg" name="nama" placeholder="mis. Laptop Kerja Standar" required />
            </div>
            <div className="space-y-1.5">
              <Label>Kategori</Label>
              <Select value={kategoriId} onValueChange={setKategoriId}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih kategori..." />
                </SelectTrigger>
                <SelectContent>
                  {kategoriList.map((k) => (
                    <SelectItem key={k.id} value={k.id}>
                      {k.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Jenis Barang</Label>
              <Select value={jenisBarang} onValueChange={(v) => setJenisBarang(v as JenisBarang)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="habis_pakai">Habis Pakai (ATK, dsb — dikonsumsi)</SelectItem>
                  <SelectItem value="aset_tetap">Aset Tetap (elektronik, furnitur — dicatat individual)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>Satuan</Label>
                <Select value={satuan} onValueChange={setSatuan}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SATUAN_UMUM.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="harga-brg">Est. Harga (Rp)</Label>
                <Input id="harga-brg" name="harga_estimasi" type="number" min={0} placeholder="0" />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={isPending || !kategoriId}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Tambah ke Katalog
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="lg:col-span-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>Jenis</TableHead>
              <TableHead>Satuan</TableHead>
              <TableHead>Est. Harga</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-medium">{b.nama}</TableCell>
                <TableCell className="text-ink-muted">{b.kategori?.nama ?? "-"}</TableCell>
                <TableCell>
                  <Badge variant={b.jenis_barang === "aset_tetap" ? "accent" : "neutral"}>
                    {JENIS_BARANG_LABEL[b.jenis_barang]}
                  </Badge>
                </TableCell>
                <TableCell className="text-ink-muted">{b.satuan}</TableCell>
                <TableCell className="text-ink-muted">{formatRupiah(b.harga_estimasi)}</TableCell>
                <TableCell>
                  <button onClick={() => handleToggle(b.id, !b.aktif)} disabled={isPending}>
                    <Badge variant={b.aktif ? "good" : "neutral"}>{b.aktif ? "Aktif" : "Nonaktif"}</Badge>
                  </button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

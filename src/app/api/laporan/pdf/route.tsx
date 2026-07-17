import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/permissions";
import { PengajuanPdf } from "@/lib/pdf/pengajuan-pdf";
import { LaporanKategoriPdf } from "@/lib/pdf/laporan-kategori-pdf";
import { LaporanUnitPdf } from "@/lib/pdf/laporan-unit-pdf";
import type { Pengajuan, PengajuanItem, RiwayatPengajuan } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    await requireUser();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createClient();
  const jenis = request.nextUrl.searchParams.get("jenis");
  const id = request.nextUrl.searchParams.get("id");

  if (!jenis || !id) {
    return NextResponse.json({ error: "Parameter 'jenis' dan 'id' wajib diisi." }, { status: 400 });
  }

  if (jenis === "pengajuan") {
    const { data: pengajuan } = await supabase
      .from("pengajuan")
      .select("*, pemohon:pemohon_id(full_name), unit_kerja:unit_kerja_id(nama)")
      .eq("id", id)
      .single();

    if (!pengajuan) return NextResponse.json({ error: "Pengajuan tidak ditemukan." }, { status: 404 });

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

    const buffer = await renderToBuffer(
      <PengajuanPdf
        pengajuan={pengajuan as unknown as Pengajuan}
        items={(items ?? []) as unknown as PengajuanItem[]}
        riwayat={(riwayat ?? []) as unknown as RiwayatPengajuan[]}
      />
    );

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${pengajuan.nomor_pengajuan}.pdf"`,
      },
    });
  }

  if (jenis === "kategori") {
    const { data: kategori } = await supabase.from("kategori_barang").select("*").eq("id", id).single();
    if (!kategori) return NextResponse.json({ error: "Kategori tidak ditemukan." }, { status: 404 });

    const { data: masterBarangIds } = await supabase.from("master_barang").select("id").eq("kategori_id", id);
    const barangIds = (masterBarangIds ?? []).map((b) => b.id);

    const { data: items } = await supabase
      .from("pengajuan_item")
      .select(
        "*, master_barang:master_barang_id(nama, satuan, harga_estimasi), pengajuan:pengajuan_id(nomor_pengajuan, status, tanggal_pengajuan, unit_kerja:unit_kerja_id(nama))"
      )
      .in("master_barang_id", barangIds.length > 0 ? barangIds : ["00000000-0000-0000-0000-000000000000"]);

    const buffer = await renderToBuffer(
      <LaporanKategoriPdf
        kategori={kategori}
        items={(items ?? []) as unknown as Parameters<typeof LaporanKategoriPdf>[0]["items"]}
      />
    );

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Laporan-${kategori.kode_prefix}.pdf"`,
      },
    });
  }

  if (jenis === "unit") {
    const { data: unit } = await supabase.from("unit_kerja").select("*").eq("id", id).single();
    if (!unit) return NextResponse.json({ error: "Unit kerja tidak ditemukan." }, { status: 404 });

    const { data: pengajuanList } = await supabase
      .from("pengajuan")
      .select("*")
      .eq("unit_kerja_id", id)
      .order("tanggal_pengajuan", { ascending: false });

    const buffer = await renderToBuffer(
      <LaporanUnitPdf unit={unit} pengajuanList={(pengajuanList ?? []) as unknown as Pengajuan[]} />
    );

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Laporan-${unit.kode}.pdf"`,
      },
    });
  }

  return NextResponse.json({ error: "Jenis laporan tidak dikenal." }, { status: 400 });
}

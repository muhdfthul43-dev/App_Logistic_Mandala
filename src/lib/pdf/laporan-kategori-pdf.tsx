import { Document, Page, View, Text } from "@react-pdf/renderer";
import { pdfStyles, KopSurat, PdfFooter } from "./styles";
import { formatRupiah, formatTanggal } from "@/lib/utils";
import { STATUS_LABEL, type KategoriBarang, type PengajuanItem } from "@/lib/types";

export function LaporanKategoriPdf({
  kategori,
  items,
}: {
  kategori: KategoriBarang;
  items: (PengajuanItem & { pengajuan: { nomor_pengajuan: string; status: "berjalan" | "disetujui" | "ditolak"; tanggal_pengajuan: string; unit_kerja?: { nama: string } | null } })[];
}) {
  const totalJumlah = items.reduce((s, i) => s + i.jumlah, 0);
  const totalEstimasi = items.reduce((s, i) => s + i.jumlah * (i.master_barang?.harga_estimasi ?? 0), 0);

  return (
    <Document title={`Laporan Kategori ${kategori.nama}`}>
      <Page size="A4" style={pdfStyles.page}>
        <KopSurat title={`LAPORAN PENGAJUAN — KATEGORI ${kategori.nama.toUpperCase()}`} />

        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Kategori</Text>
          <Text style={pdfStyles.metaValue}>
            : {kategori.nama} ({kategori.kode_prefix})
          </Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Jumlah Baris</Text>
          <Text style={pdfStyles.metaValue}>: {items.length} pengajuan barang</Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Total Estimasi</Text>
          <Text style={pdfStyles.metaValue}>: {formatRupiah(totalEstimasi)}</Text>
        </View>

        <View style={[pdfStyles.table, { marginTop: 14 }]}>
          <View style={pdfStyles.tableHeaderRow}>
            <Text style={[pdfStyles.th, { width: "16%" }]}>No. Pengajuan</Text>
            <Text style={[pdfStyles.th, { width: "24%" }]}>Barang</Text>
            <Text style={[pdfStyles.th, { width: "20%" }]}>Unit Kerja</Text>
            <Text style={[pdfStyles.th, { width: "12%" }]}>Jumlah</Text>
            <Text style={[pdfStyles.th, { width: "13%" }]}>Status</Text>
            <Text style={[pdfStyles.th, { width: "15%" }]}>Tanggal</Text>
          </View>
          {items.map((item) => (
            <View key={item.id} style={pdfStyles.tableRow}>
              <Text style={[pdfStyles.td, { width: "16%" }]}>{item.pengajuan.nomor_pengajuan}</Text>
              <Text style={[pdfStyles.td, { width: "24%" }]}>{item.master_barang?.nama}</Text>
              <Text style={[pdfStyles.td, { width: "20%" }]}>{item.pengajuan.unit_kerja?.nama ?? "-"}</Text>
              <Text style={[pdfStyles.td, { width: "12%" }]}>
                {item.jumlah} {item.master_barang?.satuan}
              </Text>
              <Text style={[pdfStyles.td, { width: "13%" }]}>{STATUS_LABEL[item.pengajuan.status]}</Text>
              <Text style={[pdfStyles.td, { width: "15%" }]}>{formatTanggal(item.pengajuan.tanggal_pengajuan)}</Text>
            </View>
          ))}
          <View style={pdfStyles.tableRow}>
            <Text style={[pdfStyles.td, { width: "40%", fontFamily: "Helvetica-Bold", textAlign: "right" }]}>
              Total
            </Text>
            <Text style={[pdfStyles.td, { width: "20%", fontFamily: "Helvetica-Bold" }]}></Text>
            <Text style={[pdfStyles.td, { width: "12%", fontFamily: "Helvetica-Bold" }]}>{totalJumlah}</Text>
            <Text style={[pdfStyles.td, { width: "28%", fontFamily: "Helvetica-Bold" }]}>{formatRupiah(totalEstimasi)}</Text>
          </View>
        </View>

        <PdfFooter />
      </Page>
    </Document>
  );
}

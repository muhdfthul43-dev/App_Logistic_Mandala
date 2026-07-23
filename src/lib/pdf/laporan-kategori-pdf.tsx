import { Document, Page, View, Text } from "@react-pdf/renderer";
import { pdfStyles, KopSurat, PdfFooter } from "./styles";
import { formatRupiah, formatTanggal, jumlahEfektif, hargaEfektif } from "@/lib/utils";
import { STATUS_LABEL, type KategoriBarang, type PengajuanItem } from "@/lib/types";

export function LaporanKategoriPdf({
  kategori,
  items,
}: {
  kategori: KategoriBarang;
  items: (PengajuanItem & { pengajuan: { nomor_pengajuan: string; status: "berjalan" | "disetujui" | "ditolak"; tanggal_pengajuan: string; unit_kerja?: { nama: string } | null } })[];
}) {
  const totalDiajukan = items.reduce((s, i) => s + i.jumlah * (i.master_barang?.harga_estimasi ?? 0), 0);
  const totalTerealisasi = items
    .filter((i) => i.pengajuan.status === "disetujui")
    .reduce((s, i) => s + jumlahEfektif(i) * hargaEfektif(i), 0);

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
          <Text style={pdfStyles.metaLabel}>Total Diajukan</Text>
          <Text style={pdfStyles.metaValue}>: {formatRupiah(totalDiajukan)} (estimasi, semua status)</Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Total Terealisasi</Text>
          <Text style={pdfStyles.metaValue}>: {formatRupiah(totalTerealisasi)} (sudah masuk Inventaris)</Text>
        </View>

        <View style={[pdfStyles.table, { marginTop: 14 }]}>
          <View style={pdfStyles.tableHeaderRow}>
            <Text style={[pdfStyles.th, { width: "15%" }]}>No. Pengajuan</Text>
            <Text style={[pdfStyles.th, { width: "21%" }]}>Barang</Text>
            <Text style={[pdfStyles.th, { width: "17%" }]}>Unit Kerja</Text>
            <Text style={[pdfStyles.th, { width: "10%" }]}>Diminta</Text>
            <Text style={[pdfStyles.th, { width: "10%" }]}>Dipenuhi</Text>
            <Text style={[pdfStyles.th, { width: "12%" }]}>Status</Text>
            <Text style={[pdfStyles.th, { width: "15%" }]}>Tanggal</Text>
          </View>
          {items.map((item) => (
            <View key={item.id} style={pdfStyles.tableRow}>
              <Text style={[pdfStyles.td, { width: "15%" }]}>{item.pengajuan.nomor_pengajuan}</Text>
              <Text style={[pdfStyles.td, { width: "21%" }]}>{item.master_barang?.nama}</Text>
              <Text style={[pdfStyles.td, { width: "17%" }]}>{item.pengajuan.unit_kerja?.nama ?? "-"}</Text>
              <Text style={[pdfStyles.td, { width: "10%" }]}>
                {item.jumlah} {item.master_barang?.satuan}
              </Text>
              <Text style={[pdfStyles.td, { width: "10%" }]}>
                {item.pengajuan.status === "disetujui" ? `${jumlahEfektif(item)} ${item.master_barang?.satuan}` : "-"}
              </Text>
              <Text style={[pdfStyles.td, { width: "12%" }]}>{STATUS_LABEL[item.pengajuan.status]}</Text>
              <Text style={[pdfStyles.td, { width: "15%" }]}>{formatTanggal(item.pengajuan.tanggal_pengajuan)}</Text>
            </View>
          ))}
          <View style={pdfStyles.tableRow}>
            <Text style={[pdfStyles.td, { width: "53%", fontFamily: "Helvetica-Bold", textAlign: "right" }]}>
              Total Terealisasi
            </Text>
            <Text style={[pdfStyles.td, { width: "47%", fontFamily: "Helvetica-Bold" }]}>{formatRupiah(totalTerealisasi)}</Text>
          </View>
        </View>

        <PdfFooter />
      </Page>
    </Document>
  );
}

import { Document, Page, View, Text } from "@react-pdf/renderer";
import { pdfStyles, KopSurat, PdfFooter } from "./styles";
import { formatRupiah, formatTanggal } from "@/lib/utils";
import { STATUS_LABEL, TAHAP_LABEL, type Pengajuan, type UnitKerja } from "@/lib/types";

export function LaporanUnitPdf({
  unit,
  pengajuanList,
  totalTerealisasi,
}: {
  unit: UnitKerja;
  pengajuanList: Pengajuan[];
  totalTerealisasi: number;
}) {
  const disetujui = pengajuanList.filter((p) => p.status === "disetujui").length;
  const ditolak = pengajuanList.filter((p) => p.status === "ditolak").length;
  const berjalan = pengajuanList.filter((p) => p.status === "berjalan").length;

  return (
    <Document title={`Laporan Unit Kerja ${unit.nama}`}>
      <Page size="A4" style={pdfStyles.page}>
        <KopSurat title={`LAPORAN PENGAJUAN — UNIT KERJA ${unit.nama.toUpperCase()}`} />

        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Unit Kerja</Text>
          <Text style={pdfStyles.metaValue}>
            : {unit.nama} ({unit.kode})
          </Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Total Pengajuan</Text>
          <Text style={pdfStyles.metaValue}>: {pengajuanList.length}</Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Rekap Status</Text>
          <Text style={pdfStyles.metaValue}>
            : {disetujui} disetujui · {berjalan} berjalan · {ditolak} ditolak
          </Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Total Terealisasi</Text>
          <Text style={pdfStyles.metaValue}>: {formatRupiah(totalTerealisasi)}</Text>
        </View>

        <View style={[pdfStyles.table, { marginTop: 14 }]}>
          <View style={pdfStyles.tableHeaderRow}>
            <Text style={[pdfStyles.th, { width: "16%" }]}>No. Pengajuan</Text>
            <Text style={[pdfStyles.th, { width: "32%" }]}>Perihal</Text>
            <Text style={[pdfStyles.th, { width: "22%" }]}>Tahap</Text>
            <Text style={[pdfStyles.th, { width: "15%" }]}>Status</Text>
            <Text style={[pdfStyles.th, { width: "15%" }]}>Tanggal</Text>
          </View>
          {pengajuanList.map((p) => (
            <View key={p.id} style={pdfStyles.tableRow}>
              <Text style={[pdfStyles.td, { width: "16%" }]}>{p.nomor_pengajuan}</Text>
              <Text style={[pdfStyles.td, { width: "32%" }]}>{p.perihal}</Text>
              <Text style={[pdfStyles.td, { width: "22%" }]}>
                {p.tahap_saat_ini} — {TAHAP_LABEL[p.tahap_saat_ini]}
              </Text>
              <Text style={[pdfStyles.td, { width: "15%" }]}>{STATUS_LABEL[p.status]}</Text>
              <Text style={[pdfStyles.td, { width: "15%" }]}>{formatTanggal(p.tanggal_pengajuan)}</Text>
            </View>
          ))}
        </View>

        <PdfFooter />
      </Page>
    </Document>
  );
}

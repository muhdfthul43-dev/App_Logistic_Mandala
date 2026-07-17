import { Document, Page, View, Text } from "@react-pdf/renderer";
import { pdfStyles, KopSurat, PdfFooter } from "./styles";
import { formatRupiah, formatTanggal, formatTanggalWaktu } from "@/lib/utils";
import { TAHAP_LABEL, type Pengajuan, type PengajuanItem, type RiwayatPengajuan } from "@/lib/types";

export function PengajuanPdf({
  pengajuan,
  items,
  riwayat,
}: {
  pengajuan: Pengajuan;
  items: PengajuanItem[];
  riwayat: RiwayatPengajuan[];
}) {
  const total = items.reduce((sum, i) => sum + i.jumlah * (i.master_barang?.harga_estimasi ?? 0), 0);

  return (
    <Document title={`Pengajuan ${pengajuan.nomor_pengajuan}`}>
      <Page size="A4" style={pdfStyles.page}>
        <KopSurat title={`FORMULIR PENGAJUAN BARANG — ${pengajuan.nomor_pengajuan}`} />

        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Perihal</Text>
          <Text style={pdfStyles.metaValue}>: {pengajuan.perihal}</Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Pemohon</Text>
          <Text style={pdfStyles.metaValue}>: {pengajuan.pemohon?.full_name ?? "-"}</Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Unit Kerja</Text>
          <Text style={pdfStyles.metaValue}>: {pengajuan.unit_kerja?.nama ?? "-"}</Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Tanggal Pengajuan</Text>
          <Text style={pdfStyles.metaValue}>: {formatTanggal(pengajuan.tanggal_pengajuan)}</Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Tahap Saat Ini</Text>
          <Text style={pdfStyles.metaValue}>
            : {pengajuan.tahap_saat_ini} — {TAHAP_LABEL[pengajuan.tahap_saat_ini]}
          </Text>
        </View>
        <View style={pdfStyles.metaRow}>
          <Text style={pdfStyles.metaLabel}>Status</Text>
          <Text style={pdfStyles.metaValue}>: {pengajuan.status.toUpperCase()}</Text>
        </View>
        {pengajuan.catatan_pemohon && (
          <View style={pdfStyles.metaRow}>
            <Text style={pdfStyles.metaLabel}>Catatan Pemohon</Text>
            <Text style={pdfStyles.metaValue}>: {pengajuan.catatan_pemohon}</Text>
          </View>
        )}

        <Text style={pdfStyles.sectionTitle}>Daftar Barang</Text>
        <View style={pdfStyles.table}>
          <View style={pdfStyles.tableHeaderRow}>
            <Text style={[pdfStyles.th, { width: "40%" }]}>Nama Barang</Text>
            <Text style={[pdfStyles.th, { width: "20%" }]}>Kategori</Text>
            <Text style={[pdfStyles.th, { width: "15%" }]}>Jumlah</Text>
            <Text style={[pdfStyles.th, { width: "25%" }]}>Estimasi</Text>
          </View>
          {items.map((item) => (
            <View key={item.id} style={pdfStyles.tableRow}>
              <Text style={[pdfStyles.td, { width: "40%" }]}>{item.master_barang?.nama}</Text>
              <Text style={[pdfStyles.td, { width: "20%" }]}>{item.master_barang?.kategori?.nama ?? "-"}</Text>
              <Text style={[pdfStyles.td, { width: "15%" }]}>
                {item.jumlah} {item.master_barang?.satuan}
              </Text>
              <Text style={[pdfStyles.td, { width: "25%" }]}>
                {formatRupiah((item.master_barang?.harga_estimasi ?? 0) * item.jumlah)}
              </Text>
            </View>
          ))}
          <View style={pdfStyles.tableRow}>
            <Text style={[pdfStyles.td, { width: "75%", fontFamily: "Helvetica-Bold", textAlign: "right" }]}>
              Total Estimasi
            </Text>
            <Text style={[pdfStyles.td, { width: "25%", fontFamily: "Helvetica-Bold" }]}>{formatRupiah(total)}</Text>
          </View>
        </View>

        <Text style={pdfStyles.sectionTitle}>Riwayat Proses</Text>
        <View style={pdfStyles.table}>
          <View style={pdfStyles.tableHeaderRow}>
            <Text style={[pdfStyles.th, { width: "20%" }]}>Tahap</Text>
            <Text style={[pdfStyles.th, { width: "18%" }]}>Aksi</Text>
            <Text style={[pdfStyles.th, { width: "27%" }]}>Oleh</Text>
            <Text style={[pdfStyles.th, { width: "35%" }]}>Catatan</Text>
          </View>
          {riwayat.map((r) => (
            <View key={r.id} style={pdfStyles.tableRow}>
              <Text style={[pdfStyles.td, { width: "20%" }]}>{r.tahap}</Text>
              <Text style={[pdfStyles.td, { width: "18%" }]}>{r.aksi}</Text>
              <Text style={[pdfStyles.td, { width: "27%" }]}>
                {r.aktor?.full_name ?? "Sistem"}
                {"\n"}
                <Text style={{ fontSize: 7, color: "#5b6672" }}>{formatTanggalWaktu(r.created_at)}</Text>
              </Text>
              <Text style={[pdfStyles.td, { width: "35%" }]}>{r.catatan ?? "-"}</Text>
            </View>
          ))}
        </View>

        <View style={pdfStyles.signatureBlock}>
          <View style={pdfStyles.signatureCol}>
            <Text>Pemohon,</Text>
            <View style={pdfStyles.signatureSpace} />
            <Text>{pengajuan.pemohon?.full_name ?? "-"}</Text>
          </View>
          <View style={pdfStyles.signatureCol}>
            <Text>Pimpinan,</Text>
            <View style={pdfStyles.signatureSpace} />
            <Text>{"( ......................... )"}</Text>
          </View>
        </View>

        <PdfFooter />
      </Page>
    </Document>
  );
}

import { StyleSheet, View, Text, Image } from "@react-pdf/renderer";
import path from "node:path";

// @react-pdf/renderer pakai font bawaan (Helvetica) supaya render-nya
// selalu konsisten & tidak bergantung pada fetch font eksternal saat
// generate PDF di Vercel Serverless Function.
export const pdfStyles = StyleSheet.create({
  page: {
    paddingTop: 24,
    paddingBottom: 48,
    paddingHorizontal: 36,
    fontSize: 9.5,
    fontFamily: "Helvetica",
    color: "#12181f",
  },
  kopSurat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 2,
    borderBottomColor: "#0e1520",
    paddingBottom: 10,
    marginBottom: 4,
  },
  logo: { width: 42, height: 42 },
  kopText: { flex: 1 },
  kopTitle: { fontSize: 13, fontFamily: "Helvetica-Bold", color: "#0e1520" },
  kopSubtitle: { fontSize: 9, color: "#5b6672", marginTop: 1 },
  kopAddress: { fontSize: 7.5, color: "#5b6672", marginTop: 2 },
  docTitleBar: {
    backgroundColor: "#0e1520",
    color: "#ffffff",
    textAlign: "center",
    paddingVertical: 6,
    marginTop: 10,
    marginBottom: 14,
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.5,
  },
  metaRow: { flexDirection: "row", marginBottom: 2 },
  metaLabel: { width: 110, color: "#5b6672" },
  metaValue: { flex: 1, fontFamily: "Helvetica-Bold" },
  table: { marginTop: 10, borderWidth: 1, borderColor: "#e2e5e4" },
  tableHeaderRow: { flexDirection: "row", backgroundColor: "#eef0ef" },
  tableRow: { flexDirection: "row", borderTopWidth: 1, borderTopColor: "#e2e5e4" },
  th: { padding: 6, fontFamily: "Helvetica-Bold", fontSize: 8.5 },
  td: { padding: 6, fontSize: 8.5 },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 36,
    right: 36,
    fontSize: 7.5,
    color: "#5b6672",
    textAlign: "center",
    borderTopWidth: 1,
    borderTopColor: "#e2e5e4",
    paddingTop: 6,
  },
  sectionTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
    marginTop: 14,
    marginBottom: 6,
    color: "#0e1520",
  },
  signatureBlock: { marginTop: 36, flexDirection: "row", justifyContent: "space-between" },
  signatureCol: { width: 160, textAlign: "center" },
  signatureSpace: { height: 50 },
});

const LOGO_PATH = path.join(process.cwd(), "public", "logo-sttm.png");

export function KopSurat({ title }: { title: string }) {
  return (
    <>
      <View style={pdfStyles.kopSurat}>
        <Image src={LOGO_PATH} style={pdfStyles.logo} />
        <View style={pdfStyles.kopText}>
          <Text style={pdfStyles.kopTitle}>SEKOLAH TINGGI TEKNOLOGI MANDALA</Text>
          <Text style={pdfStyles.kopSubtitle}>Sistem Logistik — Pengajuan &amp; Persetujuan Barang</Text>
          <Text style={pdfStyles.kopAddress}>Dokumen dihasilkan otomatis oleh sistem, tidak memerlukan tanda tangan basah kecuali diminta.</Text>
        </View>
      </View>
      <Text style={pdfStyles.docTitleBar}>{title}</Text>
    </>
  );
}

export function PdfFooter() {
  return (
    <Text
      style={pdfStyles.footer}
      render={({ pageNumber, totalPages }) =>
        `Dicetak ${new Date().toLocaleString("id-ID")} · Halaman ${pageNumber}/${totalPages} · Sistem Logistik STT Mandala`
      }
      fixed
    />
  );
}

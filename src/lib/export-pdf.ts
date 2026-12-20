import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Activity,
  BULAN_INDONESIA,
  Profile,
  formatNamaPersonel,
  formatRupiahNumber,
  formatTanggalLaporan,
} from "@/types";
import { toJpegDataUrl } from "./watermark";

export interface ExportPdfOptions {
  profile: Profile;
  activities: Activity[];
  month: number;
  year: number;
}

type JsPdfWithTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

function drawKopAndTitle(
  doc: jsPDF,
  profile: Profile,
  title: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  // Kop Surat kiri atas (dengan garis bawah di baris Koramil)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const kodimText = profile.kodim.toUpperCase();
  const koramilText = profile.koramil.toUpperCase();
  const kopWidth = Math.max(
    doc.getTextWidth(kodimText),
    doc.getTextWidth(koramilText)
  );
  const kopCenterX = marginX + kopWidth / 2;

  doc.text(kodimText, kopCenterX, 15, { align: "center" });
  doc.text(koramilText, kopCenterX, 19.5, { align: "center" });
  doc.setLineWidth(0.35);
  doc.line(marginX, 21, marginX + kopWidth, 21);

  // Judul di tengah
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(title, pageWidth / 2, 29, { align: "center" });

  const identitas = `${formatNamaPersonel(profile)} ${profile.desa} ${profile.kecamatan}`
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  doc.setFontSize(10);
  doc.text(identitas, pageWidth / 2, 34.5, { align: "center" });

  return 39;
}

function drawSignatureBlock(
  doc: jsPDF,
  profile: Profile,
  month: number,
  year: number,
  startY: number
) {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = startY + 10;

  if (y + 38 > pageHeight - 10) {
    doc.addPage();
    y = 24;
  }

  const centerX = pageWidth * 0.66;
  const bulanNama = BULAN_INDONESIA[month - 1] || "";

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`${profile.tempat_ttd}, ${bulanNama} ${year}`, centerX, y, {
    align: "center",
  });
  doc.text(`Babinsa ${profile.desa}`, centerX, y + 5.5, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.text(profile.nama, centerX, y + 25, { align: "center" });
  doc.setFont("helvetica", "normal");
  const pangkatNrp = profile.pangkat
    ? `${profile.pangkat} NRP ${profile.nrp}`
    : `NRP ${profile.nrp}`;
  doc.text(pangkatNrp, centerX, y + 30.5, {
    align: "center",
  });
}

/**
 * Mengunduh file PDF A4 resmi berisi:
 * 1. LAPORAN KEGIATAN BABINSA (dengan foto dokumentasi & rincian biaya)
 * 2. PERTELAAN KEGIATAN BABINSA (rekap biaya bulanan)
 */
export async function exportBabinsaPdf({
  profile,
  activities,
  month,
  year,
}: ExportPdfOptions): Promise<void> {
  const sorted = [...activities].sort((a, b) =>
    a.tanggal.localeCompare(b.tanggal)
  );
  const bulanNama = BULAN_INDONESIA[month - 1] || "";

  // Pra-konversi semua foto menjadi JPEG Data URL
  const imageMap = new Map<number, string>();
  await Promise.all(
    sorted.map(async (act, idx) => {
      if (act.foto_url) {
        const jpeg = await toJpegDataUrl(act.foto_url, 320, 200);
        if (jpeg) imageMap.set(idx, jpeg);
      }
    })
  );

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  }) as JsPdfWithTable;

  // -------------------------------------------------------------------------
  // BAGIAN 1: LAPORAN KEGIATAN BABINSA
  // -------------------------------------------------------------------------
  const startY1 = drawKopAndTitle(doc, profile, "LAPORAN KEGIATAN BABINSA");

  const bodyLaporan = sorted.map((act, idx) => {
    const biayaText = [
      ...(act.biaya_items || []).map(
        (b) => `- ${b.nama} : ${formatRupiahNumber(b.nominal)}`
      ),
      `Jumlah : ${formatRupiahNumber(act.total_biaya)}`,
    ].join("\n");

    return [
      String(idx + 1),
      formatTanggalLaporan(act.tanggal),
      act.uraian,
      "",
      biayaText,
    ];
  });

  autoTable(doc, {
    startY: startY1,
    margin: { left: 12, right: 12, top: 14, bottom: 14 },
    head: [
      ["NO", "TGL/BLN/THN", "KEGIATAN", "DOKUMENTASI", "KETERANGAN"],
      ["1", "2", "3", "4", "5"],
    ],
    body: bodyLaporan.length > 0 ? bodyLaporan : [["-", "-", "Belum ada kegiatan pada bulan ini.", "-", "-"]],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
      valign: "top",
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [244, 246, 245],
      textColor: [0, 0, 0],
      fontStyle: "bold",
      halign: "center",
      valign: "middle",
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 23, halign: "center" },
      2: { cellWidth: 64, halign: "left" },
      3: { cellWidth: 48, halign: "center", minCellHeight: 28 },
      4: { cellWidth: 41, halign: "left" },
    },
    didDrawCell: (data) => {
      if (data.section === "body" && data.column.index === 3) {
        const imgData = imageMap.get(data.row.index);
        if (imgData) {
          const pad = 1.5;
          const imgW = data.cell.width - pad * 2;
          const imgH = Math.min(data.cell.height - pad * 2, 25);
          doc.addImage(
            imgData,
            "JPEG",
            data.cell.x + pad,
            data.cell.y + pad,
            imgW,
            imgH
          );
        }
      }
    },
  });

  drawSignatureBlock(
    doc,
    profile,
    month,
    year,
    doc.lastAutoTable?.finalY ?? 120
  );

  // -------------------------------------------------------------------------
  // BAGIAN 2: PERTELAAN KEGIATAN BABINSA (Halaman Baru)
  // -------------------------------------------------------------------------
  doc.addPage();
  const startY2 = drawKopAndTitle(doc, profile, "PERTELAAN KEGIATAN BABINSA");

  const grandTotal = sorted.reduce((acc, a) => acc + (a.total_biaya || 0), 0);
  const bodyPertelaan = sorted.map((act, idx) => [
    String(idx + 1),
    formatTanggalLaporan(act.tanggal),
    act.uraian,
    formatRupiahNumber(act.total_biaya),
  ]);

  autoTable(doc, {
    startY: startY2,
    margin: { left: 12, right: 12, top: 14, bottom: 14 },
    head: [
      ["NO", "TGL/BLN/THN", "KEGIATAN", "JUMLAH RP"],
      ["1", "2", "3", "4"],
    ],
    body:
      bodyPertelaan.length > 0
        ? bodyPertelaan
        : [["-", "-", "Belum ada kegiatan pada bulan ini.", "0"]],
    foot: [
      [
        {
          content: "JUMLAH TOTAL",
          colSpan: 3,
          styles: { halign: "center", fontStyle: "bold" },
        },
        {
          content: formatRupiahNumber(grandTotal),
          styles: { halign: "right", fontStyle: "bold" },
        },
      ],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
      valign: "middle",
      cellPadding: 2.2,
    },
    headStyles: {
      fillColor: [244, 246, 245],
      textColor: [0, 0, 0],
      fontStyle: "bold",
      halign: "center",
    },
    footStyles: {
      fillColor: [244, 246, 245],
      textColor: [0, 0, 0],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 12, halign: "center" },
      1: { cellWidth: 26, halign: "center" },
      2: { cellWidth: 112, halign: "left" },
      3: { cellWidth: 36, halign: "right" },
    },
  });

  drawSignatureBlock(
    doc,
    profile,
    month,
    year,
    doc.lastAutoTable?.finalY ?? 120
  );

  const safeName = profile.nama.replace(/[^a-zA-Z0-9]+/g, "_");
  doc.save(`Laporan_Pertelaan_Babinsa_${safeName}_${bulanNama}_${year}.pdf`);
}

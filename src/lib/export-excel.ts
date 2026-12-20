import ExcelJS from "exceljs";
import {
  Activity,
  BULAN_INDONESIA,
  Profile,
  formatNamaPersonel,
  formatRupiahNumber,
  formatTanggalLaporan,
} from "@/types";
import { toJpegDataUrl } from "./watermark";

export interface ExportReportOptions {
  profile: Profile;
  activities: Activity[];
  month: number; // 1..12
  year: number;
}

function applyThinBorder(cell: ExcelJS.Cell) {
  cell.border = {
    top: { style: "thin", color: { argb: "FF000000" } },
    left: { style: "thin", color: { argb: "FF000000" } },
    bottom: { style: "thin", color: { argb: "FF000000" } },
    right: { style: "thin", color: { argb: "FF000000" } },
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Menghasilkan file Excel (.xlsx) dengan 2 Sheet sesuai format resmi Babinsa:
 * - Sheet 1: LAPORAN KEGIATAN BABINSA (lengkap dengan foto dokumentasi tertanam)
 * - Sheet 2: PERTELAAN KEGIATAN BABINSA (rekap biaya operasional + rumus SUM)
 */
export async function exportBabinsaExcel({
  profile,
  activities,
  month,
  year,
}: ExportReportOptions): Promise<void> {
  const sorted = [...activities].sort((a, b) =>
    a.tanggal.localeCompare(b.tanggal)
  );
  const bulanNama = BULAN_INDONESIA[month - 1] || "";
  const identitasBaris = `${formatNamaPersonel(profile)} ${profile.desa} ${profile.kecamatan}`
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  const pangkatNrp = profile.pangkat
    ? `${profile.pangkat} NRP ${profile.nrp}`
    : `NRP ${profile.nrp}`;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SI-BABINSA";
  workbook.created = new Date();

  // =========================================================================
  // SHEET 1: LAPORAN KEGIATAN BABINSA
  // =========================================================================
  const wsLaporan = workbook.addWorksheet("Laporan Kegiatan", {
    pageSetup: {
      paperSize: 9, // A4
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  wsLaporan.columns = [
    { key: "no", width: 6 },
    { key: "tanggal", width: 15 },
    { key: "kegiatan", width: 34 },
    { key: "dokumentasi", width: 26 },
    { key: "keterangan", width: 24 },
  ];

  // Kop Surat
  wsLaporan.mergeCells("A1:C1");
  wsLaporan.getCell("A1").value = profile.kodim.toUpperCase();
  wsLaporan.getCell("A1").font = { name: "Arial", size: 10, bold: false };
  wsLaporan.getCell("A1").alignment = { horizontal: "center" };

  wsLaporan.mergeCells("A2:C2");
  wsLaporan.getCell("A2").value = profile.koramil.toUpperCase();
  wsLaporan.getCell("A2").font = {
    name: "Arial",
    size: 10,
    bold: false,
    underline: true,
  };
  wsLaporan.getCell("A2").alignment = { horizontal: "center" };

  // Judul Laporan
  wsLaporan.mergeCells("A4:E4");
  wsLaporan.getCell("A4").value = "LAPORAN KEGIATAN BABINSA";
  wsLaporan.getCell("A4").font = { name: "Arial", size: 11, bold: true };
  wsLaporan.getCell("A4").alignment = { horizontal: "center" };

  wsLaporan.mergeCells("A5:E5");
  wsLaporan.getCell("A5").value = identitasBaris;
  wsLaporan.getCell("A5").font = { name: "Arial", size: 11, bold: true };
  wsLaporan.getCell("A5").alignment = { horizontal: "center" };

  // Header Tabel (Baris 7 & 8)
  const headerRow = wsLaporan.getRow(7);
  headerRow.values = [
    "NO",
    "TGL/BLN/THN",
    "KEGIATAN",
    "DOKUMENTASI",
    "KETERANGAN",
  ];
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF2F5F3" },
    };
    applyThinBorder(cell);
  });

  const subHeaderRow = wsLaporan.getRow(8);
  subHeaderRow.values = [1, 2, 3, 4, 5];
  subHeaderRow.height = 18;
  subHeaderRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 9, bold: false };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    applyThinBorder(cell);
  });

  // Isi Data Laporan
  for (let i = 0; i < sorted.length; i++) {
    const act = sorted[i];
    const rowIdx = 9 + i;
    const row = wsLaporan.getRow(rowIdx);
    row.height = 88;

    const biayaLines = (act.biaya_items || []).map(
      (b) => `- ${b.nama.padEnd(7, " ")} : ${formatRupiahNumber(b.nominal)}`
    );
    biayaLines.push("----------------------");
    biayaLines.push(`Jumlah   : ${formatRupiahNumber(act.total_biaya)}`);

    row.values = [
      i + 1,
      formatTanggalLaporan(act.tanggal),
      act.uraian,
      "",
      biayaLines.join("\n"),
    ];

    row.getCell(1).alignment = { horizontal: "center", vertical: "top" };
    row.getCell(2).alignment = { horizontal: "center", vertical: "top" };
    row.getCell(3).alignment = {
      horizontal: "left",
      vertical: "top",
      wrapText: true,
    };
    row.getCell(4).alignment = { horizontal: "center", vertical: "middle" };
    row.getCell(5).alignment = {
      horizontal: "left",
      vertical: "top",
      wrapText: true,
    };

    for (let col = 1; col <= 5; col++) {
      const cell = row.getCell(col);
      cell.font = { name: "Arial", size: 9.5 };
      applyThinBorder(cell);
    }

    // Tanamkan foto dokumentasi di kolom D (index 3)
    if (act.foto_url) {
      const jpegDataUrl = await toJpegDataUrl(act.foto_url, 360, 230);
      if (jpegDataUrl) {
        const base64 = jpegDataUrl.split(",")[1];
        const imageId = workbook.addImage({
          base64,
          extension: "jpeg",
        });
        wsLaporan.addImage(imageId, {
          tl: { col: 3.06, row: rowIdx - 1 + 0.08 },
          ext: { width: 162, height: 104 },
        } as unknown as Parameters<ExcelJS.Worksheet["addImage"]>[1]);
      }
    }
  }

  // Blok Tanda Tangan Sheet 1
  const ttdStart1 = 9 + sorted.length + 2;
  wsLaporan.mergeCells(`C${ttdStart1}:E${ttdStart1}`);
  wsLaporan.getCell(`C${ttdStart1}`).value = `${profile.tempat_ttd}, ${bulanNama} ${year}`;
  wsLaporan.getCell(`C${ttdStart1}`).alignment = { horizontal: "center" };
  wsLaporan.getCell(`C${ttdStart1}`).font = { name: "Arial", size: 10 };

  wsLaporan.mergeCells(`C${ttdStart1 + 1}:E${ttdStart1 + 1}`);
  wsLaporan.getCell(`C${ttdStart1 + 1}`).value = `Babinsa ${profile.desa}`;
  wsLaporan.getCell(`C${ttdStart1 + 1}`).alignment = { horizontal: "center" };
  wsLaporan.getCell(`C${ttdStart1 + 1}`).font = { name: "Arial", size: 10 };

  wsLaporan.mergeCells(`C${ttdStart1 + 5}:E${ttdStart1 + 5}`);
  wsLaporan.getCell(`C${ttdStart1 + 5}`).value = profile.nama;
  wsLaporan.getCell(`C${ttdStart1 + 5}`).alignment = { horizontal: "center" };
  wsLaporan.getCell(`C${ttdStart1 + 5}`).font = {
    name: "Arial",
    size: 10,
    bold: true,
    underline: true,
  };

  wsLaporan.mergeCells(`C${ttdStart1 + 6}:E${ttdStart1 + 6}`);
  wsLaporan.getCell(`C${ttdStart1 + 6}`).value = pangkatNrp;
  wsLaporan.getCell(`C${ttdStart1 + 6}`).alignment = { horizontal: "center" };
  wsLaporan.getCell(`C${ttdStart1 + 6}`).font = { name: "Arial", size: 10 };

  // =========================================================================
  // SHEET 2: PERTELAAN KEGIATAN BABINSA
  // =========================================================================
  const wsPertelaan = workbook.addWorksheet("Pertelaan Kegiatan", {
    pageSetup: {
      paperSize: 9,
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  wsPertelaan.columns = [
    { key: "no", width: 7 },
    { key: "tanggal", width: 16 },
    { key: "kegiatan", width: 48 },
    { key: "jumlah", width: 20 },
  ];

  // Kop Surat Sheet 2
  wsPertelaan.mergeCells("A1:C1");
  wsPertelaan.getCell("A1").value = profile.kodim.toUpperCase();
  wsPertelaan.getCell("A1").font = { name: "Arial", size: 10 };
  wsPertelaan.getCell("A1").alignment = { horizontal: "center" };

  wsPertelaan.mergeCells("A2:C2");
  wsPertelaan.getCell("A2").value = profile.koramil.toUpperCase();
  wsPertelaan.getCell("A2").font = {
    name: "Arial",
    size: 10,
    underline: true,
  };
  wsPertelaan.getCell("A2").alignment = { horizontal: "center" };

  // Judul Pertelaan
  wsPertelaan.mergeCells("A4:D4");
  wsPertelaan.getCell("A4").value = "PERTELAAN KEGIATAN BABINSA";
  wsPertelaan.getCell("A4").font = { name: "Arial", size: 11, bold: true };
  wsPertelaan.getCell("A4").alignment = { horizontal: "center" };

  wsPertelaan.mergeCells("A5:D5");
  wsPertelaan.getCell("A5").value = identitasBaris;
  wsPertelaan.getCell("A5").font = { name: "Arial", size: 11, bold: true };
  wsPertelaan.getCell("A5").alignment = { horizontal: "center" };

  const pHeader = wsPertelaan.getRow(7);
  pHeader.values = ["NO", "TGL/BLN/THN", "KEGIATAN", "JUMLAH RP"];
  pHeader.height = 22;
  pHeader.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF2F5F3" },
    };
    applyThinBorder(cell);
  });

  const pSubHeader = wsPertelaan.getRow(8);
  pSubHeader.values = [1, 2, 3, 4];
  pSubHeader.height = 18;
  pSubHeader.eachCell((cell) => {
    cell.font = { name: "Arial", size: 9 };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    applyThinBorder(cell);
  });

  sorted.forEach((act, idx) => {
    const rowIdx = 9 + idx;
    const row = wsPertelaan.getRow(rowIdx);
    row.values = [
      idx + 1,
      formatTanggalLaporan(act.tanggal),
      act.uraian,
      act.total_biaya,
    ];
    row.height = 24;

    row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
    row.getCell(3).alignment = {
      horizontal: "left",
      vertical: "middle",
      wrapText: true,
    };
    row.getCell(4).alignment = { horizontal: "right", vertical: "middle" };
    row.getCell(4).numFmt = "#,##0";

    for (let col = 1; col <= 4; col++) {
      const cell = row.getCell(col);
      cell.font = { name: "Arial", size: 10 };
      applyThinBorder(cell);
    }
  });

  // Baris Total Pertelaan
  const totalRowIdx = 9 + sorted.length;
  wsPertelaan.mergeCells(`A${totalRowIdx}:C${totalRowIdx}`);
  const totalRow = wsPertelaan.getRow(totalRowIdx);
  totalRow.height = 24;
  totalRow.getCell(1).value = "JUMLAH TOTAL";
  totalRow.getCell(1).font = { name: "Arial", size: 10, bold: true };
  totalRow.getCell(1).alignment = { horizontal: "center", vertical: "middle" };

  const sumCell = totalRow.getCell(4);
  if (sorted.length > 0) {
    sumCell.value = {
      formula: `SUM(D9:D${totalRowIdx - 1})`,
      result: sorted.reduce((acc, a) => acc + (a.total_biaya || 0), 0),
    };
  } else {
    sumCell.value = 0;
  }
  sumCell.font = { name: "Arial", size: 10, bold: true };
  sumCell.alignment = { horizontal: "right", vertical: "middle" };
  sumCell.numFmt = "#,##0";

  for (let col = 1; col <= 4; col++) {
    applyThinBorder(totalRow.getCell(col));
  }

  // Blok Tanda Tangan Sheet 2
  const ttdStart2 = totalRowIdx + 2;
  wsPertelaan.mergeCells(`C${ttdStart2}:D${ttdStart2}`);
  wsPertelaan.getCell(`C${ttdStart2}`).value = `${profile.tempat_ttd}, ${bulanNama} ${year}`;
  wsPertelaan.getCell(`C${ttdStart2}`).alignment = { horizontal: "center" };
  wsPertelaan.getCell(`C${ttdStart2}`).font = { name: "Arial", size: 10 };

  wsPertelaan.mergeCells(`C${ttdStart2 + 1}:D${ttdStart2 + 1}`);
  wsPertelaan.getCell(`C${ttdStart2 + 1}`).value = `Babinsa ${profile.desa}`;
  wsPertelaan.getCell(`C${ttdStart2 + 1}`).alignment = { horizontal: "center" };
  wsPertelaan.getCell(`C${ttdStart2 + 1}`).font = { name: "Arial", size: 10 };

  wsPertelaan.mergeCells(`C${ttdStart2 + 5}:D${ttdStart2 + 5}`);
  wsPertelaan.getCell(`C${ttdStart2 + 5}`).value = profile.nama;
  wsPertelaan.getCell(`C${ttdStart2 + 5}`).alignment = { horizontal: "center" };
  wsPertelaan.getCell(`C${ttdStart2 + 5}`).font = {
    name: "Arial",
    size: 10,
    bold: true,
    underline: true,
  };

  wsPertelaan.mergeCells(`C${ttdStart2 + 6}:D${ttdStart2 + 6}`);
  wsPertelaan.getCell(`C${ttdStart2 + 6}`).value = pangkatNrp;
  wsPertelaan.getCell(`C${ttdStart2 + 6}`).alignment = { horizontal: "center" };
  wsPertelaan.getCell(`C${ttdStart2 + 6}`).font = { name: "Arial", size: 10 };

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const safeName = profile.nama.replace(/[^a-zA-Z0-9]+/g, "_");
  triggerDownload(
    blob,
    `Laporan_Pertelaan_Babinsa_${safeName}_${bulanNama}_${year}.xlsx`
  );
}

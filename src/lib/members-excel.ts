import ExcelJS from "exceljs";
import {
  DEFAULT_KODIM,
  DEFAULT_KORAMIL,
  MemberInput,
  Profile,
} from "@/types";

export interface ParsedMemberRow extends MemberInput {
  no: string;
}

function cellValueToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "number") {
    // Hindari notasi ilmiah untuk NRP panjang
    return Number.isInteger(val) ? String(val) : String(val);
  }
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (val instanceof Date) return val.toISOString().split("T")[0];
  if (typeof val === "object") {
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText
        .map((part) => part.text || "")
        .join("")
        .trim();
    }
    if ("result" in val && val.result !== undefined && val.result !== null) {
      return cellValueToString(val.result as ExcelJS.CellValue);
    }
    if ("text" in val && typeof val.text === "string") {
      return val.text.trim();
    }
  }
  return String(val).trim();
}

function parseCsvText(text: string): string[][] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const delimiter = lines[0].includes(";") ? ";" : ",";
  return lines.map((line) =>
    line
      .split(delimiter)
      .map((cell) => cell.trim().replace(/^"|"$/g, ""))
  );
}

function extractRowsFromMatrix(matrix: string[][]): ParsedMemberRow[] {
  if (matrix.length === 0) return [];

  // Cari baris header (mengandung NAMA & NRP)
  let headerRowIdx = -1;
  let colNo = 0;
  let colNama = 1;
  let colPangkat = 2;
  let colNrp = 3;
  let colKet = 4;

  for (let r = 0; r < Math.min(matrix.length, 20); r++) {
    const row = matrix[r].map((c) => c.toUpperCase().replace(/\s+/g, " ").trim());
    const idxNama = row.findIndex((c) => c === "NAMA" || c.includes("NAMA"));
    const idxNrp = row.findIndex((c) => c === "NRP" || c.includes("NRP"));
    if (idxNama !== -1 && idxNrp !== -1) {
      headerRowIdx = r;
      colNama = idxNama;
      colNrp = idxNrp;
      const idxNo = row.findIndex((c) => c === "NO" || c === "NO.");
      const idxPangkat = row.findIndex(
        (c) => c.includes("PANGKAT") || c.includes("KORP")
      );
      const idxKet = row.findIndex(
        (c) => c === "KET" || c.includes("KETERANGAN") || c.includes("JABATAN")
      );
      colNo = idxNo !== -1 ? idxNo : Math.max(0, idxNama - 1);
      colPangkat = idxPangkat !== -1 ? idxPangkat : idxNama + 1;
      colKet = idxKet !== -1 ? idxKet : idxNrp + 1;
      break;
    }
  }

  const startRow = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;
  const results: ParsedMemberRow[] = [];

  for (let r = startRow; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row || row.every((c) => !c)) continue;

    const no = (row[colNo] || "").trim();
    const nama = (row[colNama] || "").trim();
    const pangkat = (row[colPangkat] || "").trim();
    const nrp = (row[colNrp] || "").replace(/\s+/g, "").trim();
    const ket = (row[colKet] || "").trim();

    // Lewati subheader angka 1 | 2 | 3 | 4 | 5 atau baris header ulang
    if (
      nama === "2" &&
      pangkat === "3" &&
      nrp === "4"
    ) {
      continue;
    }
    if (nama.toUpperCase() === "NAMA" && nrp.toUpperCase() === "NRP") {
      continue;
    }
    if (!nama || !nrp) continue;

    results.push({
      no: no || String(results.length + 1),
      nama,
      pangkat: pangkat || "-",
      nrp,
      ket,
    });
  }

  return results;
}

/**
 * Membaca file Excel (.xlsx) atau CSV berformat Nominatif:
 * NO | NAMA | PANGKAT/KORP | NRP | KET
 */
export async function parseMembersExcel(
  file: File
): Promise<ParsedMemberRow[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".csv")) {
    const text = await file.text();
    return extractRowsFromMatrix(parseCsvText(text));
  }

  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error("File Excel tidak memiliki lembar kerja (sheet).");
  }

  const matrix: string[][] = [];
  worksheet.eachRow({ includeEmpty: false }, (row) => {
    const vals: string[] = [];
    const maxCol = Math.max(row.cellCount, 8);
    for (let c = 1; c <= maxCol; c++) {
      vals.push(cellValueToString(row.getCell(c).value));
    }
    matrix.push(vals);
  });

  return extractRowsFromMatrix(matrix);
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

function applyBorder(cell: ExcelJS.Cell) {
  cell.border = {
    top: { style: "thin", color: { argb: "FF000000" } },
    left: { style: "thin", color: { argb: "FF000000" } },
    bottom: { style: "thin", color: { argb: "FF000000" } },
    right: { style: "thin", color: { argb: "FF000000" } },
  };
}

/**
 * Mengunduh template Excel Nominatif siap isi sesuai format:
 * KOMANDO DISTRIK MILITER 0625/PANGANDARAN
 * KOMANDO RAYON MILITER 2502/CIJULANG
 * NOMINATIF KORAMIL 2502/CIJULANG
 * NO | NAMA | PANGKAT/KORP | NRP | KET
 */
export async function downloadMembersTemplateExcel(): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet("Nominatif Anggota");

  ws.columns = [
    { key: "no", width: 7 },
    { key: "nama", width: 32 },
    { key: "pangkat", width: 20 },
    { key: "nrp", width: 24 },
    { key: "ket", width: 28 },
  ];

  ws.mergeCells("A1:C1");
  ws.getCell("A1").value = DEFAULT_KODIM;
  ws.getCell("A1").font = { name: "Arial", size: 10 };
  ws.getCell("A1").alignment = { horizontal: "center" };

  ws.mergeCells("A2:C2");
  ws.getCell("A2").value = DEFAULT_KORAMIL;
  ws.getCell("A2").font = { name: "Arial", size: 10, underline: true };
  ws.getCell("A2").alignment = { horizontal: "center" };

  ws.mergeCells("A4:E4");
  ws.getCell("A4").value = "NOMINATIF KORAMIL 2502/CIJULANG";
  ws.getCell("A4").font = { name: "Arial", size: 12, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center" };

  const headerRow = ws.getRow(6);
  headerRow.values = ["NO", "NAMA", "PANGKAT/KORP", "NRP", "KET"];
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE6EFE9" },
    };
    applyBorder(cell);
  });

  // 10 baris kosong terformat teks pada NRP agar angka NRP tidak terpotong Excel
  for (let i = 1; i <= 10; i++) {
    const r = ws.getRow(6 + i);
    r.values = [i, "", "", "", ""];
    r.height = 21;
    r.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    r.getCell(4).numFmt = "@";
    for (let c = 1; c <= 5; c++) {
      r.getCell(c).font = { name: "Arial", size: 10 };
      applyBorder(r.getCell(c));
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(blob, "Template_Nominatif_Koramil_2502_Cijulang.xlsx");
}

/**
 * Mengekspor daftar anggota yang tersimpan ke file Excel Nominatif resmi.
 */
export async function exportMembersNominatifExcel(
  members: Profile[]
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet("Nominatif Anggota");

  ws.columns = [
    { key: "no", width: 7 },
    { key: "nama", width: 32 },
    { key: "pangkat", width: 20 },
    { key: "nrp", width: 24 },
    { key: "ket", width: 28 },
  ];

  ws.mergeCells("A1:C1");
  ws.getCell("A1").value = DEFAULT_KODIM;
  ws.getCell("A1").font = { name: "Arial", size: 10 };
  ws.getCell("A1").alignment = { horizontal: "center" };

  ws.mergeCells("A2:C2");
  ws.getCell("A2").value = DEFAULT_KORAMIL;
  ws.getCell("A2").font = { name: "Arial", size: 10, underline: true };
  ws.getCell("A2").alignment = { horizontal: "center" };

  ws.mergeCells("A4:E4");
  ws.getCell("A4").value = "NOMINATIF KORAMIL 2502/CIJULANG";
  ws.getCell("A4").font = { name: "Arial", size: 12, bold: true };
  ws.getCell("A4").alignment = { horizontal: "center" };

  const headerRow = ws.getRow(6);
  headerRow.values = ["NO", "NAMA", "PANGKAT/KORP", "NRP", "KET"];
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE6EFE9" },
    };
    applyBorder(cell);
  });

  members.forEach((m, idx) => {
    const r = ws.getRow(7 + idx);
    r.values = [idx + 1, m.nama, m.pangkat, m.nrp, m.ket || m.desa || ""];
    r.height = 22;
    r.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    r.getCell(2).alignment = { horizontal: "left", vertical: "middle" };
    r.getCell(3).alignment = { horizontal: "center", vertical: "middle" };
    r.getCell(4).alignment = { horizontal: "center", vertical: "middle" };
    r.getCell(4).numFmt = "@";
    r.getCell(5).alignment = { horizontal: "left", vertical: "middle" };
    for (let c = 1; c <= 5; c++) {
      r.getCell(c).font = { name: "Arial", size: 10 };
      applyBorder(r.getCell(c));
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(blob, "Nominatif_Koramil_2502_Cijulang.xlsx");
}

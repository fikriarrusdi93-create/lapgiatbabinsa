"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Printer,
  FileSpreadsheet,
  FileDown,
  Loader2,
  FileText,
} from "lucide-react";
import {
  Activity,
  BULAN_INDONESIA,
  Profile,
  formatNamaPersonel,
  formatRupiahNumber,
  formatTanggalLaporan,
} from "@/types";
import { exportBabinsaExcel } from "@/lib/export-excel";
import { exportBabinsaPdf } from "@/lib/export-pdf";

interface ReportViewProps {
  currentProfile: Profile;
  allProfiles: Profile[];
  allActivities: Activity[];
  initialBabinsaId?: string;
}

export default function ReportView({
  currentProfile,
  allProfiles,
  allActivities,
  initialBabinsaId,
}: ReportViewProps) {
  const now = new Date();
  const babinsaProfiles = useMemo(
    () => allProfiles.filter((p) => p.role === "babinsa"),
    [allProfiles]
  );

  const defaultTargetId =
    currentProfile.role === "admin"
      ? initialBabinsaId || babinsaProfiles[0]?.id || currentProfile.id
      : currentProfile.id;

  const [targetUserId, setTargetUserId] = useState<string>(defaultTargetId);

  useEffect(() => {
    if (currentProfile.role !== "admin") {
      setTargetUserId(currentProfile.id);
      return;
    }
    if (initialBabinsaId) {
      setTargetUserId(initialBabinsaId);
    }
  }, [currentProfile.role, currentProfile.id, initialBabinsaId]);

  useEffect(() => {
    if (
      currentProfile.role === "admin" &&
      babinsaProfiles.length > 0 &&
      !babinsaProfiles.some((b) => b.id === targetUserId)
    ) {
      setTargetUserId(babinsaProfiles[0].id);
    }
  }, [currentProfile.role, babinsaProfiles, targetUserId]);
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [sectionView, setSectionView] = useState<
    "both" | "laporan" | "pertelaan"
  >("both");
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const targetProfile = useMemo(() => {
    return (
      allProfiles.find((p) => p.id === targetUserId) || currentProfile
    );
  }, [allProfiles, targetUserId, currentProfile]);

  const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;

  const reportActivities = useMemo(() => {
    const allowedIds = new Set<string>([
      targetProfile.id,
      ...(targetProfile.legacy_ids || []),
    ]);
    return allActivities
      .filter(
        (a) => allowedIds.has(a.user_id) && a.tanggal.startsWith(monthPrefix)
      )
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }, [allActivities, targetProfile.id, targetProfile.legacy_ids, monthPrefix]);

  const grandTotal = useMemo(
    () => reportActivities.reduce((sum, a) => sum + (a.total_biaya || 0), 0),
    [reportActivities]
  );

  const bulanNama = BULAN_INDONESIA[month - 1] || "";
  const identitasUpper = `${formatNamaPersonel(targetProfile)} ${targetProfile.desa} ${targetProfile.kecamatan}`
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  const pangkatNrpLine = targetProfile.pangkat
    ? `${targetProfile.pangkat} NRP ${targetProfile.nrp}`
    : `NRP ${targetProfile.nrp}`;

  async function handleExportExcel() {
    setExportingExcel(true);
    try {
      await exportBabinsaExcel({
        profile: targetProfile,
        activities: reportActivities,
        month,
        year,
      });
    } catch (err) {
      alert(
        "Gagal mengekspor Excel: " +
          (err instanceof Error ? err.message : "Terjadi kesalahan.")
      );
    } finally {
      setExportingExcel(false);
    }
  }

  async function handleExportPdf() {
    setExportingPdf(true);
    try {
      await exportBabinsaPdf({
        profile: targetProfile,
        activities: reportActivities,
        month,
        year,
      });
    } catch (err) {
      alert(
        "Gagal membuat PDF: " +
          (err instanceof Error ? err.message : "Terjadi kesalahan.")
      );
    } finally {
      setExportingPdf(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar Kontrol (disembunyikan saat cetak) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-army-800" />
              Cetak &amp; Ekspor Laporan Resmi Babinsa
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Format otomatis mengikuti standar Laporan Kegiatan &amp; Pertelaan
              Kegiatan Babinsa.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-army-800 hover:bg-army-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
            >
              <Printer className="w-4 h-4" />
              Cetak / Save PDF (A4)
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition disabled:opacity-60"
            >
              {exportingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              Download PDF
            </button>
            <button
              type="button"
              disabled={exportingExcel}
              onClick={handleExportExcel}
              className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition disabled:opacity-60"
            >
              {exportingExcel ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-4 h-4" />
              )}
              Export Excel (.xlsx)
            </button>
          </div>
        </div>

        {/* Filter Periode, Personel & Tab Dokumen */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            {currentProfile.role === "admin" && (
              <select
                value={targetProfile.id}
                onChange={(e) => setTargetUserId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
              >
                {babinsaProfiles.length === 0 ? (
                  <option value={currentProfile.id}>
                    Belum ada anggota ditambahkan
                  </option>
                ) : (
                  babinsaProfiles.map((b) => (
                    <option key={b.id} value={b.id}>
                      {formatNamaPersonel(b)} — {b.desa || b.ket}
                    </option>
                  ))
                )}
              </select>
            )}

            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium bg-white"
            >
              {BULAN_INDONESIA.map((b, idx) => (
                <option key={b} value={idx + 1}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium bg-white"
            >
              {[year - 1, year, year + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            {(
              [
                { id: "both", label: "Laporan + Pertelaan" },
                { id: "laporan", label: "Laporan Saja" },
                { id: "pertelaan", label: "Pertelaan Saja" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionView(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition ${
                  sectionView === tab.id
                    ? "bg-white text-army-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* LEMBAR 1: LAPORAN KEGIATAN BABINSA                                  */}
      {/* =================================================================== */}
      {(sectionView === "both" || sectionView === "laporan") && (
        <div className="print-sheet bg-white rounded-2xl border border-slate-300 shadow-sm p-5 sm:p-8 overflow-x-auto">
          <div className="min-w-[680px] text-black font-sans">
            {/* Kop Surat Kiri Atas */}
            <div className="inline-block text-center border-b border-black pb-0.5 mb-5">
              <p className="text-[12px] leading-tight uppercase">
                {targetProfile.kodim}
              </p>
              <p className="text-[12px] leading-tight uppercase">
                {targetProfile.koramil}
              </p>
            </div>

            {/* Judul Tengah */}
            <div className="text-center mb-4">
              <h3 className="text-[13px] font-bold uppercase tracking-wide">
                LAPORAN KEGIATAN BABINSA
              </h3>
              <p className="text-[12.5px] font-semibold uppercase mt-0.5">
                {identitasUpper}
              </p>
            </div>

            {/* Tabel Laporan Kegiatan (5 Kolom sesuai PDF) */}
            <table className="official-table w-full border-collapse border border-black text-[11.5px]">
              <thead>
                <tr className="bg-slate-50">
                  <th className="border border-black px-1.5 py-1.5 text-center w-[42px] font-bold">
                    NO
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center w-[95px] font-bold">
                    TGL/BLN/THN
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-bold">
                    KEGIATAN
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center w-[190px] font-bold">
                    DOKUMENTASI
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center w-[165px] font-bold">
                    KETERANGAN
                  </th>
                </tr>
                <tr>
                  <th className="border border-black py-0.5 text-center font-normal text-[10.5px]">
                    1
                  </th>
                  <th className="border border-black py-0.5 text-center font-normal text-[10.5px]">
                    2
                  </th>
                  <th className="border border-black py-0.5 text-center font-normal text-[10.5px]">
                    3
                  </th>
                  <th className="border border-black py-0.5 text-center font-normal text-[10.5px]">
                    4
                  </th>
                  <th className="border border-black py-0.5 text-center font-normal text-[10.5px]">
                    5
                  </th>
                </tr>
              </thead>
              <tbody>
                {reportActivities.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="border border-black py-8 text-center text-slate-500 italic"
                    >
                      Belum ada data kegiatan untuk {bulanNama} {year}.
                    </td>
                  </tr>
                ) : (
                  reportActivities.map((act, idx) => (
                    <tr key={act.id} className="align-top">
                      <td className="border border-black px-1.5 py-2 text-center">
                        {idx + 1}
                      </td>
                      <td className="border border-black px-2 py-2 text-center whitespace-nowrap">
                        {formatTanggalLaporan(act.tanggal)}
                      </td>
                      <td className="border border-black px-2.5 py-2 leading-snug">
                        {act.uraian}
                      </td>
                      <td className="border border-black p-1.5 text-center align-middle">
                        {act.foto_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={act.foto_url}
                            alt={`Dokumentasi ${idx + 1}`}
                            className="w-[172px] h-[106px] object-cover mx-auto border border-slate-300"
                          />
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">
                            Tanpa foto
                          </span>
                        )}
                      </td>
                      <td className="border border-black px-2 py-1.5 align-top">
                        <div className="flex flex-col justify-between min-h-[100px] text-[11px]">
                          <div className="space-y-0.5">
                            {act.biaya_items.map((item, bIdx) => (
                              <div
                                key={bIdx}
                                className="flex items-center justify-between gap-1"
                              >
                                <span>- {item.nama}</span>
                                <span className="tabular-nums">
                                  : {formatRupiahNumber(item.nominal)}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="border-t border-black pt-1 mt-2 flex items-center justify-between font-semibold">
                            <span>Jumlah</span>
                            <span className="tabular-nums">
                              : {formatRupiahNumber(act.total_biaya)}
                            </span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Blok Tanda Tangan */}
            <div className="print-avoid-break mt-7 flex justify-end pr-8">
              <div className="text-center text-[12px] min-w-[230px]">
                <p>
                  {targetProfile.tempat_ttd}, {bulanNama} {year}
                </p>
                <p>Babinsa {targetProfile.desa}</p>
                <div className="h-16" />
                <p className="font-bold underline">{targetProfile.nama}</p>
                <p>{pangkatNrpLine}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* LEMBAR 2: PERTELAAN KEGIATAN BABINSA                                */}
      {/* =================================================================== */}
      {(sectionView === "both" || sectionView === "pertelaan") && (
        <div
          className={`print-sheet bg-white rounded-2xl border border-slate-300 shadow-sm p-5 sm:p-8 overflow-x-auto ${
            sectionView === "both" ? "print-break-before" : ""
          }`}
        >
          <div className="min-w-[640px] text-black font-sans">
            {/* Kop Surat */}
            <div className="inline-block text-center border-b border-black pb-0.5 mb-5">
              <p className="text-[12px] leading-tight uppercase">
                {targetProfile.kodim}
              </p>
              <p className="text-[12px] leading-tight uppercase">
                {targetProfile.koramil}
              </p>
            </div>

            {/* Judul Tengah */}
            <div className="text-center mb-4">
              <h3 className="text-[13px] font-bold uppercase tracking-wide">
                PERTELAAN KEGIATAN BABINSA
              </h3>
              <p className="text-[12.5px] font-semibold uppercase mt-0.5">
                {identitasUpper}
              </p>
            </div>

            {/* Tabel Pertelaan (4 Kolom sesuai PDF) */}
            <table className="official-table w-full border-collapse border border-black text-[11.5px]">
              <thead>
                <tr className="bg-slate-50">
                  <th className="border border-black px-2 py-1.5 text-center w-[46px] font-bold">
                    NO
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center w-[110px] font-bold">
                    TGL/BLN/THN
                  </th>
                  <th className="border border-black px-2.5 py-1.5 text-center font-bold">
                    KEGIATAN
                  </th>
                  <th className="border border-black px-2.5 py-1.5 text-center w-[150px] font-bold">
                    JUMLAH RP
                  </th>
                </tr>
                <tr>
                  <th className="border border-black py-0.5 text-center font-normal text-[10.5px]">
                    1
                  </th>
                  <th className="border border-black py-0.5 text-center font-normal text-[10.5px]">
                    2
                  </th>
                  <th className="border border-black py-0.5 text-center font-normal text-[10.5px]">
                    3
                  </th>
                  <th className="border border-black py-0.5 text-center font-normal text-[10.5px]">
                    4
                  </th>
                </tr>
              </thead>
              <tbody>
                {reportActivities.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="border border-black py-8 text-center text-slate-500 italic"
                    >
                      Belum ada data pertelaan untuk {bulanNama} {year}.
                    </td>
                  </tr>
                ) : (
                  reportActivities.map((act, idx) => (
                    <tr key={act.id}>
                      <td className="border border-black px-2 py-1.5 text-center">
                        {idx + 1}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center whitespace-nowrap">
                        {formatTanggalLaporan(act.tanggal)}
                      </td>
                      <td className="border border-black px-2.5 py-1.5">
                        {act.uraian}
                      </td>
                      <td className="border border-black px-2.5 py-1.5 text-right tabular-nums">
                        {formatRupiahNumber(act.total_biaya)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 font-bold">
                  <td
                    colSpan={3}
                    className="border border-black px-2.5 py-2 text-center"
                  >
                    JUMLAH TOTAL
                  </td>
                  <td className="border border-black px-2.5 py-2 text-right tabular-nums">
                    {formatRupiahNumber(grandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* Blok Tanda Tangan Pertelaan */}
            <div className="print-avoid-break mt-7 flex justify-end pr-8">
              <div className="text-center text-[12px] min-w-[230px]">
                <p>
                  {targetProfile.tempat_ttd}, {bulanNama} {year}
                </p>
                <p>Babinsa {targetProfile.desa}</p>
                <div className="h-16" />
                <p className="font-bold underline">{targetProfile.nama}</p>
                <p>{pangkatNrpLine}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

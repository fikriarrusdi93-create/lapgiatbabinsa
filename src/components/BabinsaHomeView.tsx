"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  PlusCircle,
  Calendar,
  MapPin,
  Clock,
  Pencil,
  Trash2,
  FileText,
  Wallet,
  Search,
} from "lucide-react";
import {
  Activity,
  BULAN_INDONESIA,
  Profile,
  formatNamaPersonel,
  formatRupiahCurrency,
  formatTanggalIndo,
  getTodayISO,
} from "@/types";
import TniLogo from "./TniLogo";

interface BabinsaHomeViewProps {
  profile: Profile;
  activities: Activity[];
  onStartNewActivity: () => void;
  onEditActivity: (activity: Activity) => void;
  onDeleteActivity: (id: string) => void;
  onOpenReports: () => void;
}

export default function BabinsaHomeView({
  profile,
  activities,
  onStartNewActivity,
  onEditActivity,
  onDeleteActivity,
  onOpenReports,
}: BabinsaHomeViewProps) {
  const today = getTodayISO();
  const now = new Date();
  const [periodView, setPeriodView] = useState<"all" | "month">("all");
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [searchQuery, setSearchQuery] = useState("");

  const todayActivities = useMemo(
    () => activities.filter((a) => a.tanggal === today),
    [activities, today]
  );

  const visiblePeriodActivities = useMemo(() => {
    if (periodView === "all") return activities;
    const prefix = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`;
    return activities.filter((a) => a.tanggal.startsWith(prefix));
  }, [activities, periodView, selectedMonth, selectedYear]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visiblePeriodActivities;
    return visiblePeriodActivities.filter(
      (a) =>
        a.uraian.toLowerCase().includes(q) ||
        a.kategori.toLowerCase().includes(q) ||
        a.lokasi_teks.toLowerCase().includes(q)
    );
  }, [visiblePeriodActivities, searchQuery]);

  const totalBiayaPeriode = visiblePeriodActivities.reduce(
    (sum, a) => sum + (a.total_biaya || 0),
    0
  );
  const approvedCount = visiblePeriodActivities.filter(
    (a) => a.status_verifikasi === "disetujui"
  ).length;

  const hasAttendedToday = todayActivities.length > 0;

  return (
    <div className="space-y-5">
      {/* Banner Status Absensi Hari Ini */}
      <div className="bg-loreng-banner rounded-2xl p-5 text-white shadow-lg border border-brass-500/35 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start gap-3.5">
            <TniLogo size="md" className="mt-0.5" />
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-black/40 border border-white/15 mb-2">
                {hasAttendedToday ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    <span className="text-emerald-200">
                      SUDAH ABSEN HARI INI ({todayActivities[0].waktu_absen} WIB)
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-brass-400" />
                    <span className="text-amber-200">BELUM ABSEN HARI INI</span>
                  </>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-bold">
                {formatNamaPersonel(profile)}
              </h2>
              <p className="text-xs sm:text-sm text-army-100 mt-0.5">
                {profile.ket || `Babinsa ${profile.desa} ${profile.kecamatan}`}{" "}
                • NRP {profile.nrp}
              </p>
              <p className="text-[11px] text-brass-400 font-semibold mt-1">
                {profile.koramil} • {formatTanggalIndo(today)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onStartNewActivity}
              className="px-4 py-2.5 rounded-xl bg-brass-500 hover:bg-brass-400 text-army-950 font-bold text-sm flex items-center gap-2 shadow-md transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>
                {hasAttendedToday ? "Tambah Giat Lagi" : "Absen & Input Giat"}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenReports}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm flex items-center gap-2 transition"
            >
              <FileText className="w-4 h-4" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>
      </div>

      {/* Ringkasan Laporan */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>
              {periodView === "all" ? "Total Giat" : "Giat Bulan Ini"}
            </span>
            <Calendar className="w-4 h-4 text-army-700" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
            {visiblePeriodActivities.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {periodView === "all"
              ? "s.d. hari ini"
              : `${BULAN_INDONESIA[selectedMonth - 1]} ${selectedYear}`}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Disetujui</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1">
            {approvedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            dari {visiblePeriodActivities.length} laporan
          </p>
        </div>

        <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Operasional</span>
            <Wallet className="w-4 h-4 text-brass-600" />
          </div>
          <p className="text-base sm:text-xl font-bold text-slate-900 mt-1 truncate">
            {formatRupiahCurrency(totalBiayaPeriode)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Total pertelaan</p>
        </div>
      </div>

      {/* Filter Periode & Pencarian */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm flex flex-col sm:flex-row gap-2.5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPeriodView("all")}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${
              periodView === "all"
                ? "bg-army-800 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Semua s.d. Hari Ini ({activities.length})
          </button>
          <button
            type="button"
            onClick={() => setPeriodView("month")}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${
              periodView === "month"
                ? "bg-army-800 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Per Bulan
          </button>
          {periodView === "month" && (
            <>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium bg-white"
              >
                {BULAN_INDONESIA.map((b, idx) => (
                  <option key={b} value={idx + 1}>
                    {b}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium bg-white"
              >
                {[selectedYear - 1, selectedYear, selectedYear + 1].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari uraian atau jenis kegiatan..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-army-600"
          />
        </div>
      </div>

      {/* Daftar Riwayat Kegiatan */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-800 px-1">
          Riwayat Absensi &amp; Kegiatan ({filteredList.length})
        </h3>

        {filteredList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
            <p className="text-sm font-semibold text-slate-600">
              Belum ada kegiatan tercatat pada periode ini.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Klik tombol &quot;Absen &amp; Input Giat&quot; untuk mencatat
              kehadiran dan kegiatan harian Anda.
            </p>
          </div>
        ) : (
          filteredList.map((act) => (
            <div
              key={act.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-army-300 transition"
            >
              <div className="flex flex-col sm:flex-row gap-3.5">
                {/* Foto Thumbnail */}
                {act.foto_url && (
                  <div className="sm:w-36 sm:h-24 h-44 rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={act.foto_url}
                      alt={act.uraian}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {/* Info Utama */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-army-100 text-army-800">
                        {act.kategori}
                      </span>
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatTanggalIndo(act.tanggal)}
                      </span>
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {act.waktu_absen} WIB
                      </span>
                    </div>

                    <StatusBadge status={act.status_verifikasi} />
                  </div>

                  <p className="text-sm font-medium text-slate-900 mt-2">
                    {act.uraian}
                  </p>

                  {act.lokasi_teks && (
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-army-600 shrink-0" />
                      <span className="truncate">
                        {act.lokasi_teks}
                        {act.latitude !== null && act.longitude !== null
                          ? ` (${act.latitude.toFixed(4)}, ${act.longitude.toFixed(4)})`
                          : ""}
                      </span>
                    </p>
                  )}

                  {/* Rincian Biaya */}
                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                      {act.biaya_items.map((b, i) => (
                        <span key={i}>
                          • {b.nama}:{" "}
                          <strong className="text-slate-800">
                            {formatRupiahCurrency(b.nominal)}
                          </strong>
                        </span>
                      ))}
                      <span className="font-bold text-army-800">
                        Jumlah: {formatRupiahCurrency(act.total_biaya)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditActivity(act)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-army-800 hover:bg-army-50 transition"
                        title="Edit kegiatan"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              "Hapus catatan kegiatan ini dari laporan?"
                            )
                          ) {
                            onDeleteActivity(act.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
                        title="Hapus kegiatan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {act.catatan_admin && (
                    <div
                      className={`mt-2 px-3 py-1.5 rounded-lg text-xs ${
                        act.status_verifikasi === "revisi"
                          ? "bg-red-50 text-red-700 border border-red-200"
                          : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      }`}
                    >
                      <strong>Catatan Koramil:</strong> {act.catatan_admin}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function StatusBadge({
  status,
}: {
  status: Activity["status_verifikasi"];
}) {
  if (status === "disetujui") {
    return (
      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
        Disetujui
      </span>
    );
  }
  if (status === "revisi") {
    return (
      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-red-100 text-red-700">
        Perlu Revisi
      </span>
    );
  }
  return (
    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
      Menunggu Verifikasi
    </span>
  );
}

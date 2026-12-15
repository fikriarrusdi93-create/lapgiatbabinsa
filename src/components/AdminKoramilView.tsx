"use client";

import React, { useMemo, useState } from "react";
import {
  Users,
  CheckCircle2,
  Clock,
  Wallet,
  XCircle,
  FileText,
  MapPin,
  Calendar,
  Eye,
  X,
  UserPlus,
} from "lucide-react";
import {
  Activity,
  BULAN_INDONESIA,
  DEFAULT_KODIM,
  DEFAULT_KORAMIL,
  Profile,
  VerificationStatus,
  formatRupiahCurrency,
  formatTanggalIndo,
  getTodayISO,
} from "@/types";
import { StatusBadge } from "./BabinsaHomeView";
import TniLogo from "./TniLogo";

interface AdminKoramilViewProps {
  adminProfile: Profile;
  profiles: Profile[];
  activities: Activity[];
  onVerifyActivity: (
    id: string,
    status: VerificationStatus,
    note: string
  ) => Promise<void>;
  onOpenReportForBabinsa: (babinsaId: string) => void;
  onOpenMembers: () => void;
}

export default function AdminKoramilView({
  adminProfile,
  profiles,
  activities,
  onVerifyActivity,
  onOpenReportForBabinsa,
  onOpenMembers,
}: AdminKoramilViewProps) {
  const today = getTodayISO();
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [filterBabinsa, setFilterBabinsa] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [revisiTarget, setRevisiTarget] = useState<Activity | null>(null);
  const [revisiNote, setRevisiNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const babinsaList = useMemo(
    () => profiles.filter((p) => p.role === "babinsa"),
    [profiles]
  );

  const profileMap = useMemo(() => {
    const map = new Map<string, Profile>();
    profiles.forEach((p) => map.set(p.id, p));
    return map;
  }, [profiles]);

  const monthPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`;

  const monthActivities = useMemo(
    () => activities.filter((a) => a.tanggal.startsWith(monthPrefix)),
    [activities, monthPrefix]
  );

  const todayAttendedMap = useMemo(() => {
    const map = new Map<string, Activity>();
    activities
      .filter((a) => a.tanggal === today)
      .forEach((a) => {
        if (!map.has(a.user_id)) map.set(a.user_id, a);
      });
    return map;
  }, [activities, today]);

  const filteredActivities = useMemo(() => {
    return monthActivities.filter((a) => {
      if (filterBabinsa !== "all" && a.user_id !== filterBabinsa) return false;
      if (filterStatus !== "all" && a.status_verifikasi !== filterStatus)
        return false;
      return true;
    });
  }, [monthActivities, filterBabinsa, filterStatus]);

  const pendingCount = monthActivities.filter(
    (a) => a.status_verifikasi === "menunggu"
  ).length;
  const totalBiayaKoramil = monthActivities.reduce(
    (sum, a) => sum + (a.total_biaya || 0),
    0
  );

  async function handleApprove(act: Activity) {
    setBusyId(act.id);
    try {
      await onVerifyActivity(
        act.id,
        "disetujui",
        "Dokumentasi & rincian biaya telah diverifikasi Koramil."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitRevisi(e: React.FormEvent) {
    e.preventDefault();
    if (!revisiTarget) return;
    setBusyId(revisiTarget.id);
    try {
      await onVerifyActivity(
        revisiTarget.id,
        "revisi",
        revisiNote.trim() || "Mohon lengkapi dokumentasi atau rincian kegiatan."
      );
      setRevisiTarget(null);
      setRevisiNote("");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Koramil */}
      <div className="bg-loreng-banner text-white rounded-2xl p-5 shadow-lg border border-brass-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <TniLogo size="md" />
          <div>
            <p className="text-[11px] font-bold text-brass-400 uppercase tracking-wider">
              {adminProfile.kodim || DEFAULT_KODIM}
            </p>
            <h2 className="text-lg sm:text-xl font-bold mt-0.5 uppercase">
              {adminProfile.koramil || DEFAULT_KORAMIL}
            </h2>
            <p className="text-xs text-army-100 mt-0.5">
              Panel Monitoring &amp; Verifikasi Kegiatan Harian •{" "}
              {formatTanggalIndo(today)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenMembers}
          className="px-4 py-2.5 rounded-xl bg-brass-500 hover:bg-brass-400 text-army-950 font-bold text-xs flex items-center gap-2 shadow self-start sm:self-center transition"
        >
          <UserPlus className="w-4 h-4" />
          Kelola / Upload Anggota
        </button>
      </div>

      {/* 4 Metrik Utama */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Absen Hari Ini</span>
            <Users className="w-4 h-4 text-army-700" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {todayAttendedMap.size}
            <span className="text-sm font-medium text-slate-400">
              {" "}
              / {babinsaList.length}
            </span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Babinsa hadir</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Menunggu Verifikasi</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-1">
            {pendingCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {BULAN_INDONESIA[selectedMonth - 1]} {selectedYear}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Giat Koramil</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            {monthActivities.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Laporan masuk</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Operasional</span>
            <Wallet className="w-4 h-4 text-brass-600" />
          </div>
          <p className="text-lg sm:text-xl font-bold text-slate-900 mt-1 truncate">
            {formatRupiahCurrency(totalBiayaKoramil)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Rekap seluruh desa
          </p>
        </div>
      </div>

      {/* Monitoring Absensi Harian Per Personel Babinsa */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Status Absensi Babinsa Hari Ini
            </h3>
            <p className="text-xs text-slate-500">
              Pantau kehadiran &amp; buka laporan resmi masing-masing desa
              binaan.
            </p>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {babinsaList.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                Belum ada data anggota yang ditambahkan.
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Tambahkan anggota satu per satu atau upload file Excel Nominatif
                (NO, NAMA, PANGKAT/KORP, NRP, KET) melalui menu{" "}
                <strong>Data Anggota</strong>.
              </p>
              <button
                type="button"
                onClick={onOpenMembers}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-army-800 hover:bg-army-700 text-white text-xs font-bold transition"
              >
                <UserPlus className="w-4 h-4" />
                Tambah / Upload Excel Anggota
              </button>
            </div>
          ) : (
            babinsaList.map((babinsa) => {
              const todayAct = todayAttendedMap.get(babinsa.id);
              const monthCount = monthActivities.filter(
                (a) => a.user_id === babinsa.id
              ).length;
              const monthCost = monthActivities
                .filter((a) => a.user_id === babinsa.id)
                .reduce((s, a) => s + (a.total_biaya || 0), 0);

              return (
                <div
                  key={babinsa.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-slate-900">
                        {babinsa.pangkat} {babinsa.nama}
                      </p>
                      {todayAct ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          Hadir • {todayAct.waktu_absen} WIB
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          Belum Absen
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {babinsa.ket || `${babinsa.desa} ${babinsa.kecamatan}`} •
                      NRP {babinsa.nrp}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-right">
                      <p className="text-xs font-bold text-slate-800">
                        {monthCount} Giat
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatRupiahCurrency(monthCost)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenReportForBabinsa(babinsa.id)}
                      className="px-3 py-1.5 rounded-xl bg-army-50 hover:bg-army-100 text-army-800 border border-army-200 text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Laporan
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Filter & Verifikasi Kegiatan */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">
            Verifikasi Laporan Kegiatan ({filteredActivities.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium bg-white"
            >
              {BULAN_INDONESIA.map((b, i) => (
                <option key={b} value={i + 1}>
                  {b}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium bg-white"
            >
              {[selectedYear - 1, selectedYear, selectedYear + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <select
              value={filterBabinsa}
              onChange={(e) => setFilterBabinsa(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium bg-white"
            >
              <option value="all">Semua Babinsa</option>
              {babinsaList.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.pangkat} {b.nama} ({b.desa})
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium bg-white"
            >
              <option value="all">Semua Status</option>
              <option value="menunggu">Menunggu Verifikasi</option>
              <option value="disetujui">Disetujui</option>
              <option value="revisi">Perlu Revisi</option>
            </select>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          {filteredActivities.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
              Tidak ada laporan kegiatan sesuai filter yang dipilih.
            </div>
          ) : (
            filteredActivities.map((act) => {
              const owner = profileMap.get(act.user_id);
              return (
                <div
                  key={act.id}
                  className="rounded-xl border border-slate-200 p-3.5 hover:border-army-300 transition flex flex-col sm:flex-row gap-3.5"
                >
                  {act.foto_url && (
                    <button
                      type="button"
                      onClick={() => setLightboxPhoto(act.foto_url)}
                      className="sm:w-36 sm:h-24 h-44 rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200 relative group"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={act.foto_url}
                        alt={act.uraian}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-semibold gap-1">
                        <Eye className="w-4 h-4" />
                        Perbesar
                      </span>
                    </button>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-army-900">
                          {owner
                            ? `${owner.pangkat} ${owner.nama} — ${owner.desa}`
                            : "Personel Babinsa"}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatTanggalIndo(act.tanggal)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {act.waktu_absen} WIB
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                            {act.kategori}
                          </span>
                        </div>
                      </div>
                      <StatusBadge status={act.status_verifikasi} />
                    </div>

                    <p className="text-sm text-slate-900 mt-2">{act.uraian}</p>

                    {act.lokasi_teks && (
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-army-600 shrink-0" />
                        <span>
                          {act.lokasi_teks}
                          {act.latitude !== null && act.longitude !== null
                            ? ` (${act.latitude.toFixed(5)}, ${act.longitude.toFixed(5)})`
                            : ""}
                        </span>
                      </p>
                    )}

                    <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                        {act.biaya_items.map((b, idx) => (
                          <span key={idx}>
                            • {b.nama}: {formatRupiahCurrency(b.nominal)}
                          </span>
                        ))}
                        <span className="font-bold text-army-900">
                          Total: {formatRupiahCurrency(act.total_biaya)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {act.status_verifikasi !== "disetujui" && (
                          <button
                            type="button"
                            disabled={busyId === act.id}
                            onClick={() => handleApprove(act)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 transition disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Setujui
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === act.id}
                          onClick={() => {
                            setRevisiTarget(act);
                            setRevisiNote(act.catatan_admin || "");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold flex items-center gap-1 transition"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Revisi
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modal Perbesar Foto */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="relative max-w-3xl w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute -top-10 right-0 text-white hover:text-brass-400 flex items-center gap-1 text-sm font-semibold"
            >
              <X className="w-5 h-5" />
              Tutup
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxPhoto}
              alt="Dokumentasi ukuran penuh"
              className="w-full max-h-[80vh] object-contain rounded-xl bg-black"
            />
          </div>
        </div>
      )}

      {/* Modal Catatan Revisi */}
      {revisiTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitRevisi}
            className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                Catatan Revisi Kegiatan
              </h4>
              <button
                type="button"
                onClick={() => setRevisiTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">{revisiTarget.uraian}</p>
            <textarea
              rows={3}
              required
              value={revisiNote}
              onChange={(e) => setRevisiNote(e.target.value)}
              placeholder="Contoh: Mohon unggah foto dokumentasi yang lebih jelas atau lengkapi rincian biaya."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevisiTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyId === revisiTarget.id}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                Kirim Permintaan Revisi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

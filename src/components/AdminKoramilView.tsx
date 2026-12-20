"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  UserCheck,
  Search,
  RefreshCw,
  Phone,
  ClipboardList,
  ExternalLink,
  RotateCcw,
  LogIn,
} from "lucide-react";
import {
  Activity,
  BULAN_INDONESIA,
  DEFAULT_KODIM,
  DEFAULT_KORAMIL,
  KATEGORI_LIST,
  Profile,
  VerificationStatus,
  formatNamaPersonel,
  formatRupiahCurrency,
  formatTanggalIndo,
  formatWaktuLogin,
  getTodayISO,
} from "@/types";
import { StatusBadge } from "./BabinsaHomeView";
import TniLogo from "./TniLogo";

type LoginFilterMode = "all" | "logged_in" | "not_logged_in";
type PeriodMode = "all" | "today" | "7days" | "30days" | "date" | "month";

function getOffsetDateISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

interface AdminKoramilViewProps {
  adminProfile: Profile;
  profiles: Profile[];
  activities: Activity[];
  initialSelectedBabinsaId?: string;
  onClearInitialBabinsa?: () => void;
  onRefresh: () => Promise<void>;
  refreshing?: boolean;
  lastSyncedAt?: string;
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
  initialSelectedBabinsaId,
  onClearInitialBabinsa,
  onRefresh,
  refreshing = false,
  lastSyncedAt = "",
  onVerifyActivity,
  onOpenReportForBabinsa,
  onOpenMembers,
}: AdminKoramilViewProps) {
  const today = getTodayISO();
  const now = new Date();
  const reportsSectionRef = useRef<HTMLDivElement | null>(null);

  // Filter daftar anggota Babinsa
  const [loginFilter, setLoginFilter] = useState<LoginFilterMode>("all");
  const [memberSearch, setMemberSearch] = useState("");

  // Filter daftar laporan harian
  const [periodMode, setPeriodMode] = useState<PeriodMode>("all");
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [filterBabinsa, setFilterBabinsa] = useState<string>(
    initialSelectedBabinsaId || "all"
  );
  const [filterKategori, setFilterKategori] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [reportSearch, setReportSearch] = useState("");

  // Modal & aksi verifikasi
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [revisiTarget, setRevisiTarget] = useState<Activity | null>(null);
  const [revisiNote, setRevisiNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Sinkronisasi jika Admin datang dari tab Data Anggota untuk melihat laporan harian Babinsa tertentu
  useEffect(() => {
    if (initialSelectedBabinsaId) {
      setFilterBabinsa(initialSelectedBabinsaId);
      setPeriodMode("all");
      setTimeout(() => {
        reportsSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
      onClearInitialBabinsa?.();
    }
  }, [initialSelectedBabinsaId, onClearInitialBabinsa]);

  const babinsaList = useMemo(
    () => profiles.filter((p) => p.role === "babinsa"),
    [profiles]
  );

  const activityUserIds = useMemo(() => {
    const set = new Set<string>();
    activities.forEach((a) => set.add(a.user_id));
    return set;
  }, [activities]);

  const profileMap = useMemo(() => {
    const map = new Map<string, Profile>();
    profiles.forEach((p) => {
      map.set(p.id, p);
      p.legacy_ids?.forEach((lid) => map.set(lid, p));
    });
    return map;
  }, [profiles]);

  const canonicalOwnerId = useMemo(() => {
    return (userId: string) => profileMap.get(userId)?.id || userId;
  }, [profileMap]);

  const hasLoggedIn = useMemo(() => {
    return (p: Profile) =>
      Boolean(p.last_login_at) ||
      (p.login_count || 0) > 0 ||
      activityUserIds.has(p.id) ||
      Boolean(p.legacy_ids?.some((lid) => activityUserIds.has(lid)));
  }, [activityUserIds]);

  const sortedBabinsaList = useMemo(() => {
    return [...babinsaList].sort((a, b) => {
      const aLogged = hasLoggedIn(a);
      const bLogged = hasLoggedIn(b);
      if (aLogged !== bLogged) return aLogged ? -1 : 1;
      if (a.last_login_at && b.last_login_at) {
        return b.last_login_at.localeCompare(a.last_login_at);
      }
      return a.nama.localeCompare(b.nama);
    });
  }, [babinsaList, hasLoggedIn]);

  const babinsaLoggedIn = useMemo(
    () => sortedBabinsaList.filter((p) => hasLoggedIn(p)),
    [sortedBabinsaList, hasLoggedIn]
  );

  const babinsaNotLoggedIn = useMemo(
    () => sortedBabinsaList.filter((p) => !hasLoggedIn(p)),
    [sortedBabinsaList, hasLoggedIn]
  );

  const babinsaIdSet = useMemo(() => {
    const set = new Set<string>();
    babinsaList.forEach((p) => set.add(p.id));
    return set;
  }, [babinsaList]);

  // Statistik per Babinsa untuk tampilan daftar anggota
  const statsByBabinsa = useMemo(() => {
    const map = new Map<
      string,
      {
        totalCount: number;
        todayCount: number;
        pendingCount: number;
        totalBiaya: number;
        lastDate: string | null;
        todayFirstAct: Activity | null;
      }
    >();

    activities.forEach((act) => {
      const ownerId = canonicalOwnerId(act.user_id);
      const current = map.get(ownerId) || {
        totalCount: 0,
        todayCount: 0,
        pendingCount: 0,
        totalBiaya: 0,
        lastDate: null,
        todayFirstAct: null,
      };
      current.totalCount += 1;
      current.totalBiaya += act.total_biaya || 0;
      if (act.status_verifikasi === "menunggu") {
        current.pendingCount += 1;
      }
      if (!current.lastDate || act.tanggal > current.lastDate) {
        current.lastDate = act.tanggal;
      }
      if (act.tanggal === today) {
        current.todayCount += 1;
        if (!current.todayFirstAct) {
          current.todayFirstAct = act;
        }
      }
      map.set(ownerId, current);
    });

    return map;
  }, [activities, today, canonicalOwnerId]);

  const todayAttendedCount = useMemo(() => {
    const attended = new Set<string>();
    activities.forEach((a) => {
      const ownerId = canonicalOwnerId(a.user_id);
      if (a.tanggal === today && babinsaIdSet.has(ownerId)) {
        attended.add(ownerId);
      }
    });
    return attended.size;
  }, [activities, today, babinsaIdSet, canonicalOwnerId]);

  const todayActivitiesCount = useMemo(
    () => activities.filter((a) => a.tanggal === today).length,
    [activities, today]
  );

  const pendingAllCount = useMemo(
    () => activities.filter((a) => a.status_verifikasi === "menunggu").length,
    [activities]
  );

  // Daftar Babinsa setelah filter status login + pencarian
  const displayedBabinsaList = useMemo(() => {
    let base = sortedBabinsaList;
    if (loginFilter === "logged_in") {
      base = babinsaLoggedIn;
    } else if (loginFilter === "not_logged_in") {
      base = babinsaNotLoggedIn;
    }

    const q = memberSearch.trim().toLowerCase();
    if (!q) return base;

    return base.filter(
      (b) =>
        b.nama.toLowerCase().includes(q) ||
        b.pangkat.toLowerCase().includes(q) ||
        b.nrp.toLowerCase().includes(q) ||
        (b.ket || "").toLowerCase().includes(q) ||
        (b.desa || "").toLowerCase().includes(q) ||
        (b.kecamatan || "").toLowerCase().includes(q)
    );
  }, [
    sortedBabinsaList,
    babinsaLoggedIn,
    babinsaNotLoggedIn,
    loginFilter,
    memberSearch,
  ]);

  const monthPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`;
  const sevenDaysAgo = getOffsetDateISO(6);
  const thirtyDaysAgo = getOffsetDateISO(29);

  // Rekap kronologi harian dari laporan paling awal beberapa hari lalu s.d. hari ini
  const dailyTimeline = useMemo(() => {
    const map = new Map<
      string,
      { tanggal: string; count: number; babinsaIds: Set<string>; totalBiaya: number }
    >();
    activities.forEach((act) => {
      if (!act.tanggal) return;
      const ownerId = canonicalOwnerId(act.user_id);
      const cur = map.get(act.tanggal) || {
        tanggal: act.tanggal,
        count: 0,
        babinsaIds: new Set<string>(),
        totalBiaya: 0,
      };
      cur.count += 1;
      cur.babinsaIds.add(ownerId);
      cur.totalBiaya += act.total_biaya || 0;
      map.set(act.tanggal, cur);
    });
    return Array.from(map.values())
      .map((item) => ({
        tanggal: item.tanggal,
        count: item.count,
        babinsaCount: item.babinsaIds.size,
        totalBiaya: item.totalBiaya,
      }))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [activities, canonicalOwnerId]);

  const dateRangeInfo = useMemo(() => {
    if (dailyTimeline.length === 0) return null;
    const newest = dailyTimeline[0].tanggal;
    const oldest = dailyTimeline[dailyTimeline.length - 1].tanggal;
    return { oldest, newest, totalDays: dailyTimeline.length };
  }, [dailyTimeline]);

  const sevenDaysCount = useMemo(
    () =>
      activities.filter(
        (a) => a.tanggal >= sevenDaysAgo && a.tanggal <= today
      ).length,
    [activities, sevenDaysAgo, today]
  );

  // Laporan harian sesuai periode + filter Babinsa, kategori, status, dan pencarian
  const periodActivities = useMemo(() => {
    if (periodMode === "today") {
      return activities.filter((a) => a.tanggal === today);
    }
    if (periodMode === "7days") {
      return activities.filter(
        (a) => a.tanggal >= sevenDaysAgo && a.tanggal <= today
      );
    }
    if (periodMode === "30days") {
      return activities.filter(
        (a) => a.tanggal >= thirtyDaysAgo && a.tanggal <= today
      );
    }
    if (periodMode === "date") {
      return activities.filter((a) => a.tanggal === selectedDate);
    }
    if (periodMode === "month") {
      return activities.filter((a) => a.tanggal.startsWith(monthPrefix));
    }
    return activities;
  }, [
    activities,
    periodMode,
    today,
    sevenDaysAgo,
    thirtyDaysAgo,
    selectedDate,
    monthPrefix,
  ]);

  const filteredActivities = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return periodActivities.filter((a) => {
      if (
        filterBabinsa !== "all" &&
        canonicalOwnerId(a.user_id) !== filterBabinsa
      ) {
        return false;
      }
      if (filterKategori !== "all" && a.kategori !== filterKategori)
        return false;
      if (filterStatus !== "all" && a.status_verifikasi !== filterStatus)
        return false;
      if (q) {
        const owner = profileMap.get(a.user_id);
        const ownerText = owner
          ? `${owner.pangkat} ${owner.nama} ${owner.nrp} ${owner.desa} ${owner.ket || ""} ${owner.email}`.toLowerCase()
          : "";
        const actText =
          `${a.uraian} ${a.kategori} ${a.lokasi_teks} ${a.tanggal}`.toLowerCase();
        if (!actText.includes(q) && !ownerText.includes(q)) return false;
      }
      return true;
    });
  }, [
    periodActivities,
    filterBabinsa,
    filterKategori,
    filterStatus,
    reportSearch,
    profileMap,
    canonicalOwnerId,
  ]);

  const totalBiayaFiltered = useMemo(
    () =>
      filteredActivities.reduce((sum, a) => sum + (a.total_biaya || 0), 0),
    [filteredActivities]
  );

  const periodSummaryLabel = useMemo(() => {
    if (periodMode === "today") return `Hari ini (${formatTanggalIndo(today)})`;
    if (periodMode === "7days") return "7 hari terakhir s.d. hari ini";
    if (periodMode === "30days") return "30 hari terakhir s.d. hari ini";
    if (periodMode === "date") return formatTanggalIndo(selectedDate);
    if (periodMode === "month")
      return `${BULAN_INDONESIA[selectedMonth - 1]} ${selectedYear}`;
    return "Semua laporan s.d. hari ini";
  }, [periodMode, today, selectedDate, selectedMonth, selectedYear]);

  const selectedBabinsaProfile =
    filterBabinsa !== "all" ? profileMap.get(filterBabinsa) || null : null;

  const hasActiveReportFilters =
    periodMode !== "all" ||
    filterBabinsa !== "all" ||
    filterKategori !== "all" ||
    filterStatus !== "all" ||
    reportSearch.trim() !== "";

  function handleInspectBabinsaReports(babinsaId: string) {
    setFilterBabinsa(babinsaId);
    setPeriodMode("all");
    setFilterKategori("all");
    setFilterStatus("all");
    setReportSearch("");
    reportsSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function handleResetReportFilters() {
    setPeriodMode("all");
    setFilterBabinsa("all");
    setFilterKategori("all");
    setFilterStatus("all");
    setReportSearch("");
  }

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
        revisiNote.trim() ||
          "Mohon lengkapi dokumentasi atau rincian kegiatan."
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
              Dashboard Admin: <strong>{formatNamaPersonel(adminProfile)}</strong>{" "}
              (NRP {adminProfile.nrp}) • {formatTanggalIndo(today)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => onRefresh()}
            className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1.5 border border-white/20 transition disabled:opacity-60"
            title="Muat ulang daftar akun Babinsa dan laporan harian terbaru"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
            />
            {refreshing ? "Memuat..." : "Muat Ulang"}
          </button>
          <button
            type="button"
            onClick={onOpenMembers}
            className="px-4 py-2.5 rounded-xl bg-brass-500 hover:bg-brass-400 text-army-950 font-bold text-xs flex items-center gap-2 shadow transition"
          >
            <UserPlus className="w-4 h-4" />
            Kelola / Upload Anggota
          </button>
        </div>
      </div>

      {/* 4 Metrik Utama */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Babinsa Sudah Login</span>
            <UserCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {babinsaLoggedIn.length}
            <span className="text-sm font-medium text-slate-400">
              {" "}
              / {babinsaList.length}
            </span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {babinsaNotLoggedIn.length > 0
              ? `${babinsaNotLoggedIn.length} belum login`
              : "Semua Babinsa sudah login"}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Absen Hari Ini</span>
            <Users className="w-4 h-4 text-army-700" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {todayAttendedCount}
            <span className="text-sm font-medium text-slate-400">
              {" "}
              / {babinsaList.length}
            </span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {todayActivitiesCount} laporan masuk hari ini
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Laporan Harian</span>
            <ClipboardList className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            {activities.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {pendingAllCount > 0 ? (
              <span className="text-amber-700 font-semibold">
                {pendingAllCount} menunggu verifikasi
              </span>
            ) : (
              "Semua sudah diverifikasi"
            )}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Operasional</span>
            <Wallet className="w-4 h-4 text-brass-600" />
          </div>
          <p className="text-lg sm:text-xl font-bold text-slate-900 mt-1 truncate">
            {formatRupiahCurrency(totalBiayaFiltered)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {periodSummaryLabel}
          </p>
        </div>
      </div>

      {/* ================================================================= */}
      {/* BAGIAN 1: DAFTAR ANGGOTA BABINSA & STATUS LOGIN                   */}
      {/* ================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-army-800" />
                Monitoring Anggota Babinsa &amp; Status Login
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Anggota yang sudah login tampil di urutan teratas. Klik{" "}
                <strong>Lihat Laporan</strong> untuk memeriksa seluruh laporan
                yang diinput Babinsa.
              </p>
            </div>

            <div className="relative md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Cari Nama, Pangkat, NRP, Desa..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-army-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Filter Tab Status Login Babinsa */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLoginFilter("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                loginFilter === "all"
                  ? "bg-army-800 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Semua Babinsa ({babinsaList.length})
            </button>
            <button
              type="button"
              onClick={() => setLoginFilter("logged_in")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                loginFilter === "logged_in"
                  ? "bg-emerald-700 text-white shadow-sm"
                  : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200"
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sudah Login ({babinsaLoggedIn.length})
            </button>
            <button
              type="button"
              onClick={() => setLoginFilter("not_logged_in")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                loginFilter === "not_logged_in"
                  ? "bg-army-800 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Belum Login ({babinsaNotLoggedIn.length})
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {displayedBabinsaList.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              {babinsaList.length === 0 ? (
                <>
                  <p className="text-sm font-semibold text-slate-700">
                    Belum ada anggota Babinsa yang terdaftar.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenMembers}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-army-800 hover:bg-army-700 text-white text-xs font-bold transition"
                  >
                    <UserPlus className="w-4 h-4" />
                    Tambah / Upload Excel Anggota
                  </button>
                </>
              ) : loginFilter === "logged_in" &&
                babinsaLoggedIn.length === 0 ? (
                <>
                  <p className="text-sm font-semibold text-slate-700">
                    Belum ada Babinsa yang melakukan login.
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Seluruh <strong>{babinsaList.length}</strong> Babinsa
                    Nominatif sudah terdaftar otomatis di database dan siap
                    login menggunakan NRP masing-masing.
                  </p>
                  <button
                    type="button"
                    onClick={() => setLoginFilter("all")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-army-800 hover:bg-army-700 text-white text-xs font-bold transition"
                  >
                    <Users className="w-4 h-4" />
                    Tampilkan Semua Babinsa ({babinsaList.length})
                  </button>
                </>
              ) : (
                <p className="text-xs text-slate-500">
                  Tidak ada anggota Babinsa yang cocok dengan pencarian &quot;
                  {memberSearch}&quot;.
                </p>
              )}
            </div>
          ) : (
            displayedBabinsaList.map((babinsa, index) => {
              const stat = statsByBabinsa.get(babinsa.id);
              const totalCount = stat?.totalCount || 0;
              const todayCount = stat?.todayCount || 0;
              const pendingForBabinsa = stat?.pendingCount || 0;
              const totalCost = stat?.totalBiaya || 0;
              const todayAct = stat?.todayFirstAct || null;
              const lastDate = stat?.lastDate || null;
              const loggedIn = hasLoggedIn(babinsa);
              const lastLoginLabel = formatWaktuLogin(babinsa.last_login_at);
              const isSelected = filterBabinsa === babinsa.id;

              return (
                <div
                  key={babinsa.id}
                  className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition ${
                    isSelected
                      ? "bg-army-50/70 ring-1 ring-inset ring-army-300"
                      : "hover:bg-slate-50/70"
                  }`}
                >
                  <div className="min-w-0 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-army-900 text-brass-400 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {index + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-900">
                          {formatNamaPersonel(babinsa)}
                        </p>
                        {loggedIn ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 inline-flex items-center gap-1">
                            <UserCheck className="w-3 h-3" />
                            Sudah Login
                            {lastLoginLabel ? ` • ${lastLoginLabel}` : ""}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                            Belum Login (Siap NRP)
                          </span>
                        )}
                        {todayAct ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                            Hadir Hari Ini • {todayAct.waktu_absen} WIB
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                            Belum Absen Hari Ini
                          </span>
                        )}
                        {pendingForBabinsa > 0 && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            {pendingForBabinsa} Menunggu Verifikasi
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-1">
                        <span className="font-medium text-slate-700">
                          {babinsa.desa}
                          {babinsa.kecamatan ? `, ${babinsa.kecamatan}` : ""}
                        </span>
                        <span className="font-mono text-[11px] text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                          NRP {babinsa.nrp || "-"}
                        </span>
                        {babinsa.no_hp && (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Phone className="w-3 h-3 text-army-700" />
                            {babinsa.no_hp}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 pl-11 lg:pl-0 shrink-0">
                    <div className="text-left lg:text-right">
                      <p className="text-xs font-bold text-slate-800">
                        {totalCount} Laporan Harian
                        {todayCount > 0 ? ` (${todayCount} hari ini)` : ""}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {lastDate
                          ? `Terakhir: ${formatTanggalIndo(lastDate)}`
                          : "Belum ada input laporan"}{" "}
                        • {formatRupiahCurrency(totalCost)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleInspectBabinsaReports(babinsa.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                          isSelected
                            ? "bg-army-800 text-white shadow-sm"
                            : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200"
                        }`}
                      >
                        <ClipboardList className="w-3.5 h-3.5" />
                        Lihat Laporan Harian
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReportForBabinsa(babinsa.id)}
                        className="px-3 py-1.5 rounded-xl bg-army-50 hover:bg-army-100 text-army-800 border border-army-200 text-xs font-semibold flex items-center gap-1.5 transition"
                        title="Buka format cetak & ekspor Laporan Resmi Babinsa"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Cetak Resmi
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* BAGIAN 2: LAPORAN HARIAN BABINSA YANG TELAH DIINPUT               */}
      {/* ================================================================= */}
      <div
        ref={reportsSectionRef}
        className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3.5 scroll-mt-20"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-army-800" />
              Semua Laporan yang Diinput Babinsa ({filteredActivities.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {dateRangeInfo ? (
                <>
                  Data terbaca dari{" "}
                  <strong className="text-slate-700">
                    {formatTanggalIndo(dateRangeInfo.oldest)}
                  </strong>{" "}
                  s.d.{" "}
                  <strong className="text-slate-700">
                    {formatTanggalIndo(
                      dateRangeInfo.newest > today
                        ? dateRangeInfo.newest
                        : today
                    )}
                  </strong>{" "}
                  ({dateRangeInfo.totalDays} hari aktif)
                  {lastSyncedAt ? ` • Diperbarui ${lastSyncedAt}` : ""}
                </>
              ) : (
                <>
                  Seluruh absensi, dokumentasi, lokasi GPS, dan rincian biaya
                  harian yang diinput oleh Babinsa
                  {lastSyncedAt ? ` • Diperbarui ${lastSyncedAt}` : ""}.
                </>
              )}
            </p>
          </div>

          {hasActiveReportFilters && (
            <button
              type="button"
              onClick={handleResetReportFilters}
              className="self-start md:self-auto px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filter
            </button>
          )}
        </div>

        {/* Banner jika sedang memfilter 1 Babinsa tertentu */}
        {selectedBabinsaProfile && (
          <div className="px-3.5 py-2.5 rounded-xl bg-army-50 border border-army-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-army-900">
              Menampilkan laporan harian milik:{" "}
              <strong>{formatNamaPersonel(selectedBabinsaProfile)}</strong>{" "}
              (NRP {selectedBabinsaProfile.nrp} •{" "}
              {selectedBabinsaProfile.desa})
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenReportForBabinsa(selectedBabinsaProfile.id)
                }
                className="text-army-800 font-semibold hover:underline flex items-center gap-1"
              >
                <FileText className="w-3.5 h-3.5" />
                Cetak Laporan Resmi
              </button>
              <button
                type="button"
                onClick={() => setFilterBabinsa("all")}
                className="px-2 py-0.5 rounded-lg bg-white border border-army-200 text-army-800 hover:bg-army-100 font-semibold flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Semua Babinsa
              </button>
            </div>
          </div>
        )}

        {/* Ringkasan Kronologi Per Tanggal (Beberapa Hari Lalu s.d. Hari Ini) */}
        {dailyTimeline.length > 0 && (
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-army-700" />
                Rekap Laporan Per Tanggal (s.d. Hari Ini)
              </p>
              <span className="text-[11px] text-slate-500">
                Klik tanggal untuk memfilter
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {dailyTimeline.slice(0, 14).map((dayItem) => {
                const isToday = dayItem.tanggal === today;
                const isActiveDay =
                  periodMode === "date" && selectedDate === dayItem.tanggal;
                return (
                  <button
                    key={dayItem.tanggal}
                    type="button"
                    onClick={() => {
                      if (isActiveDay) {
                        setPeriodMode("all");
                      } else {
                        setSelectedDate(dayItem.tanggal);
                        setPeriodMode("date");
                      }
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition flex items-center gap-1.5 ${
                      isActiveDay
                        ? "bg-army-800 text-white border-army-800 shadow-sm"
                        : isToday
                          ? "bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100"
                          : "bg-white text-slate-700 border-slate-200 hover:border-army-400"
                    }`}
                  >
                    <span>
                      {isToday
                        ? `Hari Ini (${formatTanggalIndo(dayItem.tanggal)})`
                        : formatTanggalIndo(dayItem.tanggal)}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isActiveDay
                          ? "bg-brass-500 text-army-950"
                          : "bg-army-100 text-army-900"
                      }`}
                    >
                      {dayItem.count} giat
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Pilihan Mode Periode Waktu */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPeriodMode("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              periodMode === "all"
                ? "bg-army-800 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Semua s.d. Hari Ini ({activities.length})
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode("today")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              periodMode === "today"
                ? "bg-army-800 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Hari Ini ({todayActivitiesCount})
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode("7days")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              periodMode === "7days"
                ? "bg-army-800 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            7 Hari Terakhir ({sevenDaysCount})
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode("30days")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              periodMode === "30days"
                ? "bg-army-800 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            30 Hari Terakhir
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode("date")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              periodMode === "date"
                ? "bg-army-800 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Pilih Tanggal
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode("month")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              periodMode === "month"
                ? "bg-army-800 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Per Bulan
          </button>

          {periodMode === "date" && (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium bg-white"
            />
          )}

          {periodMode === "month" && (
            <div className="flex items-center gap-2">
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
            </div>
          )}
        </div>

        {/* Bar Pencarian & Filter Lanjutan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={reportSearch}
              onChange={(e) => setReportSearch(e.target.value)}
              placeholder="Cari kegiatan, lokasi, nama Babinsa..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-army-600 focus:outline-none"
            />
          </div>

          <select
            value={filterBabinsa}
            onChange={(e) => setFilterBabinsa(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium bg-white"
          >
            <option value="all">Semua Babinsa ({babinsaList.length})</option>
            {babinsaList.map((b) => {
              const count = statsByBabinsa.get(b.id)?.totalCount || 0;
              return (
                <option key={b.id} value={b.id}>
                  {formatNamaPersonel(b)} ({count} laporan)
                </option>
              );
            })}
          </select>

          <select
            value={filterKategori}
            onChange={(e) => setFilterKategori(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium bg-white"
          >
            <option value="all">Semua Kategori</option>
            {KATEGORI_LIST.map((kat) => (
              <option key={kat} value={kat}>
                {kat}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium bg-white"
          >
            <option value="all">Semua Status Verifikasi</option>
            <option value="menunggu">Menunggu Verifikasi</option>
            <option value="disetujui">Disetujui</option>
            <option value="revisi">Perlu Revisi</option>
          </select>
        </div>

        {/* Daftar Kartu Laporan Harian */}
        <div className="space-y-3 pt-1">
          {filteredActivities.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl space-y-2">
              <p className="font-semibold text-slate-700">
                {activities.length === 0
                  ? "Belum ada laporan harian yang diinput oleh Babinsa."
                  : "Tidak ada laporan harian sesuai filter yang dipilih."}
              </p>
              {hasActiveReportFilters && activities.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetReportFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-army-50 text-army-800 font-semibold hover:bg-army-100 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Tampilkan Semua Laporan ({activities.length})
                </button>
              )}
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
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs font-bold text-army-900">
                            {owner
                              ? formatNamaPersonel(owner)
                              : "Personel Babinsa"}
                          </p>
                          {owner?.nrp && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              NRP {owner.nrp}
                            </span>
                          )}
                          {owner && (
                            <span className="text-[11px] text-slate-500">
                              — {owner.ket || owner.desa}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-1">
                          <span className="flex items-center gap-1 font-medium text-slate-700">
                            <Calendar className="w-3 h-3 text-army-700" />
                            {formatTanggalIndo(act.tanggal)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {act.waktu_absen} WIB
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-army-50 text-army-800 font-semibold">
                            {act.kategori}
                          </span>
                        </div>
                      </div>
                      <StatusBadge status={act.status_verifikasi} />
                    </div>

                    <p className="text-sm text-slate-900 mt-2 whitespace-pre-line">
                      {act.uraian}
                    </p>

                    {(act.lokasi_teks ||
                      (act.latitude !== null && act.longitude !== null)) && (
                      <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-army-600 shrink-0" />
                        <span>
                          {act.lokasi_teks || "Koordinat GPS"}
                          {act.latitude !== null && act.longitude !== null
                            ? ` (${act.latitude.toFixed(5)}, ${act.longitude.toFixed(5)})`
                            : ""}
                        </span>
                        {act.latitude !== null && act.longitude !== null && (
                          <a
                            href={`https://www.google.com/maps?q=${act.latitude},${act.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-army-700 hover:underline font-semibold"
                          >
                            Peta
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}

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
                        {owner && (
                          <button
                            type="button"
                            onClick={() => onOpenReportForBabinsa(owner.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 transition"
                            title="Buka Laporan Resmi Babinsa ini"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Cetak
                          </button>
                        )}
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

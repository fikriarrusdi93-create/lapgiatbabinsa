"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Home,
  PlusCircle,
  FileText,
  UserCircle,
  LogOut,
  LayoutDashboard,
  Cloud,
  Laptop,
  Loader2,
  Menu,
  X,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
  AlertCircle,
} from "lucide-react";
import {
  Activity,
  DEFAULT_KODIM,
  DEFAULT_KORAMIL,
  Profile,
  VerificationStatus,
  formatNamaPersonel,
} from "@/types";
import { repository } from "@/lib/repository";
import AuthScreen from "@/components/AuthScreen";
import BabinsaHomeView from "@/components/BabinsaHomeView";
import ActivityForm from "@/components/ActivityForm";
import AdminKoramilView from "@/components/AdminKoramilView";
import ReportView from "@/components/ReportView";
import ProfileView from "@/components/ProfileView";
import MembersView from "@/components/MembersView";
import TniLogo from "@/components/TniLogo";

type TabKey = "home" | "input" | "admin" | "members" | "report" | "profile";

export default function AppPage() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>("home");
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [reportBabinsaId, setReportBabinsaId] = useState<string | undefined>(
    undefined
  );
  const [dailyBabinsaId, setDailyBabinsaId] = useState<string | undefined>(
    undefined
  );
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const [loadError, setLoadError] = useState<string>("");
  const [toast, setToast] = useState<string>("");

  // State Menu Slide (Tampil / Sembunyi pada Desktop & Mobile)
  const [slideMenuOpen, setSlideMenuOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const isCloud = repository.isCloudMode();

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 3500);
  }, []);

  const refreshData = useCallback(async (activeProfile: Profile) => {
    setRefreshing(true);
    setLoadError("");
    try {
      const [profilesList, acts] = await Promise.all([
        activeProfile.role === "admin"
          ? repository.listProfiles()
          : Promise.resolve([activeProfile]),
        repository.listActivities(
          activeProfile.role === "admin"
            ? undefined
            : [activeProfile.id, ...(activeProfile.legacy_ids || [])]
        ),
      ]);
      setAllProfiles(profilesList);
      setActivities(acts);
      const now = new Date();
      setLastSyncedAt(
        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")} WIB`
      );
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data anggota dan laporan harian."
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await repository.initDatabase();
        const current = await repository.getCurrentProfile();
        if (mounted && current) {
          setProfile(current);
          setActiveTab(current.role === "admin" ? "admin" : "home");
          const synced = await repository
            .syncLocalActivitiesToCloud(current)
            .catch(() => 0);
          await refreshData(current);
          if (synced > 0) {
            showToast(
              `${synced} laporan tersimpan di perangkat berhasil disinkronkan ke Supabase Cloud.`
            );
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshData, showToast]);

  // Sinkronisasi otomatis (Realtime + saat tab aktif kembali + interval 30 detik)
  // agar laporan dari beberapa hari lalu hingga hari ini selalu ter-update
  useEffect(() => {
    if (!profile) return;

    const unsubscribe = repository.subscribeRealtime(() => {
      void refreshData(profile);
    });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshData(profile);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshData(profile);
      }
    }, 30000);

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [profile, refreshData]);

  async function handleAuthenticated(loggedIn: Profile) {
    setProfile(loggedIn);
    setActiveTab(loggedIn.role === "admin" ? "admin" : "home");
    const synced = await repository
      .syncLocalActivitiesToCloud(loggedIn)
      .catch(() => 0);
    await refreshData(loggedIn);
    if (synced > 0) {
      showToast(
        `${synced} laporan tersimpan di perangkat berhasil disinkronkan ke Supabase Cloud.`
      );
    }
  }

  async function handleLogout() {
    await repository.logout();
    setProfile(null);
    setActivities([]);
    setAllProfiles([]);
    setEditingActivity(null);
    setMobileDrawerOpen(false);
  }

  async function handleActivitySaved() {
    if (!profile) return;
    await refreshData(profile);
    const wasEdit = Boolean(editingActivity);
    setEditingActivity(null);
    setActiveTab(profile.role === "admin" ? "admin" : "home");
    showToast(
      wasEdit
        ? "Perubahan laporan kegiatan berhasil disimpan."
        : "Absensi & kegiatan harian berhasil dicatat!"
    );
  }

  async function handleDeleteActivity(id: string) {
    if (!profile) return;
    await repository.deleteActivity(id);
    await refreshData(profile);
    showToast("Data kegiatan telah dihapus.");
  }

  async function handleVerifyActivity(
    id: string,
    status: VerificationStatus,
    note: string
  ) {
    if (!profile) return;
    await repository.verifyActivity(id, status, note, profile.id);
    await refreshData(profile);
    showToast(
      status === "disetujui"
        ? "Laporan kegiatan telah disetujui."
        : "Permintaan revisi telah dikirim ke Babinsa."
    );
  }

  async function handleProfileUpdated(updated: Profile) {
    setProfile(updated);
    await refreshData(updated);
    showToast("Profil & Kop Surat berhasil diperbarui.");
  }

  function selectTab(key: TabKey) {
    setEditingActivity(null);
    setActiveTab(key);
    setMobileDrawerOpen(false);
    if (profile && profile.role === "admin" && (key === "admin" || key === "members")) {
      void refreshData(profile);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-loreng-tni text-white gap-3">
        <TniLogo size="lg" />
        <Loader2 className="w-7 h-7 animate-spin text-brass-400" />
        <p className="text-sm font-semibold text-white drop-shadow">
          Memuat SI-BABINSA...
        </p>
      </div>
    );
  }

  if (!profile) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const navItems: Array<{
    key: TabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> =
    profile.role === "admin"
      ? [
          { key: "admin", label: "Monitoring Koramil", icon: LayoutDashboard },
          { key: "members", label: "Data Anggota", icon: Users },
          { key: "report", label: "Laporan Resmi", icon: FileText },
          { key: "profile", label: "Profil & Satuan", icon: UserCircle },
        ]
      : [
          { key: "home", label: "Beranda", icon: Home },
          { key: "input", label: "Absen & Giat", icon: PlusCircle },
          { key: "report", label: "Laporan", icon: FileText },
          { key: "profile", label: "Profil", icon: UserCircle },
        ];

  const currentTabTitle =
    navItems.find((n) => n.key === activeTab)?.label || "SI-BABINSA";

  const renderSidebarContent = (onCloseClick: () => void) => (
    <div className="flex flex-col h-full text-white">
      {/* Header Sidebar dengan Logo TNI & Tombol Sembunyikan */}
      <div className="p-4 border-b border-white/15">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <TniLogo size="md" />
            <div className="min-w-0">
              <h1 className="text-base font-extrabold tracking-wide leading-tight">
                SI-BABINSA
              </h1>
              <p className="text-[10px] text-brass-400 font-semibold truncate">
                KORAMIL 2502/CIJULANG
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseClick}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition shrink-0"
            title="Sembunyikan Menu"
            aria-label="Sembunyikan Menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[10px] text-army-200 mt-2.5 leading-snug border-t border-white/10 pt-2">
          {profile.kodim || DEFAULT_KODIM}
          <br />
          <span className="text-white/90 font-medium">
            {profile.koramil || DEFAULT_KORAMIL}
          </span>
        </p>

        <div className="mt-2.5 flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-lg bg-black/30 text-army-100 border border-white/10">
          {isCloud ? (
            <>
              <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Supabase Cloud Aktif</span>
            </>
          ) : (
            <>
              <Laptop className="w-3.5 h-3.5 text-brass-400 shrink-0" />
              <span>Penyimpanan Lokal</span>
            </>
          )}
        </div>
      </div>

      {/* Daftar Menu Navigasi */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => selectTab(item.key)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                active
                  ? "bg-brass-500 text-army-950 shadow-md"
                  : "text-army-100 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon
                className={`w-4 h-4 ${
                  active ? "text-army-950" : "text-brass-400"
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Info User & Keluar */}
      <div className="p-4 border-t border-white/15 bg-black/25 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white truncate">
            {formatNamaPersonel(profile)}
          </p>
          <p className="text-[11px] text-army-200 truncate">
            {profile.role === "admin"
              ? `Admin • NRP ${profile.nrp}`
              : `${profile.desa} • NRP ${profile.nrp}`}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="p-2 rounded-xl bg-white/10 hover:bg-red-700 text-white transition"
          title="Keluar"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-loreng-page">
      {/* ================================================================= */}
      {/* MENU SLIDE DESKTOP (Tampil / Sembunyi dengan transisi halus)      */}
      {/* ================================================================= */}
      <aside
        className={`no-print hidden md:block shrink-0 bg-loreng-sidebar border-r border-brass-500/25 shadow-2xl transition-all duration-300 ease-in-out overflow-hidden ${
          slideMenuOpen ? "w-68 md:w-64 opacity-100" : "w-0 opacity-0 border-r-0"
        }`}
      >
        <div className="w-64 h-screen sticky top-0">
          {renderSidebarContent(() => setSlideMenuOpen(false))}
        </div>
      </aside>

      {/* ================================================================= */}
      {/* MENU SLIDE DRAWER MOBILE (Overlay Slide-in dari Kiri)             */}
      {/* ================================================================= */}
      <div
        className={`no-print md:hidden fixed inset-0 z-50 transition-opacity duration-300 ${
          mobileDrawerOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-black/60 backdrop-blur-[1px]"
          onClick={() => setMobileDrawerOpen(false)}
        />
        {/* Panel Slide */}
        <aside
          className={`absolute top-0 left-0 bottom-0 w-72 max-w-[85vw] bg-loreng-sidebar shadow-2xl border-r border-brass-500/30 transform transition-transform duration-300 ease-in-out ${
            mobileDrawerOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {renderSidebarContent(() => setMobileDrawerOpen(false))}
        </aside>
      </div>

      {/* ================================================================= */}
      {/* AREA KONTEN UTAMA + HEADER BAR DENGAN TOMBOL TOGGLE SLIDE MENU    */}
      {/* ================================================================= */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Header Bar (Desktop & Mobile) */}
        <header className="no-print sticky top-0 z-30 bg-loreng-tni text-white px-4 py-2.5 shadow-md border-b border-brass-500/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Tombol Slide Menu Desktop */}
            <button
              type="button"
              onClick={() => setSlideMenuOpen((prev) => !prev)}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-black/35 hover:bg-black/50 border border-white/15 text-white text-xs font-semibold transition"
              title={slideMenuOpen ? "Sembunyikan Menu" : "Tampilkan Menu"}
            >
              {slideMenuOpen ? (
                <PanelLeftClose className="w-4 h-4 text-brass-400" />
              ) : (
                <PanelLeftOpen className="w-4 h-4 text-brass-400" />
              )}
              <span className="hidden lg:inline">
                {slideMenuOpen ? "Sembunyikan Menu" : "Tampilkan Menu"}
              </span>
            </button>

            {/* Tombol Slide Menu Mobile */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden p-2 rounded-xl bg-black/35 hover:bg-black/50 border border-white/15 text-white transition"
              aria-label="Buka Menu"
            >
              <Menu className="w-5 h-5 text-brass-400" />
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <TniLogo size="sm" className={slideMenuOpen ? "md:hidden" : ""} />
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight truncate">
                  {currentTabTitle}
                </p>
                <p className="text-[10px] sm:text-[11px] text-brass-400 font-semibold truncate">
                  {profile.koramil || DEFAULT_KORAMIL}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-bold leading-tight">
                {formatNamaPersonel(profile)}
              </p>
              <p className="text-[10px] text-army-200">
                {profile.role === "admin"
                  ? `Admin • NRP ${profile.nrp}`
                  : `NRP ${profile.nrp}`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-xl bg-black/35 hover:bg-red-700/90 border border-white/15 text-white transition"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Konten Utama */}
        <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-8 max-w-6xl w-full mx-auto">
          {toast && (
            <div className="no-print mb-4 px-4 py-3 rounded-xl bg-army-950 text-white text-xs font-semibold shadow-lg border border-brass-500/50 flex items-center justify-between">
              <span>{toast}</span>
            </div>
          )}

          {loadError && (
            <div className="no-print mb-4 px-4 py-3 rounded-xl bg-red-50 text-red-800 text-xs font-medium border border-red-200 flex items-center justify-between gap-2 shadow-sm">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{loadError}</span>
              </div>
              <button
                type="button"
                onClick={() => void refreshData(profile)}
                className="px-2.5 py-1 rounded-lg bg-red-100 hover:bg-red-200 text-red-800 font-semibold shrink-0 transition"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {activeTab === "home" && profile.role === "babinsa" && (
            <BabinsaHomeView
              profile={profile}
              activities={activities}
              onStartNewActivity={() => {
                setEditingActivity(null);
                setActiveTab("input");
              }}
              onEditActivity={(act) => {
                setEditingActivity(act);
                setActiveTab("input");
              }}
              onDeleteActivity={handleDeleteActivity}
              onOpenReports={() => setActiveTab("report")}
            />
          )}

          {activeTab === "input" && (
            <div className="max-w-2xl mx-auto">
              <ActivityForm
                profile={profile}
                editingActivity={editingActivity}
                onSaved={handleActivitySaved}
                onCancel={() => {
                  setEditingActivity(null);
                  setActiveTab(profile.role === "admin" ? "admin" : "home");
                }}
              />
            </div>
          )}

          {activeTab === "admin" && profile.role === "admin" && (
            <AdminKoramilView
              adminProfile={profile}
              profiles={allProfiles}
              activities={activities}
              initialSelectedBabinsaId={dailyBabinsaId}
              onClearInitialBabinsa={() => setDailyBabinsaId(undefined)}
              onRefresh={() => refreshData(profile)}
              refreshing={refreshing}
              lastSyncedAt={lastSyncedAt}
              onVerifyActivity={handleVerifyActivity}
              onOpenReportForBabinsa={(babinsaId) => {
                setReportBabinsaId(babinsaId);
                setActiveTab("report");
              }}
              onOpenMembers={() => setActiveTab("members")}
            />
          )}

          {activeTab === "members" && profile.role === "admin" && (
            <MembersView
              profiles={allProfiles}
              activities={activities}
              onRefresh={() => refreshData(profile)}
              onOpenReportForBabinsa={(babinsaId) => {
                setReportBabinsaId(babinsaId);
                setActiveTab("report");
              }}
              onViewDailyReports={(babinsaId) => {
                setDailyBabinsaId(babinsaId);
                setActiveTab("admin");
              }}
            />
          )}

          {activeTab === "report" && (
            <ReportView
              currentProfile={profile}
              allProfiles={allProfiles}
              allActivities={activities}
              initialBabinsaId={reportBabinsaId}
            />
          )}

          {activeTab === "profile" && (
            <ProfileView
              profile={profile}
              onUpdated={handleProfileUpdated}
            />
          )}
        </main>

        {/* Bottom Navigation Cepat Mobile */}
        <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-army-950/95 backdrop-blur border-t border-brass-500/30 px-2 py-1.5 flex items-center justify-around shadow-lg">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => selectTab(item.key)}
                className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition ${
                  active ? "text-brass-400" : "text-army-200"
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    active ? "stroke-[2.4]" : "stroke-[1.8]"
                  }`}
                />
                <span className="text-[10px] font-semibold mt-0.5">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

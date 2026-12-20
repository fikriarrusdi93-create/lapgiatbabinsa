"use client";

import React, { useEffect, useState } from "react";
import {
  LogIn,
  UserPlus,
  Cloud,
  Laptop,
  AlertCircle,
  Loader2,
  KeyRound,
  User,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { DEFAULT_KODIM, DEFAULT_KORAMIL, Profile } from "@/types";
import { repository } from "@/lib/repository";
import TniLogo from "./TniLogo";

interface AuthScreenProps {
  onAuthenticated: (profile: Profile) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const isCloud = repository.isCloudMode();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Form Masuk (hanya NRP)
  const [nrpLogin, setNrpLogin] = useState("");

  // Opsi login akun lama (Email & Kata Sandi) tersembunyi secara default agar akun lama tetap bisa masuk
  const [showLegacyLogin, setShowLegacyLogin] = useState(false);
  const [legacyEmail, setLegacyEmail] = useState("");
  const [legacyPassword, setLegacyPassword] = useState("");

  // Form Daftar Anggota (cukup Nama, NRP, Desa Tempat Tugas)
  const [nama, setNama] = useState("");
  const [nrp, setNrp] = useState("");
  const [desa, setDesa] = useState("");

  // Sinkronisasi otomatis data Nominatif Koramil 2502/Cijulang ke database saat halaman dibuka
  useEffect(() => {
    void repository.initDatabase();
  }, []);

  async function handleNrpLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const profile = await repository.loginWithNrp(nrpLogin);
      onAuthenticated(profile);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal masuk menggunakan NRP."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLegacyEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const profile = await repository.loginWithEmail(
        legacyEmail,
        legacyPassword
      );
      onAuthenticated(profile);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal masuk dengan akun lama."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const profile = await repository.register({
        nama,
        nrp,
        desa,
      });
      onAuthenticated(profile);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mendaftarkan anggota."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-loreng-tni flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Header Logo TNI & Identitas Satuan */}
        <div className="text-center mb-5">
          <div className="inline-flex items-center justify-center p-2.5 rounded-2xl bg-black/35 border border-brass-400/50 shadow-2xl backdrop-blur-sm mb-3">
            <TniLogo size="lg" />
          </div>
          <p className="text-[11px] font-bold tracking-widest text-brass-400 uppercase drop-shadow">
            {DEFAULT_KODIM}
          </p>
          <p className="text-xs font-bold tracking-wider text-white uppercase drop-shadow mt-0.5">
            {DEFAULT_KORAMIL}
          </p>
          <h1 className="text-2xl font-extrabold text-white tracking-wide mt-2 drop-shadow">
            SI-BABINSA
          </h1>
          <p className="text-army-100 text-xs mt-0.5 drop-shadow">
            Aplikasi Absensi &amp; Laporan Kegiatan Harian Babinsa
          </p>
          <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-black/45 text-army-100 border border-white/20 backdrop-blur-sm">
            {isCloud ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-300" />
                <span>Database Supabase Cloud Aktif</span>
              </>
            ) : (
              <>
                <Laptop className="w-3.5 h-3.5 text-brass-400" />
                <span>Database Lokal Aktif</span>
              </>
            )}
          </div>
        </div>

        {/* Kartu Login / Daftar Anggota */}
        <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl overflow-hidden border border-white/30">
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`py-3.5 text-sm font-semibold flex items-center justify-center gap-2 transition ${
                mode === "login"
                  ? "bg-white text-army-900 border-b-2 border-army-800"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <LogIn className="w-4 h-4" />
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
              }}
              className={`py-3.5 text-sm font-semibold flex items-center justify-center gap-2 transition ${
                mode === "register"
                  ? "bg-white text-army-900 border-b-2 border-army-800"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Daftar Anggota
            </button>
          </div>

          <div className="p-5 sm:p-6">
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {mode === "login" ? (
              <div>
                <form onSubmit={handleNrpLoginSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="nrp-login"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Nomor NRP
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="nrp-login"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      autoFocus
                      required
                      value={nrpLogin}
                      onChange={(e) => setNrpLogin(e.target.value)}
                      placeholder="Masukkan NRP Anda"
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-slate-300 text-sm font-mono tracking-wide focus:outline-none focus:ring-2 focus:ring-army-700"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-army-800 hover:bg-army-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  Masuk
                </button>

                <div className="p-3 rounded-xl bg-army-50 border border-army-200/70 text-[11px] text-army-900 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-army-700 shrink-0" />
                    Akses Otomatis Nominatif Koramil 2502/Cijulang
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    Seluruh Anggota Babinsa &amp; Admin Koramil pada data
                    Nominatif sudah terdaftar otomatis di database. Cukup
                    masukkan <strong>NRP</strong> lalu tekan{" "}
                    <strong>Masuk</strong>.
                  </p>
                </div>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowLegacyLogin((prev) => !prev);
                      setError("");
                    }}
                    className="text-[11px] font-medium text-slate-500 hover:text-army-800 underline underline-offset-2 transition"
                  >
                    {showLegacyLogin
                      ? "Tutup login akun Email lama"
                      : "Sudah punya akun lama (Email & Kata Sandi)? Masuk di sini"}
                  </button>
                </div>
              </form>

              {showLegacyLogin && (
                <form
                  onSubmit={handleLegacyEmailLogin}
                  className="mt-4 pt-4 border-t border-slate-200 space-y-3"
                >
                  <p className="text-xs font-bold text-slate-700">
                    Masuk Akun Lama (Data &amp; Laporan Tetap Dipertahankan)
                  </p>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Email Akun Lama
                    </label>
                    <input
                      type="email"
                      required
                      value={legacyEmail}
                      onChange={(e) => setLegacyEmail(e.target.value)}
                      placeholder="email@satuan.mil.id"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-army-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Kata Sandi
                    </label>
                    <input
                      type="password"
                      required
                      value={legacyPassword}
                      onChange={(e) => setLegacyPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-army-700"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition disabled:opacity-60"
                  >
                    {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Masuk dengan Akun Lama
                  </button>
                </form>
              )}
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="reg-nama"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Nama
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-nama"
                      type="text"
                      required
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      placeholder="Nama lengkap anggota"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-army-700"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-nrp"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    NRP
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-nrp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      required
                      value={nrp}
                      onChange={(e) => setNrp(e.target.value)}
                      placeholder="Nomor NRP"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-army-700"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-desa"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Desa Tempat Tugas
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-desa"
                      type="text"
                      required
                      value={desa}
                      onChange={(e) => setDesa(e.target.value)}
                      placeholder="Contoh: Ds. Cimerak"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-army-700"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-army-800 hover:bg-army-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  Daftar &amp; Masuk
                </button>

                <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                  Data akan otomatis disimpan di database sebagai informasi akun
                  login. Selanjutnya cukup masuk menggunakan{" "}
                  <strong>NRP</strong>.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

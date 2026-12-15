"use client";

import React, { useState } from "react";
import {
  LogIn,
  UserPlus,
  Cloud,
  Laptop,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import {
  DEFAULT_KODIM,
  DEFAULT_KORAMIL,
  DEFAULT_TEMPAT_TTD,
  Profile,
  UserRole,
} from "@/types";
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
  const [info, setInfo] = useState("");

  // Login NRP (untuk Anggota yang diimpor dari Excel / Tambah Anggota)
  const [nrpLogin, setNrpLogin] = useState("");

  // Form login email (Supabase / akun terdaftar)
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Form daftar
  const [role, setRole] = useState<UserRole>("babinsa");
  const [nama, setNama] = useState("");
  const [pangkat, setPangkat] = useState("");
  const [nrp, setNrp] = useState("");
  const [ket, setKet] = useState("");
  const [desa, setDesa] = useState("");
  const [kecamatan, setKecamatan] = useState("");
  const [kodim, setKodim] = useState(DEFAULT_KODIM);
  const [koramil, setKoramil] = useState(DEFAULT_KORAMIL);
  const [tempatTtd, setTempatTtd] = useState(DEFAULT_TEMPAT_TTD);

  async function handleNrpLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const profile = await repository.loginWithNrp(nrpLogin);
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk dengan NRP.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminLocalLogin() {
    setError("");
    setLoading(true);
    try {
      const admin = await repository.loginAsAdminLocal();
      onAuthenticated(admin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk Admin.");
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const profile = await repository.loginWithEmail(email, password);
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }
    setLoading(true);
    try {
      const profile = await repository.register({
        email,
        password,
        role,
        nama,
        pangkat,
        nrp,
        ket,
        desa: desa || ket || "Wilayah Binaan",
        kecamatan: kecamatan || "Kec. Cijulang",
        kodim,
        koramil,
        tempat_ttd: tempatTtd,
      });
      if (isCloud) {
        setInfo(
          "Akun berhasil dibuat. Jika verifikasi email aktif di Supabase, cek inbox Anda lalu masuk kembali."
        );
      }
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mendaftar.");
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
                <span>Terhubung ke Supabase Cloud</span>
              </>
            ) : (
              <>
                <Laptop className="w-3.5 h-3.5 text-brass-400" />
                <span>Penyimpanan Lokal Aktif</span>
              </>
            )}
          </div>
        </div>

        {/* Kartu Login / Daftar */}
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
              Daftar Personel
            </button>
          </div>

          <div className="p-5 sm:p-6">
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            {mode === "login" ? (
              <div className="space-y-5">
                {!isCloud ? (
                  <>
                    {/* Masuk Anggota via NRP */}
                    <form onSubmit={handleNrpLoginSubmit} className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Masuk Anggota / Babinsa (Menggunakan NRP)
                        </label>
                        <div className="relative">
                          <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            required
                            value={nrpLogin}
                            onChange={(e) => setNrpLogin(e.target.value)}
                            placeholder="Masukkan NRP Anda"
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-army-700"
                          />
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Gunakan NRP yang sudah ditambahkan oleh Admin Koramil
                          melalui form manual atau Upload Excel Nominatif.
                        </p>
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 px-4 rounded-xl bg-army-800 hover:bg-army-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
                      >
                        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                        Masuk sebagai Anggota
                      </button>
                    </form>

                    {/* Divider */}
                    <div className="relative flex items-center">
                      <div className="flex-grow border-t border-slate-200" />
                      <span className="shrink mx-3 text-[11px] font-semibold text-slate-400 uppercase">
                        Atau Pengelola Satuan
                      </span>
                      <div className="flex-grow border-t border-slate-200" />
                    </div>

                    {/* Masuk Admin Koramil (Tanpa Nama Anggota Tertulis) */}
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleAdminLocalLogin}
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-army-900 to-army-800 hover:from-army-800 hover:to-army-700 text-white font-bold text-sm flex items-center justify-center gap-2.5 border border-brass-500/40 shadow-md transition disabled:opacity-60"
                    >
                      <ShieldCheck className="w-5 h-5 text-brass-400" />
                      <span>Masuk Admin Koramil 2502/Cijulang</span>
                    </button>
                  </>
                ) : (
                  <form onSubmit={handleEmailLoginSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Email Personel
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@satuan.mil.id"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-army-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Kata Sandi
                      </label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-army-700"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-xl bg-army-800 hover:bg-army-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
                    >
                      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                      Masuk ke Aplikasi
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole("babinsa")}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition ${
                      role === "babinsa"
                        ? "bg-army-800 text-white border-army-800"
                        : "bg-white text-slate-600 border-slate-300"
                    }`}
                  >
                    Anggota / Babinsa
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("admin")}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition ${
                      role === "admin"
                        ? "bg-army-800 text-white border-army-800"
                        : "bg-white text-slate-600 border-slate-300"
                    }`}
                  >
                    Admin Koramil
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NAMA
                  </label>
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama lengkap personel"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      PANGKAT/KORP
                    </label>
                    <input
                      type="text"
                      required
                      value={pangkat}
                      onChange={(e) => setPangkat(e.target.value)}
                      placeholder="Pangkat / Korp"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      NRP
                    </label>
                    <input
                      type="text"
                      required
                      value={nrp}
                      onChange={(e) => setNrp(e.target.value)}
                      placeholder="Nomor NRP"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    KET (Jabatan / Desa Binaan)
                  </label>
                  <input
                    type="text"
                    value={ket}
                    onChange={(e) => setKet(e.target.value)}
                    placeholder="Keterangan jabatan / wilayah binaan"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Desa Binaan
                    </label>
                    <input
                      type="text"
                      value={desa}
                      onChange={(e) => setDesa(e.target.value)}
                      placeholder="Nama Desa"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kecamatan
                    </label>
                    <input
                      type="text"
                      value={kecamatan}
                      onChange={(e) => setKecamatan(e.target.value)}
                      placeholder="Nama Kecamatan"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="email@satuan.mil.id"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kata Sandi
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 6 karakter"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Satuan Atas (Kodim)
                    </label>
                    <input
                      type="text"
                      required
                      value={kodim}
                      onChange={(e) => setKodim(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Satuan (Koramil)
                      </label>
                      <input
                        type="text"
                        required
                        value={koramil}
                        onChange={(e) => setKoramil(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Kota TTD
                      </label>
                      <input
                        type="text"
                        required
                        value={tempatTtd}
                        onChange={(e) => setTempatTtd(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-army-800 hover:bg-army-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 mt-2"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Daftar &amp; Masuk
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

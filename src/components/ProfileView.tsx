"use client";

import React, { useState } from "react";
import { Save, CheckCircle2, Loader2 } from "lucide-react";
import { Profile } from "@/types";
import { repository } from "@/lib/repository";
import TniLogo from "./TniLogo";

interface ProfileViewProps {
  profile: Profile;
  onUpdated: (profile: Profile) => void;
}

export default function ProfileView({ profile, onUpdated }: ProfileViewProps) {
  const [nama, setNama] = useState(profile.nama);
  const [pangkat, setPangkat] = useState(profile.pangkat);
  const [nrp, setNrp] = useState(profile.nrp);
  const [ket, setKet] = useState(profile.ket || "");
  const [desa, setDesa] = useState(profile.desa);
  const [kecamatan, setKecamatan] = useState(profile.kecamatan);
  const [kodim, setKodim] = useState(profile.kodim);
  const [koramil, setKoramil] = useState(profile.koramil);
  const [tempatTtd, setTempatTtd] = useState(profile.tempat_ttd);
  const [noHp, setNoHp] = useState(profile.no_hp || "");

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    setError("");
    try {
      const updated = await repository.updateProfile(profile.id, {
        nama: nama.trim(),
        pangkat: pangkat.trim(),
        nrp: nrp.trim(),
        ket: ket.trim(),
        desa: desa.trim(),
        kecamatan: kecamatan.trim(),
        kodim: kodim.trim(),
        koramil: koramil.trim(),
        tempat_ttd: tempatTtd.trim(),
        no_hp: noHp.trim(),
      });
      onUpdated(updated);
      setSavedMsg(
        "Profil & Identitas Satuan berhasil disimpan. Semua laporan cetak akan otomatis memakai data terbaru."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan profil."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="bg-white/95 backdrop-blur rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
          <TniLogo size="md" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Profil Personel &amp; Identitas Satuan
            </h2>
            <p className="text-xs text-slate-500">
              Data ini digunakan otomatis pada kop surat, judul, dan blok tanda
              tangan Laporan &amp; Pertelaan.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          {savedMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pangkat/Korp
                </label>
                <input
                  type="text"
                  value={pangkat}
                  onChange={(e) => setPangkat(e.target.value)}
                  placeholder="Contoh: Serma / Sertu"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Keterangan (KET / Jabatan)
            </label>
            <input
              type="text"
              value={ket}
              onChange={(e) => setKet(e.target.value)}
              placeholder="Contoh: Babinsa / Batuud / Jabatan"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Desa Binaan
              </label>
              <input
                type="text"
                required
                value={desa}
                onChange={(e) => setDesa(e.target.value)}
                placeholder="Nama Desa"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kecamatan
              </label>
              <input
                type="text"
                required
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value)}
                placeholder="Nama Kecamatan"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tempat Tanda Tangan
              </label>
              <input
                type="text"
                required
                value={tempatTtd}
                onChange={(e) => setTempatTtd(e.target.value)}
                placeholder="Cijulang"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kop Baris 1 (Kodim)
            </label>
            <input
              type="text"
              required
              value={kodim}
              onChange={(e) => setKodim(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kop Baris 2 (Koramil)
              </label>
              <input
                type="text"
                required
                value={koramil}
                onChange={(e) => setKoramil(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                No. HP / WhatsApp
              </label>
              <input
                type="text"
                value={noHp}
                onChange={(e) => setNoHp(e.target.value)}
                placeholder="08xx-xxxx-xxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-army-800 hover:bg-army-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Simpan Perubahan Profil
          </button>
        </form>
      </div>
    </div>
  );
}

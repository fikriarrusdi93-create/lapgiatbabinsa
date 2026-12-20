"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  UserPlus,
  FileSpreadsheet,
  Download,
  Upload,
  Trash2,
  Pencil,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  FileText,
  Users,
  UserCheck,
  ClipboardList,
} from "lucide-react";
import {
  Activity,
  DEFAULT_KODIM,
  DEFAULT_KORAMIL,
  Profile,
  formatNamaPersonel,
  formatWaktuLogin,
} from "@/types";
import { repository } from "@/lib/repository";
import {
  ParsedMemberRow,
  downloadMembersTemplateExcel,
  exportMembersNominatifExcel,
  parseMembersExcel,
} from "@/lib/members-excel";
import TniLogo from "./TniLogo";

interface MembersViewProps {
  profiles: Profile[];
  activities?: Activity[];
  onRefresh: () => Promise<void>;
  onOpenReportForBabinsa: (babinsaId: string) => void;
  onViewDailyReports?: (babinsaId: string) => void;
}

export default function MembersView({
  profiles,
  activities = [],
  onRefresh,
  onOpenReportForBabinsa,
  onViewDailyReports,
}: MembersViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState("");
  const [loginFilter, setLoginFilter] = useState<
    "all" | "logged_in" | "not_logged_in"
  >("all");
  const [showManualForm, setShowManualForm] = useState(false);
  const [editingMember, setEditingMember] = useState<Profile | null>(null);

  // Field form manual (Format: NAMA | PANGKAT/KORP | NRP | KET + wilayah binaan)
  const [nama, setNama] = useState("");
  const [pangkat, setPangkat] = useState("");
  const [nrp, setNrp] = useState("");
  const [ket, setKet] = useState("");
  const [desa, setDesa] = useState("");
  const [kecamatan, setKecamatan] = useState("");

  // State upload Excel
  const [previewRows, setPreviewRows] = useState<ParsedMemberRow[]>([]);
  const [uploadFileName, setUploadFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const members = useMemo(
    () => profiles.filter((p) => p.role === "babinsa"),
    [profiles]
  );

  const reportCountByUser = useMemo(() => {
    const ownerById = new Map<string, string>();
    profiles.forEach((p) => {
      ownerById.set(p.id, p.id);
      p.legacy_ids?.forEach((lid) => ownerById.set(lid, p.id));
    });
    const map = new Map<string, number>();
    activities.forEach((a) => {
      const canonicalId = ownerById.get(a.user_id) || a.user_id;
      map.set(canonicalId, (map.get(canonicalId) || 0) + 1);
    });
    return map;
  }, [activities, profiles]);

  const hasLoggedIn = useMemo(() => {
    return (m: Profile) =>
      Boolean(m.last_login_at) ||
      (m.login_count || 0) > 0 ||
      (reportCountByUser.get(m.id) || 0) > 0;
  }, [reportCountByUser]);

  const membersLoggedInCount = useMemo(
    () => members.filter((m) => hasLoggedIn(m)).length,
    [members, hasLoggedIn]
  );

  const filteredMembers = useMemo(() => {
    let base = members;
    if (loginFilter === "logged_in") {
      base = members.filter((m) => hasLoggedIn(m));
    } else if (loginFilter === "not_logged_in") {
      base = members.filter((m) => !hasLoggedIn(m));
    }
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (m) =>
        m.nama.toLowerCase().includes(q) ||
        m.pangkat.toLowerCase().includes(q) ||
        m.nrp.toLowerCase().includes(q) ||
        (m.ket || "").toLowerCase().includes(q) ||
        (m.desa || "").toLowerCase().includes(q)
    );
  }, [members, loginFilter, hasLoggedIn, search]);

  function resetForm() {
    setNama("");
    setPangkat("");
    setNrp("");
    setKet("");
    setDesa("");
    setKecamatan("");
    setEditingMember(null);
  }

  function openAddForm() {
    resetForm();
    setError("");
    setShowManualForm(true);
  }

  function openEditForm(member: Profile) {
    setEditingMember(member);
    setNama(member.nama);
    setPangkat(member.pangkat);
    setNrp(member.nrp);
    setKet(member.ket || "");
    setDesa(member.desa || "");
    setKecamatan(member.kecamatan || "");
    setError("");
    setShowManualForm(true);
  }

  async function handleSaveManual(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSaving(true);
    try {
      if (editingMember) {
        await repository.updateProfile(editingMember.id, {
          nama: nama.trim(),
          pangkat: pangkat.trim(),
          nrp: nrp.replace(/\s+/g, "").trim(),
          ket: ket.trim(),
          desa: desa.trim() || ket.trim() || editingMember.desa,
          kecamatan: kecamatan.trim() || editingMember.kecamatan,
        });
        setSuccessMsg(`Data anggota ${nama.trim()} berhasil diperbarui.`);
      } else {
        await repository.createMember({
          nama: nama.trim(),
          pangkat: pangkat.trim(),
          nrp: nrp.replace(/\s+/g, "").trim(),
          ket: ket.trim() || (desa.trim() ? `Babinsa ${desa.trim()}` : ""),
          desa: desa.trim() || undefined,
          kecamatan: kecamatan.trim() || undefined,
        });
        setSuccessMsg(
          `Anggota ${nama.trim()} (NRP ${nrp.replace(/\s+/g, "").trim()}) berhasil ditambahkan dan langsung siap login menggunakan NRP.`
        );
      }
      resetForm();
      setShowManualForm(false);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan data anggota."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleExcelFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setSuccessMsg("");
    try {
      const parsed = await parseMembersExcel(file);
      if (parsed.length === 0) {
        setError(
          "Tidak ditemukan baris anggota valid di file tersebut. Pastikan kolom mengikuti format: NO | NAMA | PANGKAT/KORP | NRP | KET."
        );
        return;
      }
      setUploadFileName(file.name);
      setPreviewRows(parsed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal membaca file Excel. Pastikan file berformat .xlsx atau .csv."
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleConfirmBulkImport() {
    if (previewRows.length === 0) return;
    setImporting(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await repository.bulkImportMembers(previewRows);
      setPreviewRows([]);
      setUploadFileName("");
      await onRefresh();
      setSuccessMsg(
        `Impor Excel selesai: ${res.added} anggota baru ditambahkan, ${res.updated} diperbarui${
          res.skipped > 0 ? `, ${res.skipped} dilewati` : ""
        }.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengimpor data anggota."
      );
    } finally {
      setImporting(false);
    }
  }

  async function handleDelete(member: Profile) {
    if (
      !window.confirm(
        `Hapus ${formatNamaPersonel(member)} (NRP ${member.nrp}) dari daftar anggota?`
      )
    ) {
      return;
    }
    setError("");
    try {
      await repository.deleteMember(member.id);
      await onRefresh();
      setSuccessMsg(`Anggota ${member.nama} telah dihapus.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghapus anggota."
      );
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Satuan Nominatif */}
      <div className="bg-loreng-banner text-white rounded-2xl p-5 shadow-lg border border-brass-500/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <TniLogo size="md" />
            <div>
              <p className="text-[11px] font-semibold text-brass-400 tracking-wider uppercase">
                {DEFAULT_KODIM}
              </p>
              <h2 className="text-base sm:text-lg font-bold tracking-wide uppercase">
                {DEFAULT_KORAMIL}
              </h2>
              <p className="text-xs text-army-100 mt-0.5">
                Nominatif Anggota Babinsa • Total: {members.length} Anggota •{" "}
                <strong className="text-brass-400">
                  {membersLoggedInCount} Sudah Login
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openAddForm}
              className="px-3.5 py-2 rounded-xl bg-brass-500 hover:bg-brass-400 text-army-950 font-bold text-xs flex items-center gap-1.5 shadow transition"
            >
              <UserPlus className="w-4 h-4" />
              Tambah Anggota
            </button>

            <label className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5 shadow cursor-pointer transition">
              <Upload className="w-4 h-4" />
              Upload Excel Nominatif
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv"
                onChange={handleExcelFileChange}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => downloadMembersTemplateExcel()}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1.5 border border-white/20 transition"
            >
              <Download className="w-4 h-4" />
              Template Excel
            </button>
          </div>
        </div>
      </div>

      {/* Pesan Status */}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2 shadow-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2 shadow-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Panduan Format Upload Excel */}
      <div className="bg-white/95 backdrop-blur rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
          <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            Format Kolom Excel Nominatif yang Didukung (.xlsx / .csv):
          </p>
          {members.length > 0 && (
            <button
              type="button"
              onClick={() => exportMembersNominatifExcel(members)}
              className="text-xs font-semibold text-army-800 hover:underline flex items-center gap-1 self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" />
              Export Nominatif (.xlsx)
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 text-xs text-center">
            <thead>
              <tr className="bg-army-50 font-bold text-slate-900">
                <th className="border border-slate-400 px-3 py-1.5 w-14">NO</th>
                <th className="border border-slate-400 px-3 py-1.5">NAMA</th>
                <th className="border border-slate-400 px-3 py-1.5">
                  PANGKAT/KORP
                </th>
                <th className="border border-slate-400 px-3 py-1.5">NRP</th>
                <th className="border border-slate-400 px-3 py-1.5">KET</th>
              </tr>
            </thead>
          </table>
        </div>
        <p className="text-[11px] text-slate-500 mt-2">
          Header kop satuan di baris atas Excel (seperti{" "}
          <em>NOMINATIF KORAMIL 2502/CIJULANG</em>) akan dideteksi otomatis saat
          upload. Anggota yang berhasil ditambahkan dapat langsung masuk ke
          aplikasi menggunakan <strong>NRP</strong> masing-masing.
        </p>
      </div>

      {/* Form Tambah / Edit Anggota Manual */}
      {showManualForm && (
        <form
          onSubmit={handleSaveManual}
          className="bg-white rounded-2xl border-2 border-army-700/30 p-5 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold text-army-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-army-700" />
              {editingMember
                ? "Edit Data Anggota"
                : "Tambah Anggota Baru (Format Nominatif)"}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowManualForm(false);
                resetForm();
              }}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                NAMA <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Nama lengkap personel"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                NRP <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={nrp}
                onChange={(e) => setNrp(e.target.value)}
                placeholder="Nomor Registrasi Pusat"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-army-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                DESA TEMPAT TUGAS <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={desa}
                onChange={(e) => setDesa(e.target.value)}
                placeholder="Contoh: Ds. Cimerak"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                PANGKAT/KORP (Opsional)
              </label>
              <input
                type="text"
                value={pangkat}
                onChange={(e) => setPangkat(e.target.value)}
                placeholder="Contoh: Serma, Serka, Sertu, Kopka, Koptu"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                KET / Jabatan (Opsional)
              </label>
              <input
                type="text"
                value={ket}
                onChange={(e) => setKet(e.target.value)}
                placeholder="Contoh: Babinsa Cimerak"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Kecamatan (Opsional)
              </label>
              <input
                type="text"
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value)}
                placeholder="Contoh: Kec. Cimerak / Kec. Cijulang"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowManualForm(false);
                resetForm();
              }}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-army-800 hover:bg-army-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingMember ? "Simpan Perubahan" : "Simpan Anggota"}
            </button>
          </div>
        </form>
      )}

      {/* Pratinjau Impor Excel Sebelum Disimpan */}
      {previewRows.length > 0 && (
        <div className="bg-white rounded-2xl border-2 border-emerald-600/40 p-5 shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-bold text-emerald-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                Pratinjau Upload Excel: {uploadFileName}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Ditemukan <strong>{previewRows.length}</strong> data anggota
                siap diimpor. Periksa terlebih dahulu lalu klik Simpan.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewRows([]);
                  setUploadFileName("");
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmBulkImport}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                {importing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                Simpan {previewRows.length} Anggota
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-72 overflow-y-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-100 sticky top-0 text-slate-800">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2 text-center w-12">
                    NO
                  </th>
                  <th className="border-b border-slate-200 px-3 py-2 text-left">
                    NAMA
                  </th>
                  <th className="border-b border-slate-200 px-3 py-2 text-left">
                    PANGKAT/KORP
                  </th>
                  <th className="border-b border-slate-200 px-3 py-2 text-left">
                    NRP
                  </th>
                  <th className="border-b border-slate-200 px-3 py-2 text-left">
                    KET
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-emerald-50/40">
                    <td className="px-3 py-2 text-center text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {row.nama}
                    </td>
                    <td className="px-3 py-2 text-slate-700">{row.pangkat}</td>
                    <td className="px-3 py-2 font-mono text-slate-800">
                      {row.nrp}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {row.ket || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tabel Nominatif Anggota Tersimpan */}
      <div className="bg-white/95 backdrop-blur rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-army-800" />
              <h3 className="text-sm font-bold text-slate-900">
                Daftar Nominatif &amp; Akun Anggota ({filteredMembers.length})
              </h3>
            </div>
            <div className="relative sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari Nama, Pangkat, NRP, Desa..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-army-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLoginFilter("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                loginFilter === "all"
                  ? "bg-army-800 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Semua ({members.length})
            </button>
            <button
              type="button"
              onClick={() => setLoginFilter("logged_in")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition inline-flex items-center gap-1 ${
                loginFilter === "logged_in"
                  ? "bg-emerald-700 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Sudah Login ({membersLoggedInCount})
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
              Belum Login ({members.length - membersLoggedInCount})
            </button>
          </div>
        </div>

        {filteredMembers.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              {members.length === 0
                ? "Belum ada data anggota terdaftar."
                : "Tidak ada data anggota sesuai filter atau pencarian."}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Gunakan tombol <strong>Tambah Anggota</strong> untuk input satu
              per satu, atau klik <strong>Upload Excel Nominatif</strong> untuk
              mengimpor daftar personel sekaligus.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-army-900 text-white text-xs">
                  <th className="px-3 py-3 text-center w-12 font-bold">NO</th>
                  <th className="px-3 py-3 text-left font-bold">NAMA</th>
                  <th className="px-3 py-3 text-left font-bold">
                    PANGKAT/KORP
                  </th>
                  <th className="px-3 py-3 text-left font-bold">NRP</th>
                  <th className="px-3 py-3 text-left font-bold">DESA TUGAS</th>
                  <th className="px-3 py-3 text-left font-bold">STATUS LOGIN</th>
                  <th className="px-3 py-3 text-center font-bold">
                    LAPORAN HARIAN
                  </th>
                  <th className="px-3 py-3 text-center w-40 font-bold">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredMembers.map((m, idx) => {
                  const memberLoggedIn = hasLoggedIn(m);
                  const lastLoginText = formatWaktuLogin(m.last_login_at);
                  const reportCount = reportCountByUser.get(m.id) || 0;
                  return (
                    <tr key={m.id} className="hover:bg-army-50/50 transition">
                      <td className="px-3 py-2.5 text-center font-medium text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {formatNamaPersonel(m)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {m.pangkat || "-"}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-800">
                        {m.nrp}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {m.desa || m.ket || "-"}
                      </td>
                      <td className="px-3 py-2.5">
                        {memberLoggedIn ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                              <UserCheck className="w-3 h-3" />
                              Sudah Login
                            </span>
                            {lastLoginText && (
                              <p className="text-[11px] text-slate-500">
                                {lastLoginText}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                            Belum Login (Siap NRP)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {onViewDailyReports ? (
                          <button
                            type="button"
                            onClick={() => onViewDailyReports(m.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-army-50 hover:bg-army-100 text-army-800 text-xs font-semibold transition"
                            title="Lihat semua laporan harian Babinsa ini"
                          >
                            <ClipboardList className="w-3.5 h-3.5" />
                            {reportCount} Giat
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-slate-700">
                            {reportCount} Giat
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1">
                          {onViewDailyReports && (
                            <button
                              type="button"
                              onClick={() => onViewDailyReports(m.id)}
                              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 transition"
                              title="Lihat Laporan Harian"
                            >
                              <ClipboardList className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReportForBabinsa(m.id)}
                            className="p-1.5 rounded-lg text-army-700 hover:bg-army-100 transition"
                            title="Lihat Laporan & Pertelaan Resmi"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(m)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-army-800 hover:bg-slate-100 transition"
                            title="Edit Anggota"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(m)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
                            title="Hapus Anggota"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

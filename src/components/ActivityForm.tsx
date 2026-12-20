"use client";

import React, { useEffect, useState } from "react";
import {
  Camera,
  MapPin,
  Plus,
  Trash2,
  CheckCircle2,
  Loader2,
  Image as ImageIcon,
  Clock,
  X,
} from "lucide-react";
import {
  Activity,
  BIAYA_PRESETS,
  BiayaItem,
  KATEGORI_LIST,
  KategoriKegiatan,
  Profile,
  formatNamaPersonel,
  formatRupiahCurrency,
  getCurrentTimeHHMM,
  getTodayISO,
} from "@/types";
import { processActivityPhoto } from "@/lib/watermark";
import { repository } from "@/lib/repository";

interface ActivityFormProps {
  profile: Profile;
  editingActivity?: Activity | null;
  onSaved: (activity: Activity) => void;
  onCancel?: () => void;
}

export default function ActivityForm({
  profile,
  editingActivity,
  onSaved,
  onCancel,
}: ActivityFormProps) {
  const [tanggal, setTanggal] = useState(
    editingActivity?.tanggal || getTodayISO()
  );
  const [waktuAbsen, setWaktuAbsen] = useState(
    editingActivity?.waktu_absen || getCurrentTimeHHMM()
  );
  const [kategori, setKategori] = useState<KategoriKegiatan>(
    editingActivity?.kategori || "Komsos"
  );
  const [uraian, setUraian] = useState(editingActivity?.uraian || "");
  const [lokasiTeks, setLokasiTeks] = useState(
    editingActivity?.lokasi_teks || ""
  );
  const [latitude, setLatitude] = useState<number | null>(
    editingActivity?.latitude ?? null
  );
  const [longitude, setLongitude] = useState<number | null>(
    editingActivity?.longitude ?? null
  );
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >(editingActivity?.latitude ? "ready" : "idle");

  const [applyWatermark, setApplyWatermark] = useState(true);
  const [fotoDataUrl, setFotoDataUrl] = useState<string | null>(
    editingActivity?.foto_url || null
  );
  const [processingPhoto, setProcessingPhoto] = useState(false);

  const [biayaItems, setBiayaItems] = useState<BiayaItem[]>(
    editingActivity?.biaya_items?.length
      ? editingActivity.biaya_items
      : BIAYA_PRESETS[0].items.map((item) => ({ ...item }))
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const totalBiaya = biayaItems.reduce(
    (sum, item) => sum + (Number(item.nominal) || 0),
    0
  );

  // Ambil koordinat GPS otomatis saat form absen baru dibuka
  useEffect(() => {
    if (!editingActivity) {
      captureGps();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function captureGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("error");
      return;
    }
    setGpsStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setGpsStatus("ready");
      },
      () => {
        setGpsStatus("error");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleSelectCategory(kat: KategoriKegiatan) {
    setKategori(kat);
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setProcessingPhoto(true);
    try {
      const processed = await processActivityPhoto(
        file,
        {
          koramil: profile.koramil,
          namaLengkap: formatNamaPersonel(profile),
          lokasi: lokasiTeks || `${profile.desa}, ${profile.kecamatan}`,
          tanggal,
          waktu: waktuAbsen,
          latitude,
          longitude,
        },
        applyWatermark
      );
      setFotoDataUrl(processed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memproses foto dokumentasi."
      );
    } finally {
      setProcessingPhoto(false);
    }
  }

  function applyPreset(presetItems: BiayaItem[]) {
    setBiayaItems(presetItems.map((i) => ({ ...i })));
  }

  function updateBiayaItem(
    index: number,
    field: keyof BiayaItem,
    value: string
  ) {
    setBiayaItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        if (field === "nominal") {
          const clean = Number(value.replace(/[^0-9]/g, "")) || 0;
          return { ...item, nominal: clean };
        }
        return { ...item, nama: value };
      })
    );
  }

  function addBiayaItem() {
    setBiayaItems((prev) => [...prev, { nama: "", nominal: 0 }]);
  }

  function removeBiayaItem(index: number) {
    setBiayaItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!uraian.trim()) {
      setError("Uraian kegiatan wajib diisi.");
      return;
    }

    const cleanedBiaya = biayaItems.filter(
      (b) => b.nama.trim() !== "" || b.nominal > 0
    );

    setSubmitting(true);
    try {
      let saved: Activity;
      if (editingActivity) {
        saved = await repository.updateActivity(editingActivity.id, {
          tanggal,
          waktu_absen: waktuAbsen,
          kategori,
          uraian: uraian.trim(),
          foto_url: fotoDataUrl,
          lokasi_teks: lokasiTeks.trim(),
          biaya_items: cleanedBiaya,
          total_biaya: totalBiaya,
          status_verifikasi:
            editingActivity.status_verifikasi === "revisi"
              ? "menunggu"
              : editingActivity.status_verifikasi,
        });
      } else {
        saved = await repository.createActivity({
          user_id: profile.id,
          tanggal,
          waktu_absen: waktuAbsen,
          kategori,
          uraian: uraian.trim(),
          foto_data_url: fotoDataUrl,
          latitude,
          longitude,
          lokasi_teks: lokasiTeks.trim(),
          biaya_items: cleanedBiaya,
          total_biaya: totalBiaya,
        });
      }
      onSaved(saved);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan kegiatan harian."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Header Info */}
      <div className="bg-loreng-banner text-white rounded-2xl p-4 border border-brass-500/35 flex items-center justify-between gap-3 shadow-md">
        <div>
          <p className="text-xs text-brass-400 font-semibold uppercase tracking-wider">
            {editingActivity
              ? "Perbarui Laporan Kegiatan"
              : "Absen & Input Kegiatan Terintegrasi"}
          </p>
          <h2 className="text-base font-bold mt-0.5">
            {formatNamaPersonel(profile)} • {profile.desa}
          </h2>
          <p className="text-xs text-army-200 mt-0.5 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>
              Tercatat otomatis sebagai absensi kehadiran pada {waktuAbsen} WIB
            </span>
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Tanggal, Jam, & GPS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tanggal Kegiatan
            </label>
            <input
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Jam Absen (WIB)
            </label>
            <input
              type="time"
              required
              value={waktuAbsen}
              onChange={(e) => setWaktuAbsen(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 text-xs">
            <MapPin
              className={`w-4 h-4 shrink-0 ${
                gpsStatus === "ready" ? "text-emerald-600" : "text-slate-400"
              }`}
            />
            {gpsStatus === "loading" && (
              <span className="text-slate-500">Mendeteksi lokasi GPS...</span>
            )}
            {gpsStatus === "ready" && latitude !== null && longitude !== null && (
              <span className="text-emerald-700 font-medium">
                GPS Terkunci: {latitude.toFixed(5)}, {longitude.toFixed(5)}
              </span>
            )}
            {gpsStatus === "error" && (
              <span className="text-amber-700">
                GPS tidak aktif (tetap bisa lanjut menggunakan nama lokasi desa).
              </span>
            )}
            {gpsStatus === "idle" && (
              <span className="text-slate-500">Lokasi GPS belum diambil.</span>
            )}
          </div>
          <button
            type="button"
            onClick={captureGps}
            className="text-xs font-semibold text-army-700 hover:text-army-900 bg-army-50 hover:bg-army-100 px-3 py-1.5 rounded-lg self-start sm:self-auto transition"
          >
            Perbarui GPS
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Lokasi Kegiatan
          </label>
          <input
            type="text"
            value={lokasiTeks}
            onChange={(e) => setLokasiTeks(e.target.value)}
            placeholder="Masukkan lokasi kegiatan"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Kategori & Uraian Kegiatan */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            Jenis Kegiatan
          </label>
          <div className="flex flex-wrap gap-1.5">
            {KATEGORI_LIST.map((kat) => (
              <button
                key={kat}
                type="button"
                onClick={() => handleSelectCategory(kat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition border ${
                  kategori === kat
                    ? "bg-army-800 text-white border-army-800 shadow-sm"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-army-400"
                }`}
              >
                {kat}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Uraian Kegiatan (Kolom &quot;KEGIATAN&quot; di Laporan)
          </label>
          <textarea
            rows={3}
            required
            value={uraian}
            onChange={(e) => setUraian(e.target.value)}
            placeholder="Tulis uraian kegiatan yang dilaksanakan..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Dokumentasi Foto + Auto Watermark */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-700">
            Foto Dokumentasi (Kolom &quot;DOKUMENTASI&quot;)
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={applyWatermark}
              onChange={(e) => setApplyWatermark(e.target.checked)}
              className="rounded border-slate-300 text-army-700 focus:ring-army-600"
            />
            <span>Watermark GPS &amp; Waktu</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-army-800 hover:bg-army-700 text-white text-xs font-semibold cursor-pointer transition">
            <Camera className="w-4 h-4" />
            <span>Ambil Foto Kamera</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </label>
          <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer transition border border-slate-200">
            <ImageIcon className="w-4 h-4" />
            <span>Pilih dari Galeri</span>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </label>
        </div>

        {processingPhoto && (
          <div className="flex items-center justify-center gap-2 py-6 text-xs text-army-700 bg-army-50 rounded-xl">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Memproses &amp; menambahkan stempel GPS pada foto...</span>
          </div>
        )}

        {fotoDataUrl && !processingPhoto && (
          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fotoDataUrl}
              alt="Preview dokumentasi kegiatan"
              className="w-full max-h-64 object-cover"
            />
            <button
              type="button"
              onClick={() => setFotoDataUrl(null)}
              className="absolute top-2 right-2 bg-black/65 hover:bg-black/85 text-white p-1.5 rounded-lg text-xs flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Rincian Biaya Operasional (Kolom KETERANGAN) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-700">
            Rincian Biaya Operasional (Kolom &quot;KETERANGAN&quot;)
          </label>
          <span className="text-xs font-bold text-army-800 bg-army-100 px-2.5 py-0.5 rounded-full">
            Jumlah: {formatRupiahCurrency(totalBiaya)}
          </span>
        </div>

        {/* Preset Cepat */}
        <div className="flex flex-wrap gap-1.5">
          {BIAYA_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.items)}
              className="text-left px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-semibold text-amber-900 transition"
              title={preset.description}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Daftar Item */}
        <div className="space-y-2">
          {biayaItems.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={item.nama}
                onChange={(e) => updateBiayaItem(idx, "nama", e.target.value)}
                placeholder="Nama item (mis. BBM, Kopi, Rokok)"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-army-600 focus:outline-none"
              />
              <div className="relative w-32 sm:w-36">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-medium">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={item.nominal ? item.nominal.toLocaleString("id-ID") : ""}
                  onChange={(e) =>
                    updateBiayaItem(idx, "nominal", e.target.value)
                  }
                  placeholder="0"
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-sm text-right font-medium focus:ring-2 focus:ring-army-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => removeBiayaItem(idx)}
                className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                aria-label="Hapus item"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={addBiayaItem}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-army-700 hover:text-army-900 py-1"
        >
          <Plus className="w-4 h-4" />
          Tambah Item Biaya
        </button>
      </div>

      {/* Tombol Simpan */}
      <div className="flex items-center gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50 transition"
          >
            Batal
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || processingPhoto}
          className="flex-[2] py-3 px-4 rounded-xl bg-army-800 hover:bg-army-700 text-white font-semibold text-sm shadow-lg shadow-army-900/20 flex items-center justify-center gap-2 transition disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          <span>
            {editingActivity
              ? "Simpan Perubahan"
              : "Kirim Absen & Simpan Kegiatan"}
          </span>
        </button>
      </div>
    </form>
  );
}

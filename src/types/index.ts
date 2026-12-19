export type UserRole = "babinsa" | "admin";

export type VerificationStatus = "menunggu" | "disetujui" | "revisi";

export type KategoriKegiatan =
  | "Komsos"
  | "Wasbang"
  | "Sosialisasi"
  | "Bakti TNI"
  | "Rapat"
  | "Monitoring Wilayah"
  | "Lainnya";

export const DEFAULT_KODIM = "KOMANDO DISTRIK MILITER 0625/PANGANDARAN";
export const DEFAULT_KORAMIL = "KOMANDO RAYON MILITER 2502/CIJULANG";
export const DEFAULT_TEMPAT_TTD = "Cijulang";

export type AccountSource = "account" | "nominatif";

export interface Profile {
  id: string;
  email: string;
  role: UserRole;
  nama: string;
  pangkat: string; // PANGKAT/KORP sesuai format Nominatif
  nrp: string;
  ket?: string; // KET sesuai format Nominatif (mis. Babinsa Ds. Cimerak, Batuud, dll.)
  kodim: string;
  koramil: string;
  desa: string;
  kecamatan: string;
  tempat_ttd: string;
  no_hp?: string;
  aktif?: boolean;
  has_account?: boolean;
  account_source?: AccountSource;
  created_at?: string;
}

export interface MemberInput {
  nama: string;
  pangkat: string; // PANGKAT/KORP
  nrp: string;
  ket: string; // KET
  desa?: string;
  kecamatan?: string;
  role?: UserRole;
  no_hp?: string;
}

export interface BiayaItem {
  nama: string;
  nominal: number;
}

export interface Activity {
  id: string;
  user_id: string;
  tanggal: string; // YYYY-MM-DD
  waktu_absen: string; // HH:mm
  kategori: KategoriKegiatan;
  uraian: string;
  foto_url: string | null;
  latitude: number | null;
  longitude: number | null;
  lokasi_teks: string;
  biaya_items: BiayaItem[];
  total_biaya: number;
  status_verifikasi: VerificationStatus;
  catatan_admin?: string;
  created_at: string;
  updated_at?: string;
}

export interface BiayaPreset {
  id: string;
  label: string;
  description: string;
  items: BiayaItem[];
}

export const BIAYA_PRESETS: BiayaPreset[] = [
  {
    id: "paket-lengkap",
    label: "Paket Lengkap (Rp 45.000)",
    description: "BBM 15.000 + Kopi 10.000 + Rokok 20.000",
    items: [
      { nama: "BBM", nominal: 15000 },
      { nama: "Kopi", nominal: 10000 },
      { nama: "Rokok", nominal: 20000 },
    ],
  },
  {
    id: "bbm-penuh",
    label: "BBM Saja (Rp 45.000)",
    description: "BBM 45.000",
    items: [{ nama: "BBM", nominal: 45000 }],
  },
  {
    id: "bbm-kopi",
    label: "BBM + Konsumsi (Rp 30.000)",
    description: "BBM 15.000 + Konsumsi 15.000",
    items: [
      { nama: "BBM", nominal: 15000 },
      { nama: "Konsumsi", nominal: 15000 },
    ],
  },
];

export const KATEGORI_LIST: KategoriKegiatan[] = [
  "Komsos",
  "Wasbang",
  "Sosialisasi",
  "Bakti TNI",
  "Rapat",
  "Monitoring Wilayah",
  "Lainnya",
];

export const BULAN_INDONESIA = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export function formatRupiahNumber(amount: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(amount || 0));
}

export function formatRupiahCurrency(amount: number): string {
  return "Rp " + new Intl.NumberFormat("id-ID").format(Math.round(amount || 0));
}

export function formatTanggalLaporan(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  return `${month}/${day}/${year}`;
}

export function formatTanggalIndo(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const monthName = BULAN_INDONESIA[monthIdx] || "";
  return `${day} ${monthName} ${year}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

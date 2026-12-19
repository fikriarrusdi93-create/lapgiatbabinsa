import {
  Activity,
  DEFAULT_KODIM,
  DEFAULT_KORAMIL,
  DEFAULT_TEMPAT_TTD,
  Profile,
} from "@/types";

/**
 * Akun Admin Satuan default (tanpa nama personel bawaan).
 * Daftar anggota/Babinsa diisi melalui menu "Data Anggota" (input manual atau upload Excel Nominatif).
 */
export const DEFAULT_ADMIN_PROFILE: Profile = {
  id: "admin-koramil-2502",
  email: "admin@koramil2502.mil.id",
  role: "admin",
  nama: "Admin Koramil 2502/Cijulang",
  pangkat: "Admin Satuan",
  nrp: "-",
  ket: "Administrator Koramil 2502/Cijulang",
  kodim: DEFAULT_KODIM,
  koramil: DEFAULT_KORAMIL,
  desa: "Makoramil 2502",
  kecamatan: "Kec. Cijulang",
  tempat_ttd: DEFAULT_TEMPAT_TTD,
  no_hp: "",
  aktif: true,
  has_account: true,
  account_source: "account",
};

export const INITIAL_PROFILES: Profile[] = [DEFAULT_ADMIN_PROFILE];

export function buildInitialActivities(): Activity[] {
  return [];
}

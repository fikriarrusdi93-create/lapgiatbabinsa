import {
  Activity,
  DEFAULT_ADMIN_DESA,
  DEFAULT_ADMIN_KET,
  DEFAULT_ADMIN_NAMA,
  DEFAULT_ADMIN_NRP,
  DEFAULT_ADMIN_PANGKAT,
  DEFAULT_KODIM,
  DEFAULT_KORAMIL,
  DEFAULT_TEMPAT_TTD,
  Profile,
} from "@/types";

export interface NominatifSeedRow {
  nrp: string;
  nama: string;
  pangkat: string;
  role: "admin" | "babinsa";
  ket: string;
  desa: string;
  kecamatan: string;
}

/**
 * Daftar resmi NOMINATIF KORAMIL 2502/CIJULANG (KODIM 0625/PANGANDARAN).
 * Didaftarkan otomatis ke database sebagai akun login berbasis NRP.
 */
export const NOMINATIF_KORAMIL_2502: NominatifSeedRow[] = [
  {
    nrp: DEFAULT_ADMIN_NRP,
    nama: DEFAULT_ADMIN_NAMA,
    pangkat: DEFAULT_ADMIN_PANGKAT,
    role: "admin",
    ket: DEFAULT_ADMIN_KET,
    desa: DEFAULT_ADMIN_DESA,
    kecamatan: "Kec. Cijulang",
  },
  {
    nrp: "21070394930488",
    nama: "HR. Andriyono",
    pangkat: "Serma",
    role: "babinsa",
    ket: "Babinsa Cimerak",
    desa: "Ds. Cimerak",
    kecamatan: "Kec. Cimerak",
  },
  {
    nrp: "31950090180673",
    nama: "Kurnia Ruswandi",
    pangkat: "Serma",
    role: "babinsa",
    ket: "Babinsa Cijulang",
    desa: "Ds. Cijulang",
    kecamatan: "Kec. Cijulang",
  },
  {
    nrp: "31970273070675",
    nama: "Dadang Sujana",
    pangkat: "Serma",
    role: "babinsa",
    ket: "Babinsa Kertayasa",
    desa: "Ds. Kertayasa",
    kecamatan: "Kec. Cijulang",
  },
  {
    nrp: "31990117880877",
    nama: "Agus Supriadi",
    pangkat: "Serka",
    role: "babinsa",
    ket: "Babinsa Batukaras",
    desa: "Ds. Batukaras",
    kecamatan: "Kec. Cijulang",
  },
  {
    nrp: "31010513100879",
    nama: "Sunarya",
    pangkat: "Serka",
    role: "babinsa",
    ket: "Babinsa Cibanten",
    desa: "Ds. Cibanten",
    kecamatan: "Kec. Cijulang",
  },
  {
    nrp: "31960557210775",
    nama: "Supriyanto",
    pangkat: "Sertu",
    role: "babinsa",
    ket: "Babinsa Sukajaya",
    desa: "Ds. Sukajaya",
    kecamatan: "Kec. Cimerak",
  },
  {
    nrp: "31980185030276",
    nama: "Yudi Hartono",
    pangkat: "Sertu",
    role: "babinsa",
    ket: "Babinsa Limusgede",
    desa: "Ds. Limusgede",
    kecamatan: "Kec. Cimerak",
  },
  {
    nrp: "31040581141082",
    nama: "Enjang Badru Zaman",
    pangkat: "Sertu",
    role: "babinsa",
    ket: "Babinsa Legokjawa",
    desa: "Ds. Legokjawa",
    kecamatan: "Kec. Cimerak",
  },
  {
    nrp: "31960574950877",
    nama: "Agus Heryana",
    pangkat: "Kopka",
    role: "babinsa",
    ket: "Babinsa Masawah",
    desa: "Ds. Masawah",
    kecamatan: "Kec. Cimerak",
  },
  {
    nrp: "31020566980783",
    nama: "Ade Supriadi",
    pangkat: "Kopka",
    role: "babinsa",
    ket: "Babinsa Ciakar",
    desa: "Ds. Ciakar",
    kecamatan: "Kec. Cijulang",
  },
  {
    nrp: "31020500481280",
    nama: "Muchsin",
    pangkat: "Kopka",
    role: "babinsa",
    ket: "Babinsa Kertaharja",
    desa: "Ds. Kertaharja",
    kecamatan: "Kec. Cimerak",
  },
  {
    nrp: "31030558550484",
    nama: "Hendri Sahudiniawan",
    pangkat: "Kopka",
    role: "babinsa",
    ket: "Babinsa Kertamukti",
    desa: "Ds. Kertamukti",
    kecamatan: "Kec. Cimerak",
  },
  {
    nrp: "31040099920882",
    nama: "Tri Handono",
    pangkat: "Koptu",
    role: "babinsa",
    ket: "Babinsa Mekarsari",
    desa: "Ds. Mekarsari",
    kecamatan: "Kec. Cimerak",
  },
  {
    nrp: "31050695160484",
    nama: "Saepuloh",
    pangkat: "Koptu",
    role: "babinsa",
    ket: "Babinsa Margacinta",
    desa: "Ds. Margacinta",
    kecamatan: "Kec. Cijulang",
  },
  {
    nrp: "31071316451286",
    nama: "Toha",
    pangkat: "Koptu",
    role: "babinsa",
    ket: "Babinsa Sindangsari",
    desa: "Ds. Sindangsari",
    kecamatan: "Kec. Cimerak",
  },
];

export function buildProfileFromSeed(row: NominatifSeedRow): Profile {
  return {
    id: row.role === "admin" ? `admin-${row.nrp}` : `babinsa-${row.nrp}`,
    email: `${row.nrp}@koramil2502.mil.id`,
    role: row.role,
    nama: row.nama,
    pangkat: row.pangkat,
    nrp: row.nrp,
    ket: row.ket,
    kodim: DEFAULT_KODIM,
    koramil: DEFAULT_KORAMIL,
    desa: row.desa,
    kecamatan: row.kecamatan,
    tempat_ttd: DEFAULT_TEMPAT_TTD,
    no_hp: "",
    aktif: true,
    has_account: true,
    account_source: "account",
    last_login_at: null,
    login_count: 0,
  };
}

export const INITIAL_PROFILES: Profile[] = NOMINATIF_KORAMIL_2502.map(
  buildProfileFromSeed
);

export const DEFAULT_ADMIN_PROFILE: Profile = INITIAL_PROFILES[0];

export function buildInitialActivities(): Activity[] {
  return [];
}

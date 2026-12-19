import {
  Activity,
  BiayaItem,
  DEFAULT_KODIM,
  DEFAULT_KORAMIL,
  DEFAULT_TEMPAT_TTD,
  KategoriKegiatan,
  MemberInput,
  Profile,
  VerificationStatus,
} from "@/types";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import {
  buildInitialActivities,
  DEFAULT_ADMIN_PROFILE,
  INITIAL_PROFILES,
} from "./demo-data";

// Versi v2 agar data contoh lama otomatis bersih dari browser
const LS_PROFILES_KEY = "sibabinsa_profiles_v2";
const LS_ACTIVITIES_KEY = "sibabinsa_activities_v2";
const LS_SESSION_USER_KEY = "sibabinsa_session_user_v2";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function normalizeLocalProfile(p: Profile): Profile {
  const hasAccount =
    typeof p.has_account === "boolean"
      ? p.has_account
      : p.role === "admin" || !p.id.startsWith("anggota-");
  const accountSource =
    p.account_source || (hasAccount ? "account" : "nominatif");
  return {
    ...p,
    has_account: hasAccount,
    account_source: accountSource,
  };
}

function readLocalProfiles(): Profile[] {
  if (!isBrowser()) return INITIAL_PROFILES;
  try {
    const raw = window.localStorage.getItem(LS_PROFILES_KEY);
    if (!raw) {
      window.localStorage.setItem(
        LS_PROFILES_KEY,
        JSON.stringify(INITIAL_PROFILES)
      );
      return INITIAL_PROFILES;
    }
    const parsed = (JSON.parse(raw) as Profile[]).map(normalizeLocalProfile);
    if (!parsed.some((p) => p.role === "admin")) {
      parsed.unshift(DEFAULT_ADMIN_PROFILE);
      window.localStorage.setItem(LS_PROFILES_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return INITIAL_PROFILES;
  }
}

function writeLocalProfiles(profiles: Profile[]): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(LS_PROFILES_KEY, JSON.stringify(profiles));
}

function readLocalActivities(): Activity[] {
  if (!isBrowser()) return buildInitialActivities();
  try {
    const raw = window.localStorage.getItem(LS_ACTIVITIES_KEY);
    if (!raw) {
      const seed = buildInitialActivities();
      window.localStorage.setItem(LS_ACTIVITIES_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as Activity[];
  } catch {
    return buildInitialActivities();
  }
}

function writeLocalActivities(activities: Activity[]): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(LS_ACTIVITIES_KEY, JSON.stringify(activities));
}

function extractDesaFromKet(ket: string): { desa: string; kecamatan: string } {
  const cleaned = (ket || "").trim();
  if (!cleaned) {
    return { desa: "Wilayah Binaan", kecamatan: "Kec. Cijulang" };
  }
  const kecMatch = cleaned.match(/(Kec\.?\s+[A-Za-z\s]+)/i);
  const dsMatch = cleaned.match(/(Ds\.?\s+[A-Za-z\s]+|Desa\s+[A-Za-z\s]+)/i);
  const desa = dsMatch
    ? dsMatch[1].replace(/\s*Kec\.?.*$/i, "").trim()
    : cleaned;
  const kecamatan = kecMatch ? kecMatch[1].trim() : "Kec. Cijulang";
  return { desa, kecamatan };
}

export interface CreateActivityInput {
  user_id: string;
  tanggal: string;
  waktu_absen: string;
  kategori: KategoriKegiatan;
  uraian: string;
  foto_data_url: string | null;
  latitude: number | null;
  longitude: number | null;
  lokasi_teks: string;
  biaya_items: BiayaItem[];
  total_biaya: number;
}

export interface RegisterInput {
  email: string;
  password: string;
  role: "babinsa" | "admin";
  nama: string;
  pangkat: string;
  nrp: string;
  ket?: string;
  desa: string;
  kecamatan: string;
  kodim: string;
  koramil: string;
  tempat_ttd: string;
}

export interface BulkImportResult {
  added: number;
  updated: number;
  skipped: number;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const arr = dataUrl.split(",");
  const mimeMatch = arr[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], { type: mime });
}

function normalizeNrp(nrp: string): string {
  return (nrp || "").replace(/\s+/g, "").trim();
}

export const repository = {
  isCloudMode(): boolean {
    return isSupabaseConfigured;
  },

  async getCurrentProfile(): Promise<Profile | null> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      if (!isBrowser()) return null;
      const userId = window.localStorage.getItem(LS_SESSION_USER_KEY);
      if (!userId) return null;
      const profiles = readLocalProfiles();
      return profiles.find((p) => p.id === userId) || null;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (error || !data) return null;
    return {
      ...(data as Profile),
      has_account: true,
      account_source: "account",
    };
  },

  async loginAsAdminLocal(): Promise<Profile> {
    const profiles = readLocalProfiles();
    const admin =
      profiles.find((p) => p.role === "admin") || DEFAULT_ADMIN_PROFILE;
    if (isBrowser()) {
      window.localStorage.setItem(LS_SESSION_USER_KEY, admin.id);
    }
    return admin;
  },

  async loginWithNrp(nrpInput: string): Promise<Profile> {
    const targetNrp = normalizeNrp(nrpInput);
    if (!targetNrp) {
      throw new Error("Silakan masukkan NRP anggota.");
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      const profiles = readLocalProfiles();
      const foundIdx = profiles.findIndex(
        (p) => normalizeNrp(p.nrp) === targetNrp && p.role === "babinsa"
      );
      if (foundIdx === -1) {
        throw new Error(
          `NRP "${targetNrp}" belum terdaftar di Data Anggota. Minta Admin Koramil menambah anggota atau upload Excel Nominatif terlebih dahulu.`
        );
      }
      const found = profiles[foundIdx];
      if (!found.has_account) {
        profiles[foundIdx] = {
          ...found,
          has_account: true,
          account_source: "account",
          created_at: found.created_at || new Date().toISOString(),
        };
        writeLocalProfiles(profiles);
      }
      if (isBrowser()) {
        window.localStorage.setItem(LS_SESSION_USER_KEY, profiles[foundIdx].id);
      }
      return profiles[foundIdx];
    }

    // Pada mode Supabase, cek tabel anggota untuk memberi informasi yang jelas
    const { data } = await supabase
      .from("anggota")
      .select("*")
      .eq("nrp", targetNrp)
      .maybeSingle();

    if (!data) {
      throw new Error(
        `NRP "${targetNrp}" belum ada di daftar Nominatif Koramil. Hubungi Admin Satuan.`
      );
    }

    throw new Error(
      `Anggota ${data.pangkat} ${data.nama} ditemukan. Pada mode Supabase Cloud, silakan masuk menggunakan Email & Kata Sandi akun Anda.`
    );
  },

  async loginWithEmail(email: string, password: string): Promise<Profile> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const profiles = readLocalProfiles();
      const found = profiles.find(
        (p) => p.email.toLowerCase() === email.trim().toLowerCase()
      );
      if (!found) {
        throw new Error(
          "Email tidak ditemukan. Gunakan tombol Masuk Admin Satuan atau login dengan NRP anggota."
        );
      }
      if (isBrowser()) {
        window.localStorage.setItem(LS_SESSION_USER_KEY, found.id);
      }
      return found;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error("Gagal memuat sesi pengguna.");

    const { data: profile, error: profError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    if (profError || !profile) {
      throw new Error(
        "Profil personel belum tersedia di database. Pastikan skema SQL sudah dijalankan."
      );
    }
    return {
      ...(profile as Profile),
      has_account: true,
      account_source: "account",
    };
  },

  async register(input: RegisterInput): Promise<Profile> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const profiles = readLocalProfiles();
      const emailClean = input.email.trim().toLowerCase();
      const nrpClean = normalizeNrp(input.nrp);

      // Cek apakah ada data nominatif lokal dengan NRP sama untuk digabungkan
      const existingNrpIdx = nrpClean
        ? profiles.findIndex(
            (p) => normalizeNrp(p.nrp) === nrpClean && p.role === input.role
          )
        : -1;

      if (
        profiles.some(
          (p, idx) =>
            idx !== existingNrpIdx && p.email.toLowerCase() === emailClean
        )
      ) {
        throw new Error("Email sudah terdaftar.");
      }

      if (existingNrpIdx >= 0 && profiles[existingNrpIdx].has_account) {
        throw new Error(
          `NRP ${nrpClean} sudah memiliki akun aktif. Silakan masuk menggunakan NRP atau Email Anda.`
        );
      }

      const nowIso = new Date().toISOString();
      if (existingNrpIdx >= 0) {
        const upgraded: Profile = {
          ...profiles[existingNrpIdx],
          email: input.email.trim(),
          role: input.role,
          nama: input.nama.trim(),
          pangkat: input.pangkat.trim(),
          nrp: nrpClean,
          ket: (input.ket || input.desa || profiles[existingNrpIdx].ket || "").trim(),
          desa: input.desa.trim(),
          kecamatan: input.kecamatan.trim(),
          kodim: input.kodim.trim() || DEFAULT_KODIM,
          koramil: input.koramil.trim() || DEFAULT_KORAMIL,
          tempat_ttd: input.tempat_ttd.trim() || DEFAULT_TEMPAT_TTD,
          aktif: true,
          has_account: true,
          account_source: "account",
          created_at: profiles[existingNrpIdx].created_at || nowIso,
        };
        profiles[existingNrpIdx] = upgraded;
        writeLocalProfiles(profiles);
        if (isBrowser()) {
          window.localStorage.setItem(LS_SESSION_USER_KEY, upgraded.id);
        }
        return upgraded;
      }

      const newProfile: Profile = {
        id: `member-${Date.now()}`,
        email: input.email.trim(),
        role: input.role,
        nama: input.nama.trim(),
        pangkat: input.pangkat.trim(),
        nrp: nrpClean,
        ket: (input.ket || input.desa || "").trim(),
        desa: input.desa.trim(),
        kecamatan: input.kecamatan.trim(),
        kodim: input.kodim.trim() || DEFAULT_KODIM,
        koramil: input.koramil.trim() || DEFAULT_KORAMIL,
        tempat_ttd: input.tempat_ttd.trim() || DEFAULT_TEMPAT_TTD,
        aktif: true,
        has_account: true,
        account_source: "account",
        created_at: nowIso,
      };
      profiles.push(newProfile);
      writeLocalProfiles(profiles);
      if (isBrowser()) {
        window.localStorage.setItem(LS_SESSION_USER_KEY, newProfile.id);
      }
      return newProfile;
    }

    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          role: input.role,
          nama: input.nama.trim(),
          pangkat: input.pangkat.trim(),
          nrp: normalizeNrp(input.nrp),
          ket: (input.ket || input.desa || "").trim(),
          desa: input.desa.trim(),
          kecamatan: input.kecamatan.trim(),
          kodim: input.kodim.trim() || DEFAULT_KODIM,
          koramil: input.koramil.trim() || DEFAULT_KORAMIL,
          tempat_ttd: input.tempat_ttd.trim() || DEFAULT_TEMPAT_TTD,
        },
      },
    });
    if (error) throw new Error(error.message);
    if (!data.user) {
      throw new Error("Pendaftaran gagal. Silakan coba lagi.");
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    if (profile) {
      return {
        ...(profile as Profile),
        has_account: true,
        account_source: "account",
      };
    }

    return {
      id: data.user.id,
      email: input.email.trim(),
      role: input.role,
      nama: input.nama.trim(),
      pangkat: input.pangkat.trim(),
      nrp: normalizeNrp(input.nrp),
      ket: (input.ket || input.desa || "").trim(),
      desa: input.desa.trim(),
      kecamatan: input.kecamatan.trim(),
      kodim: input.kodim.trim() || DEFAULT_KODIM,
      koramil: input.koramil.trim() || DEFAULT_KORAMIL,
      tempat_ttd: input.tempat_ttd.trim() || DEFAULT_TEMPAT_TTD,
      aktif: true,
      has_account: true,
      account_source: "account",
      created_at: new Date().toISOString(),
    };
  },

  async logout(): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      if (isBrowser()) {
        window.localStorage.removeItem(LS_SESSION_USER_KEY);
      }
      return;
    }
    await supabase.auth.signOut();
  },

  async listProfiles(): Promise<Profile[]> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return readLocalProfiles();
    }

    // Gabungkan data akun profiles (sudah punya akun) + daftar nominatif anggota di Supabase
    const [
      { data: profs, error: profsError },
      { data: anggotaList, error: anggotaError },
    ] = await Promise.all([
      supabase.from("profiles").select("*").order("nama", { ascending: true }),
      supabase.from("anggota").select("*").order("nama", { ascending: true }),
    ]);

    if (profsError) {
      throw new Error(
        `Gagal memuat daftar akun Babinsa: ${profsError.message}`
      );
    }

    const anggotaByNrp = new Map<string, Profile>();
    if (!anggotaError && anggotaList) {
      (anggotaList as Profile[]).forEach((ang) => {
        const key = normalizeNrp(ang.nrp);
        if (key) anggotaByNrp.set(key, ang);
      });
    }

    const result: Profile[] = ((profs || []) as Profile[]).map((prof) => {
      const nrpKey = normalizeNrp(prof.nrp);
      const matchedAnggota = nrpKey ? anggotaByNrp.get(nrpKey) : undefined;
      return {
        ...prof,
        ket: prof.ket || matchedAnggota?.ket || "",
        pangkat: prof.pangkat || matchedAnggota?.pangkat || "",
        no_hp: prof.no_hp || matchedAnggota?.no_hp || "",
        has_account: true,
        account_source: "account",
      };
    });

    const existingNrps = new Set(
      result.map((p) => normalizeNrp(p.nrp)).filter(Boolean)
    );

    if (!anggotaError && anggotaList) {
      (anggotaList as Profile[]).forEach((ang) => {
        const nrpKey = normalizeNrp(ang.nrp);
        if (!nrpKey || !existingNrps.has(nrpKey)) {
          result.push({
            ...ang,
            role: ang.role || "babinsa",
            has_account: false,
            account_source: "nominatif",
          });
        }
      });
    }

    return result;
  },

  async createMember(input: MemberInput): Promise<Profile> {
    const nrpClean = normalizeNrp(input.nrp);
    if (!input.nama.trim()) throw new Error("Nama anggota wajib diisi.");
    if (!nrpClean) throw new Error("NRP anggota wajib diisi.");

    const parsedWilayah = extractDesaFromKet(input.ket || "");
    const desa = (input.desa || parsedWilayah.desa).trim();
    const kecamatan = (input.kecamatan || parsedWilayah.kecamatan).trim();
    const role = input.role || "babinsa";

    const supabase = getSupabaseClient();
    if (!supabase) {
      const profiles = readLocalProfiles();
      if (profiles.some((p) => normalizeNrp(p.nrp) === nrpClean)) {
        throw new Error(`Anggota dengan NRP ${nrpClean} sudah terdaftar.`);
      }
      const created: Profile = {
        id: `anggota-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        email: `${nrpClean}@koramil2502.mil.id`,
        role,
        nama: input.nama.trim(),
        pangkat: input.pangkat.trim() || "-",
        nrp: nrpClean,
        ket: (input.ket || "").trim(),
        kodim: DEFAULT_KODIM,
        koramil: DEFAULT_KORAMIL,
        desa,
        kecamatan,
        tempat_ttd: DEFAULT_TEMPAT_TTD,
        no_hp: (input.no_hp || "").trim(),
        aktif: true,
        has_account: false,
        account_source: "nominatif",
        created_at: new Date().toISOString(),
      };
      profiles.push(created);
      writeLocalProfiles(profiles);
      return created;
    }

    const { data, error } = await supabase
      .from("anggota")
      .insert({
        email: `${nrpClean}@koramil2502.mil.id`,
        role,
        nama: input.nama.trim(),
        pangkat: input.pangkat.trim() || "-",
        nrp: nrpClean,
        ket: (input.ket || "").trim(),
        kodim: DEFAULT_KODIM,
        koramil: DEFAULT_KORAMIL,
        desa,
        kecamatan,
        tempat_ttd: DEFAULT_TEMPAT_TTD,
        no_hp: (input.no_hp || "").trim(),
      })
      .select("*")
      .single();

    if (error) {
      if (error.message.toLowerCase().includes("duplicate")) {
        throw new Error(`Anggota dengan NRP ${nrpClean} sudah terdaftar.`);
      }
      throw new Error(error.message);
    }
    return {
      ...(data as Profile),
      has_account: false,
      account_source: "nominatif",
    };
  },

  async bulkImportMembers(rows: MemberInput[]): Promise<BulkImportResult> {
    let added = 0;
    let updated = 0;
    let skipped = 0;

    const supabase = getSupabaseClient();
    if (!supabase) {
      const profiles = readLocalProfiles();
      for (const row of rows) {
        const nama = (row.nama || "").trim();
        const nrpClean = normalizeNrp(row.nrp || "");
        if (!nama || !nrpClean) {
          skipped++;
          continue;
        }
        const parsedWilayah = extractDesaFromKet(row.ket || "");
        const existingIdx = profiles.findIndex(
          (p) => normalizeNrp(p.nrp) === nrpClean
        );
        if (existingIdx >= 0) {
          profiles[existingIdx] = {
            ...profiles[existingIdx],
            nama,
            pangkat: (row.pangkat || "").trim() || profiles[existingIdx].pangkat,
            ket: (row.ket || "").trim(),
            desa: (row.desa || parsedWilayah.desa).trim(),
            kecamatan: (row.kecamatan || parsedWilayah.kecamatan).trim(),
          };
          updated++;
        } else {
          profiles.push({
            id: `anggota-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            email: `${nrpClean}@koramil2502.mil.id`,
            role: row.role || "babinsa",
            nama,
            pangkat: (row.pangkat || "").trim() || "-",
            nrp: nrpClean,
            ket: (row.ket || "").trim(),
            kodim: DEFAULT_KODIM,
            koramil: DEFAULT_KORAMIL,
            desa: (row.desa || parsedWilayah.desa).trim(),
            kecamatan: (row.kecamatan || parsedWilayah.kecamatan).trim(),
            tempat_ttd: DEFAULT_TEMPAT_TTD,
            aktif: true,
            has_account: false,
            account_source: "nominatif",
            created_at: new Date().toISOString(),
          });
          added++;
        }
      }
      writeLocalProfiles(profiles);
      return { added, updated, skipped };
    }

    for (const row of rows) {
      const nama = (row.nama || "").trim();
      const nrpClean = normalizeNrp(row.nrp || "");
      if (!nama || !nrpClean) {
        skipped++;
        continue;
      }
      const parsedWilayah = extractDesaFromKet(row.ket || "");
      const payload = {
        email: `${nrpClean}@koramil2502.mil.id`,
        role: row.role || "babinsa",
        nama,
        pangkat: (row.pangkat || "").trim() || "-",
        nrp: nrpClean,
        ket: (row.ket || "").trim(),
        kodim: DEFAULT_KODIM,
        koramil: DEFAULT_KORAMIL,
        desa: (row.desa || parsedWilayah.desa).trim(),
        kecamatan: (row.kecamatan || parsedWilayah.kecamatan).trim(),
        tempat_ttd: DEFAULT_TEMPAT_TTD,
      };

      const { data: existing } = await supabase
        .from("anggota")
        .select("id")
        .eq("nrp", nrpClean)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("anggota")
          .update(payload)
          .eq("id", existing.id);
        if (!error) updated++;
        else skipped++;
      } else {
        const { error } = await supabase.from("anggota").insert(payload);
        if (!error) added++;
        else skipped++;
      }
    }

    return { added, updated, skipped };
  },

  async deleteMember(id: string): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const profiles = readLocalProfiles().filter((p) => p.id !== id);
      writeLocalProfiles(profiles);
      return;
    }
    const { data, error } = await supabase
      .from("anggota")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      throw new Error(
        "Anggota ini sudah memiliki akun terdaftar di sistem. Untuk keamanan, penghapusan akun dilakukan melalui Supabase Auth."
      );
    }
  },

  async updateProfile(
    id: string,
    updates: Partial<Omit<Profile, "id" | "email">>
  ): Promise<Profile> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const profiles = readLocalProfiles();
      const idx = profiles.findIndex((p) => p.id === id);
      if (idx === -1) throw new Error("Profil tidak ditemukan.");
      profiles[idx] = { ...profiles[idx], ...updates };
      writeLocalProfiles(profiles);
      return profiles[idx];
    }

    // Hapus properti virtual client-only sebelum mengirim ke tabel Supabase
    const {
      has_account: _hasAccount,
      account_source: _accountSource,
      created_at: _createdAt,
      ...dbUpdates
    } = updates;
    void _hasAccount;
    void _accountSource;
    void _createdAt;

    // Coba update di tabel profiles dulu, jika tidak ada coba di tabel anggota
    const { data, error } = await supabase
      .from("profiles")
      .update(dbUpdates)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (!error && data) {
      return {
        ...(data as Profile),
        has_account: true,
        account_source: "account",
      };
    }

    const { data: anggotaData, error: angErr } = await supabase
      .from("anggota")
      .update(dbUpdates)
      .eq("id", id)
      .select("*")
      .single();

    if (angErr) throw new Error(angErr.message);
    return {
      ...(anggotaData as Profile),
      has_account: false,
      account_source: "nominatif",
    };
  },

  async listActivities(userId?: string): Promise<Activity[]> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const all = readLocalActivities();
      const filtered = userId ? all.filter((a) => a.user_id === userId) : all;
      return filtered.sort((a, b) =>
        a.tanggal === b.tanggal
          ? b.waktu_absen.localeCompare(a.waktu_absen)
          : b.tanggal.localeCompare(a.tanggal)
      );
    }

    let query = supabase
      .from("activities")
      .select("*")
      .order("tanggal", { ascending: false })
      .order("waktu_absen", { ascending: false });

    if (userId) {
      query = query.eq("user_id", userId);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []) as Activity[];
  },

  async createActivity(input: CreateActivityInput): Promise<Activity> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const all = readLocalActivities();
      const created: Activity = {
        id: `act-${Date.now()}`,
        user_id: input.user_id,
        tanggal: input.tanggal,
        waktu_absen: input.waktu_absen,
        kategori: input.kategori,
        uraian: input.uraian.trim(),
        foto_url: input.foto_data_url,
        latitude: input.latitude,
        longitude: input.longitude,
        lokasi_teks: input.lokasi_teks,
        biaya_items: input.biaya_items,
        total_biaya: input.total_biaya,
        status_verifikasi: "menunggu",
        catatan_admin: "",
        created_at: new Date().toISOString(),
      };
      all.unshift(created);
      writeLocalActivities(all);
      return created;
    }

    let fotoUrl: string | null = null;
    if (input.foto_data_url && input.foto_data_url.startsWith("data:")) {
      const blob = dataUrlToBlob(input.foto_data_url);
      const filePath = `${input.user_id}/${input.tanggal}_${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("dokumentasi")
        .upload(filePath, blob, {
          contentType: "image/jpeg",
          upsert: false,
        });
      if (uploadError) {
        throw new Error("Gagal mengunggah foto: " + uploadError.message);
      }
      const { data: pubData } = supabase.storage
        .from("dokumentasi")
        .getPublicUrl(filePath);
      fotoUrl = pubData.publicUrl;
    } else {
      fotoUrl = input.foto_data_url;
    }

    const { data, error } = await supabase
      .from("activities")
      .insert({
        user_id: input.user_id,
        tanggal: input.tanggal,
        waktu_absen: input.waktu_absen,
        kategori: input.kategori,
        uraian: input.uraian.trim(),
        foto_url: fotoUrl,
        latitude: input.latitude,
        longitude: input.longitude,
        lokasi_teks: input.lokasi_teks,
        biaya_items: input.biaya_items,
        total_biaya: input.total_biaya,
        status_verifikasi: "menunggu",
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data as Activity;
  },

  async updateActivity(
    id: string,
    updates: Partial<
      Pick<
        Activity,
        | "tanggal"
        | "waktu_absen"
        | "kategori"
        | "uraian"
        | "foto_url"
        | "biaya_items"
        | "total_biaya"
        | "lokasi_teks"
        | "status_verifikasi"
        | "catatan_admin"
      >
    >
  ): Promise<Activity> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const all = readLocalActivities();
      const idx = all.findIndex((a) => a.id === id);
      if (idx === -1) throw new Error("Kegiatan tidak ditemukan.");
      all[idx] = {
        ...all[idx],
        ...updates,
        updated_at: new Date().toISOString(),
      };
      writeLocalActivities(all);
      return all[idx];
    }

    let finalFotoUrl = updates.foto_url;
    if (finalFotoUrl && finalFotoUrl.startsWith("data:")) {
      const blob = dataUrlToBlob(finalFotoUrl);
      const filePath = `edit/${id}_${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("dokumentasi")
        .upload(filePath, blob, { contentType: "image/jpeg", upsert: true });
      if (!uploadError) {
        const { data: pubData } = supabase.storage
          .from("dokumentasi")
          .getPublicUrl(filePath);
        finalFotoUrl = pubData.publicUrl;
      }
    }

    const { data, error } = await supabase
      .from("activities")
      .update({
        ...updates,
        ...(finalFotoUrl !== undefined ? { foto_url: finalFotoUrl } : {}),
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Activity;
  },

  async verifyActivity(
    id: string,
    status: VerificationStatus,
    catatan_admin: string,
    verifierId: string
  ): Promise<Activity> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return this.updateActivity(id, {
        status_verifikasi: status,
        catatan_admin,
      });
    }

    const { data, error } = await supabase
      .from("activities")
      .update({
        status_verifikasi: status,
        catatan_admin,
        verified_by: verifierId,
        verified_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Activity;
  },

  async deleteActivity(id: string): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const all = readLocalActivities().filter((a) => a.id !== id);
      writeLocalActivities(all);
      return;
    }
    const { error } = await supabase.from("activities").delete().eq("id", id);
    if (error) throw new Error(error.message);
  },
};

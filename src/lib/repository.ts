import {
  Activity,
  BiayaItem,
  DEFAULT_ADMIN_NRP,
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
  buildProfileFromSeed,
  INITIAL_PROFILES,
  NOMINATIF_KORAMIL_2502,
} from "./demo-data";

const LS_PROFILES_KEY = "sibabinsa_profiles_v2";
const LS_ACTIVITIES_KEY = "sibabinsa_activities_v2";
const LS_SYNCED_LOCAL_ACT_KEY = "sibabinsa_synced_local_act_ids_v1";
const LS_SESSION_USER_KEY = "sibabinsa_session_user_v3";
const LS_SESSION_NRP_KEY = "sibabinsa_session_nrp_v3";
const LS_LEGACY_SESSION_USER_KEY = "sibabinsa_session_user_v2";

let cloudSeedPromise: Promise<void> | null = null;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function normalizeNrp(nrp: string): string {
  return (nrp || "").replace(/\s+/g, "").trim();
}

function nrpCompareKey(nrp: string): string {
  return (nrp || "").replace(/[^0-9A-Za-z]/g, "").toUpperCase();
}

function normalizePersonName(nama: string): string {
  return (nama || "")
    .replace(
      /^\s*(kapten\s+inf|letda|lettu|peltu|pelda|serma|serka|sertu|serda|kopka|koptu|kopda|praka|pratu|prada)\s+/i,
      ""
    )
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .toLowerCase();
}

function normalizeDesaName(desaOrKet: string): string {
  return (desaOrKet || "")
    .replace(/^\s*(babinsa\s+)?(ds\.?|desa)\s*/i, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .toLowerCase();
}

function formatDesaLabel(desaInput: string): string {
  const cleaned = (desaInput || "").trim();
  if (!cleaned) return "Wilayah Binaan";
  return cleaned;
}

function extractDesaFromKet(ket: string): { desa: string; kecamatan: string } {
  const cleaned = (ket || "").trim();
  if (!cleaned) {
    return { desa: "Wilayah Binaan", kecamatan: "Kec. Cijulang" };
  }
  const kecMatch = cleaned.match(/(Kec\.?\s+[A-Za-z\s]+)/i);
  const dsMatch = cleaned.match(/(Ds\.?\s+[A-Za-z\s]+|Desa\s+[A-Za-z\s]+)/i);
  if (dsMatch) {
    const desa = dsMatch[1].replace(/\s*Kec\.?.*$/i, "").trim();
    const kecamatan = kecMatch ? kecMatch[1].trim() : "Kec. Cijulang";
    return { desa, kecamatan };
  }
  const babinsaMatch = cleaned.match(/^babinsa\s+(.+)$/i);
  if (babinsaMatch) {
    const rawDesa = babinsaMatch[1].replace(/\s*Kec\.?.*$/i, "").trim();
    const titleDesa = rawDesa
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");
    const desa = /^ds\.?|^desa/i.test(titleDesa)
      ? titleDesa
      : `Ds. ${titleDesa}`;
    const kecamatan = kecMatch ? kecMatch[1].trim() : "Kec. Cijulang";
    return { desa, kecamatan };
  }
  return {
    desa: cleaned,
    kecamatan: kecMatch ? kecMatch[1].trim() : "Kec. Cijulang",
  };
}

function normalizeProfileRow(p: Profile): Profile {
  const nrpClean = normalizeNrp(p.nrp);
  const isDefaultAdmin = nrpClean === DEFAULT_ADMIN_NRP;
  return {
    ...p,
    nrp: nrpClean,
    role: isDefaultAdmin ? "admin" : p.role === "admin" ? "admin" : "babinsa",
    pangkat: (p.pangkat || "").trim(),
    desa: (p.desa || "Wilayah Binaan").trim(),
    kecamatan: (p.kecamatan || "Kec. Cijulang").trim(),
    kodim: (p.kodim || DEFAULT_KODIM).trim(),
    koramil: (p.koramil || DEFAULT_KORAMIL).trim(),
    tempat_ttd: (p.tempat_ttd || DEFAULT_TEMPAT_TTD).trim(),
    aktif: p.aktif !== false,
    has_account: p.has_account !== false,
    account_source: "account",
    last_login_at: p.last_login_at || null,
    login_count: typeof p.login_count === "number" ? p.login_count : 0,
    legacy_ids: p.legacy_ids ? Array.from(new Set(p.legacy_ids)) : undefined,
  };
}

function saveSession(profile: Profile): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(LS_SESSION_USER_KEY, profile.id);
  window.localStorage.setItem(LS_SESSION_NRP_KEY, normalizeNrp(profile.nrp));
}

function clearSession(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(LS_SESSION_USER_KEY);
  window.localStorage.removeItem(LS_SESSION_NRP_KEY);
  window.localStorage.removeItem(LS_LEGACY_SESSION_USER_KEY);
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

    let changed = false;
    const activities = readLocalActivities();
    const activeUserIds = new Set(activities.map((a) => a.user_id));

    const parsed = (JSON.parse(raw) as Profile[])
      // Hanya hapus placeholder admin kosong lama jika TIDAK punya laporan kegiatan
      .filter((p) => {
        const isOldEmptyPlaceholder =
          p.id === "admin-koramil-2502" &&
          (!p.nrp || p.nrp === "-") &&
          !activeUserIds.has(p.id);
        if (isOldEmptyPlaceholder) changed = true;
        return !isOldEmptyPlaceholder;
      })
      .map(normalizeProfileRow);

    // Pastikan seluruh 16 personel NOMINATIF KORAMIL 2502/CIJULANG otomatis terdaftar
    // TANPA menghapus akun yang sudah berjalan maupun laporan yang sudah diunggah
    const existingByNrp = new Map<string, number>();
    parsed.forEach((p, idx) => {
      const key = normalizeNrp(p.nrp);
      if (key) existingByNrp.set(key, idx);
    });

    for (const seed of NOMINATIF_KORAMIL_2502) {
      const idx = existingByNrp.get(seed.nrp);
      if (idx === undefined) {
        const seededProfile = buildProfileFromSeed(seed);
        if (seed.role === "admin") {
          parsed.unshift(seededProfile);
          existingByNrp.clear();
          parsed.forEach((p, i) => {
            const k = normalizeNrp(p.nrp);
            if (k) existingByNrp.set(k, i);
          });
        } else {
          parsed.push(seededProfile);
          existingByNrp.set(seed.nrp, parsed.length - 1);
        }
        changed = true;
      } else if (seed.nrp === DEFAULT_ADMIN_NRP) {
        const cur = parsed[idx];
        if (cur.role !== "admin" || !cur.nama) {
          parsed[idx] = {
            ...cur,
            role: "admin",
            nama: seed.nama,
            pangkat: seed.pangkat,
            ket: cur.ket || seed.ket,
            desa: cur.desa || seed.desa,
          };
          changed = true;
        }
      }
    }

    if (changed) {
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

function buildSeedDbPayload(
  seed: (typeof NOMINATIF_KORAMIL_2502)[number],
  includeExtended: boolean
) {
  const base = {
    nrp: seed.nrp,
    nama: seed.nama,
    pangkat: seed.pangkat,
    role: seed.role,
    ket: seed.ket,
    desa: seed.desa,
    kecamatan: seed.kecamatan,
    kodim: DEFAULT_KODIM,
    koramil: DEFAULT_KORAMIL,
    tempat_ttd: DEFAULT_TEMPAT_TTD,
    email: `${seed.nrp}@koramil2502.mil.id`,
    aktif: true,
  };
  if (!includeExtended) return base;
  return {
    ...base,
    has_account: true,
  };
}

/**
 * Membaca tabel public.profiles lama secara aman (jika masih ada di Supabase)
 * agar akun yang sudah berjalan sebelum rombak ulang & semua laporan miliknya
 * tetap terbaca dan tidak hilang.
 */
async function fetchLegacyProfilesCloud(): Promise<Profile[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase.from("profiles").select("*");
    if (error || !data) return [];
    return (data as Profile[]).map((p) =>
      normalizeProfileRow({
        ...p,
        has_account: true,
        last_login_at: p.last_login_at || p.created_at || null,
        login_count: p.login_count || 1,
      })
    );
  } catch {
    return [];
  }
}

/**
 * Menggabungkan data dari public.anggota + public.profiles lama secara aman
 * tanpa menghilangkan akun lama maupun memutus tautan user_id laporan di activities.
 */
function mergeAnggotaAndLegacyProfiles(
  anggotaRows: Profile[],
  legacyRows: Profile[]
): Profile[] {
  const byId = new Map<string, Profile>();
  const byNrpKey = new Map<string, Profile>();
  const byNameKey = new Map<string, Profile>();
  const byDesaKey = new Map<string, Profile>();

  const result: Profile[] = anggotaRows.map((row) => {
    const norm = normalizeProfileRow(row);
    byId.set(norm.id, norm);
    const nKey = nrpCompareKey(norm.nrp);
    if (nKey) byNrpKey.set(nKey, norm);
    const nameKey = normalizePersonName(norm.nama);
    if (nameKey.length >= 3 && !byNameKey.has(nameKey)) {
      byNameKey.set(nameKey, norm);
    }
    const desaKey = normalizeDesaName(norm.desa || norm.ket || "");
    if (
      norm.role === "babinsa" &&
      desaKey.length >= 4 &&
      desaKey !== "wilayah binaan" &&
      !byDesaKey.has(desaKey)
    ) {
      byDesaKey.set(desaKey, norm);
    }
    return norm;
  });

  for (const legacy of legacyRows) {
    const existingById = byId.get(legacy.id);
    if (existingById) {
      existingById.email = existingById.email || legacy.email;
      existingById.no_hp = existingById.no_hp || legacy.no_hp;
      existingById.last_login_at =
        existingById.last_login_at ||
        legacy.last_login_at ||
        legacy.created_at ||
        null;
      existingById.login_count = Math.max(
        existingById.login_count || 0,
        legacy.login_count || 1
      );
      continue;
    }

    const legacyNrpKey = nrpCompareKey(legacy.nrp);
    const legacyNameKey = normalizePersonName(legacy.nama);
    const legacyDesaKey = normalizeDesaName(legacy.desa || legacy.ket || "");
    const matchedTarget =
      (legacyNrpKey ? byNrpKey.get(legacyNrpKey) : undefined) ||
      (legacyNameKey.length >= 3 ? byNameKey.get(legacyNameKey) : undefined) ||
      (legacyDesaKey.length >= 4 && legacyDesaKey !== "wilayah binaan"
        ? byDesaKey.get(legacyDesaKey)
        : undefined);

    if (matchedTarget) {
      // Simpan legacy.id di legacy_ids agar seluruh laporan lama beberapa hari lalu tetap terbaca
      const mergedLegacyIds = new Set<string>(matchedTarget.legacy_ids || []);
      mergedLegacyIds.add(legacy.id);
      matchedTarget.legacy_ids = Array.from(mergedLegacyIds);
      matchedTarget.email = matchedTarget.email || legacy.email;
      matchedTarget.no_hp = matchedTarget.no_hp || legacy.no_hp;
      matchedTarget.last_login_at =
        matchedTarget.last_login_at ||
        legacy.last_login_at ||
        legacy.created_at ||
        null;
      matchedTarget.login_count = Math.max(
        matchedTarget.login_count || 0,
        legacy.login_count || 1
      );
      continue;
    }

    // Akun lama yang belum ada di anggota (termasuk akun custom yang sudah berjalan): pertahankan utuh!
    result.push(legacy);
    byId.set(legacy.id, legacy);
    if (legacyNrpKey) byNrpKey.set(legacyNrpKey, legacy);
    if (legacyNameKey.length >= 3 && !byNameKey.has(legacyNameKey)) {
      byNameKey.set(legacyNameKey, legacy);
    }
  }

  return result;
}

/**
 * Memastikan seluruh 16 data NOMINATIF KORAMIL 2502/CIJULANG otomatis tersimpan
 * di tabel public.anggota Supabase agar langsung siap dipakai login dengan NRP.
 * Tidak pernah menimpa/menghapus akun yang sudah berjalan.
 */
async function ensureNominatifSeededCloud(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  if (!cloudSeedPromise) {
    cloudSeedPromise = (async () => {
      try {
        const { data: existingRows, error: selectErr } = await supabase
          .from("anggota")
          .select("nrp, role");

        if (selectErr) {
          cloudSeedPromise = null;
          return;
        }

        const existingMap = new Map<string, string>();
        (existingRows || []).forEach((r) => {
          const key = normalizeNrp(String(r.nrp || ""));
          if (key) existingMap.set(key, String(r.role || ""));
        });

        const missingSeeds = NOMINATIF_KORAMIL_2502.filter((seed) => {
          const existingRole = existingMap.get(seed.nrp);
          if (!existingRole) return true;
          if (seed.nrp === DEFAULT_ADMIN_NRP && existingRole !== "admin") {
            return true;
          }
          return false;
        });

        if (missingSeeds.length === 0) return;

        const { error: upsertErr } = await supabase
          .from("anggota")
          .upsert(
            missingSeeds.map((s) => buildSeedDbPayload(s, true)),
            { onConflict: "nrp" }
          );

        if (upsertErr) {
          await supabase
            .from("anggota")
            .upsert(
              missingSeeds.map((s) => buildSeedDbPayload(s, false)),
              { onConflict: "nrp" }
            );
        }
      } catch {
        cloudSeedPromise = null;
      }
    })();
  }

  await cloudSeedPromise;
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
  nama: string;
  nrp: string;
  desa: string;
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

export const repository = {
  isCloudMode(): boolean {
    return isSupabaseConfigured;
  },

  async initDatabase(): Promise<void> {
    if (!isSupabaseConfigured) {
      readLocalProfiles();
      return;
    }
    await ensureNominatifSeededCloud();
  },

  async getCurrentProfile(): Promise<Profile | null> {
    if (!isBrowser()) return null;

    const sessionUserId =
      window.localStorage.getItem(LS_SESSION_USER_KEY) ||
      window.localStorage.getItem(LS_LEGACY_SESSION_USER_KEY);
    const sessionNrp = normalizeNrp(
      window.localStorage.getItem(LS_SESSION_NRP_KEY) || ""
    );

    const supabase = getSupabaseClient();
    if (!supabase) {
      if (!sessionUserId && !sessionNrp) return null;
      const profiles = readLocalProfiles();
      const found =
        profiles.find((p) => p.id === sessionUserId) ||
        (sessionNrp
          ? profiles.find((p) => normalizeNrp(p.nrp) === sessionNrp)
          : undefined);
      if (!found) {
        clearSession();
        return null;
      }
      const normalized = normalizeProfileRow(found);
      saveSession(normalized);
      return normalized;
    }

    await ensureNominatifSeededCloud();

    // 1. Pulihkan dari sesi NRP/ID tersimpan (kompatibel penuh dengan akun lama & baru)
    if (sessionUserId || sessionNrp) {
      const merged = await this.listProfiles().catch(() => [] as Profile[]);
      const matched =
        merged.find(
          (p) =>
            p.id === sessionUserId ||
            (sessionUserId ? p.legacy_ids?.includes(sessionUserId) : false)
        ) ||
        (sessionNrp
          ? merged.find((p) => normalizeNrp(p.nrp) === sessionNrp)
          : undefined);

      if (matched) {
        saveSession(matched);
        return matched;
      }

      if (sessionUserId) {
        const { data } = await supabase
          .from("anggota")
          .select("*")
          .eq("id", sessionUserId)
          .maybeSingle();
        if (data) {
          const normalized = normalizeProfileRow(data as Profile);
          saveSession(normalized);
          return normalized;
        }
      }

      if (sessionNrp) {
        const { data } = await supabase
          .from("anggota")
          .select("*")
          .eq("nrp", sessionNrp)
          .maybeSingle();
        if (data) {
          const normalized = normalizeProfileRow(data as Profile);
          saveSession(normalized);
          return normalized;
        }
      }
    }

    // 2. Pulihkan sesi Supabase Auth yang sudah berjalan sebelum pembaruan (tanpa logout paksa)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const merged = await this.listProfiles().catch(() => [] as Profile[]);
        const matched = merged.find(
          (p) =>
            p.id === user.id ||
            p.legacy_ids?.includes(user.id) ||
            (user.email &&
              p.email &&
              p.email.toLowerCase() === user.email.toLowerCase())
        );
        if (matched) {
          saveSession(matched);
          return matched;
        }

        const { data: legacyProf } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        if (legacyProf) {
          const normalized = normalizeProfileRow(legacyProf as Profile);
          saveSession(normalized);
          return normalized;
        }
      }
    } catch {
      // Abaikan jika tidak ada sesi Supabase Auth
    }

    if (sessionUserId || sessionNrp) {
      clearSession();
    }
    return null;
  },

  async loginWithNrp(nrpInput: string): Promise<Profile> {
    const targetNrp = normalizeNrp(nrpInput);
    if (!targetNrp) {
      throw new Error("Silakan masukkan nomor NRP Anda.");
    }

    const nowIso = new Date().toISOString();
    const supabase = getSupabaseClient();

    if (!supabase) {
      const profiles = readLocalProfiles();
      const foundIdx = profiles.findIndex(
        (p) => normalizeNrp(p.nrp) === targetNrp
      );

      if (foundIdx === -1) {
        throw new Error(
          `NRP "${targetNrp}" belum terdaftar di database. Pastikan NRP sesuai Nominatif Koramil 2502/Cijulang atau daftar melalui tab Daftar Anggota.`
        );
      }

      const found = profiles[foundIdx];
      const updated: Profile = normalizeProfileRow({
        ...found,
        role: targetNrp === DEFAULT_ADMIN_NRP ? "admin" : found.role,
        has_account: true,
        account_source: "account",
        last_login_at: nowIso,
        login_count: (found.login_count || 0) + 1,
        created_at: found.created_at || nowIso,
      });

      profiles[foundIdx] = updated;
      writeLocalProfiles(profiles);
      saveSession(updated);
      return updated;
    }

    await ensureNominatifSeededCloud();

    const { data: initialData, error } = await supabase
      .from("anggota")
      .select("*")
      .eq("nrp", targetNrp)
      .maybeSingle();
    let data = initialData;

    if (error) {
      throw new Error(
        `Gagal membaca database Supabase (${error.message}). Pastikan file supabase/schema.sql terbaru sudah dijalankan di SQL Editor Supabase.`
      );
    }

    // Cek juga akun lama di public.profiles agar akun & laporan beberapa hari lalu tetap terhubung
    const legacyProfiles = await fetchLegacyProfilesCloud();
    const targetNrpKey = nrpCompareKey(targetNrp);
    const matchedSeedForName = NOMINATIF_KORAMIL_2502.find(
      (s) => nrpCompareKey(s.nrp) === targetNrpKey
    );
    const targetNameKey = normalizePersonName(
      (data as Profile | null)?.nama || matchedSeedForName?.nama || ""
    );
    const targetDesaKey = normalizeDesaName(
      (data as Profile | null)?.desa || matchedSeedForName?.desa || ""
    );

    const matchedLegacyList = legacyProfiles.filter((p) => {
      if (nrpCompareKey(p.nrp) === targetNrpKey && targetNrpKey) return true;
      if (targetNameKey.length >= 3) {
        const pName = normalizePersonName(p.nama);
        if (
          pName === targetNameKey ||
          (pName.length >= 3 &&
            (pName.includes(targetNameKey) || targetNameKey.includes(pName)))
        ) {
          return true;
        }
      }
      if (
        targetDesaKey.length >= 4 &&
        targetDesaKey !== "wilayah binaan" &&
        p.role === "babinsa"
      ) {
        if (normalizeDesaName(p.desa || p.ket || "") === targetDesaKey) {
          return true;
        }
      }
      return false;
    });
    const matchedLegacy = matchedLegacyList[0];

    if (!data && matchedLegacy) {
      // Pertahankan ID asli dari profiles lama agar semua laporan activities.user_id tetap utuh!
      const legacyPayload = {
        id: matchedLegacy.id,
        nrp: targetNrp,
        nama: matchedLegacy.nama,
        pangkat: matchedLegacy.pangkat,
        role: targetNrp === DEFAULT_ADMIN_NRP ? "admin" : matchedLegacy.role,
        ket: matchedLegacy.ket || "",
        desa: matchedLegacy.desa || "Wilayah Binaan",
        kecamatan: matchedLegacy.kecamatan || "Kec. Cijulang",
        kodim: matchedLegacy.kodim || DEFAULT_KODIM,
        koramil: matchedLegacy.koramil || DEFAULT_KORAMIL,
        tempat_ttd: matchedLegacy.tempat_ttd || DEFAULT_TEMPAT_TTD,
        email: matchedLegacy.email || `${targetNrp}@koramil2502.mil.id`,
        no_hp: matchedLegacy.no_hp || "",
        aktif: true,
      };
      const { data: migrated } = await supabase
        .from("anggota")
        .upsert(legacyPayload, { onConflict: "nrp" })
        .select("*")
        .maybeSingle();
      data = migrated || matchedLegacy;
    }

    // Jika NRP ada di daftar Nominatif Koramil 2502/Cijulang namun belum ter-seed, daftarkan otomatis sekarang
    if (!data) {
      const matchedSeed = NOMINATIF_KORAMIL_2502.find(
        (s) => s.nrp === targetNrp
      );
      if (matchedSeed) {
        const { data: inserted, error: insertErr } = await supabase
          .from("anggota")
          .upsert(buildSeedDbPayload(matchedSeed, true), {
            onConflict: "nrp",
          })
          .select("*")
          .maybeSingle();

        if (!insertErr && inserted) {
          data = inserted;
        } else {
          const { data: insertedFallback, error: fallbackErr } = await supabase
            .from("anggota")
            .upsert(buildSeedDbPayload(matchedSeed, false), {
              onConflict: "nrp",
            })
            .select("*")
            .maybeSingle();

          if (fallbackErr) {
            throw new Error(
              `Gagal menyimpan akun otomatis ke Supabase (${fallbackErr.message}). Jalankan ulang supabase/schema.sql di SQL Editor Supabase.`
            );
          }
          data = insertedFallback;
        }
      }
    }

    if (!data) {
      throw new Error(
        `NRP "${targetNrp}" belum terdaftar di database. Pastikan NRP sesuai Nominatif Koramil 2502/Cijulang atau daftar melalui tab Daftar Anggota.`
      );
    }

    const existing = normalizeProfileRow(data as Profile);
    const combinedLegacyIds = Array.from(
      new Set([
        ...(existing.legacy_ids || []),
        ...matchedLegacyList
          .map((p) => p.id)
          .filter((lid) => lid && lid !== existing.id),
      ])
    );
    const legacyIds =
      combinedLegacyIds.length > 0 ? combinedLegacyIds : undefined;
    const nextLoginCount = (existing.login_count || 0) + 1;

    // Catat waktu login terakhir di database agar Admin bisa memantau semua Babinsa yang login
    const { data: updatedRow, error: updateErr } = await supabase
      .from("anggota")
      .update({
        has_account: true,
        last_login_at: nowIso,
        login_count: nextLoginCount,
        ...(targetNrp === DEFAULT_ADMIN_NRP ? { role: "admin" } : {}),
      })
      .eq("id", existing.id)
      .select("*")
      .maybeSingle();

    const finalProfile: Profile =
      !updateErr && updatedRow
        ? normalizeProfileRow({
            ...(updatedRow as Profile),
            legacy_ids: legacyIds,
          })
        : {
            ...existing,
            has_account: true,
            last_login_at: nowIso,
            login_count: nextLoginCount,
            legacy_ids: legacyIds,
          };

    saveSession(finalProfile);
    return finalProfile;
  },

  /**
   * Login kompatibilitas untuk akun Email & Kata Sandi yang sudah berjalan sebelumnya
   * agar pengguna lama tetap bisa masuk dan mempertahankan seluruh laporan yang diunggah.
   */
  async loginWithEmail(email: string, password: string): Promise<Profile> {
    const emailClean = email.trim().toLowerCase();
    if (!emailClean) throw new Error("Silakan masukkan email akun Anda.");

    const nowIso = new Date().toISOString();
    const supabase = getSupabaseClient();
    if (!supabase) {
      const profiles = readLocalProfiles();
      const idx = profiles.findIndex(
        (p) => (p.email || "").toLowerCase() === emailClean
      );
      if (idx === -1) {
        throw new Error(
          "Email tidak ditemukan. Silakan masuk menggunakan NRP Anda."
        );
      }
      const updated = normalizeProfileRow({
        ...profiles[idx],
        has_account: true,
        last_login_at: nowIso,
        login_count: (profiles[idx].login_count || 0) + 1,
      });
      profiles[idx] = updated;
      writeLocalProfiles(profiles);
      saveSession(updated);
      return updated;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error("Gagal memuat sesi akun lama.");

    await ensureNominatifSeededCloud();
    const merged = await this.listProfiles().catch(() => [] as Profile[]);
    const matched = merged.find(
      (p) =>
        p.id === data.user.id ||
        p.legacy_ids?.includes(data.user.id) ||
        (p.email && p.email.toLowerCase() === emailClean)
    );

    if (matched) {
      const nextCount = (matched.login_count || 0) + 1;
      await supabase
        .from("anggota")
        .update({
          has_account: true,
          last_login_at: nowIso,
          login_count: nextCount,
        })
        .eq("id", matched.id);
      const finalProfile: Profile = {
        ...matched,
        has_account: true,
        last_login_at: nowIso,
        login_count: nextCount,
      };
      saveSession(finalProfile);
      return finalProfile;
    }

    const { data: legacyProf } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!legacyProf) {
      throw new Error("Profil akun lama tidak ditemukan di database.");
    }

    const normalized = normalizeProfileRow({
      ...(legacyProf as Profile),
      has_account: true,
      last_login_at: nowIso,
      login_count: 1,
    });
    saveSession(normalized);
    return normalized;
  },

  async register(input: RegisterInput): Promise<Profile> {
    const namaClean = (input.nama || "").trim();
    const nrpClean = normalizeNrp(input.nrp);
    const desaClean = formatDesaLabel(input.desa);

    if (!namaClean) throw new Error("Nama anggota wajib diisi.");
    if (!nrpClean) throw new Error("NRP wajib diisi.");
    if (!input.desa || !input.desa.trim()) {
      throw new Error("Desa tempat tugas wajib diisi.");
    }

    if (nrpClean === DEFAULT_ADMIN_NRP) {
      throw new Error(
        `NRP ${DEFAULT_ADMIN_NRP} sudah terdaftar otomatis sebagai Admin (Kapten Inf Dodi Supriadi). Silakan langsung masuk di tab Masuk.`
      );
    }

    const nowIso = new Date().toISOString();
    const ketAuto = /^babinsa/i.test(desaClean)
      ? desaClean
      : `Babinsa ${desaClean}`;

    const supabase = getSupabaseClient();
    if (!supabase) {
      const profiles = readLocalProfiles();
      const existingIdx = profiles.findIndex(
        (p) => normalizeNrp(p.nrp) === nrpClean
      );

      if (existingIdx >= 0) {
        const existing = profiles[existingIdx];
        throw new Error(
          `NRP ${nrpClean} sudah terdaftar atas nama ${existing.nama}. Silakan langsung masuk di tab Masuk menggunakan NRP Anda.`
        );
      }

      const newProfile: Profile = normalizeProfileRow({
        id: `babinsa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        email: `${nrpClean}@koramil2502.mil.id`,
        role: "babinsa",
        nama: namaClean,
        pangkat: "",
        nrp: nrpClean,
        ket: ketAuto,
        desa: desaClean,
        kecamatan: "Kec. Cijulang",
        kodim: DEFAULT_KODIM,
        koramil: DEFAULT_KORAMIL,
        tempat_ttd: DEFAULT_TEMPAT_TTD,
        no_hp: "",
        aktif: true,
        has_account: true,
        account_source: "account",
        last_login_at: nowIso,
        login_count: 1,
        created_at: nowIso,
      });

      profiles.push(newProfile);
      writeLocalProfiles(profiles);
      saveSession(newProfile);
      return newProfile;
    }

    await ensureNominatifSeededCloud();

    const { data: existing } = await supabase
      .from("anggota")
      .select("id, nama, nrp")
      .eq("nrp", nrpClean)
      .maybeSingle();

    if (existing) {
      throw new Error(
        `NRP ${nrpClean} sudah terdaftar atas nama ${existing.nama}. Silakan langsung masuk di tab Masuk menggunakan NRP Anda.`
      );
    }

    const basePayload = {
      nrp: nrpClean,
      nama: namaClean,
      pangkat: "",
      role: "babinsa" as const,
      ket: ketAuto,
      desa: desaClean,
      kecamatan: "Kec. Cijulang",
      kodim: DEFAULT_KODIM,
      koramil: DEFAULT_KORAMIL,
      tempat_ttd: DEFAULT_TEMPAT_TTD,
      email: `${nrpClean}@koramil2502.mil.id`,
      aktif: true,
    };

    let { data: inserted, error: insertErr } = await supabase
      .from("anggota")
      .insert({
        ...basePayload,
        has_account: true,
        last_login_at: nowIso,
        login_count: 1,
      })
      .select("*")
      .single();

    if (insertErr && insertErr.message.toLowerCase().includes("column")) {
      const retry = await supabase
        .from("anggota")
        .insert(basePayload)
        .select("*")
        .single();
      inserted = retry.data;
      insertErr = retry.error;
    }

    if (insertErr || !inserted) {
      if (insertErr?.message.toLowerCase().includes("duplicate")) {
        throw new Error(
          `NRP ${nrpClean} sudah terdaftar. Silakan langsung masuk di tab Masuk menggunakan NRP Anda.`
        );
      }
      throw new Error(
        insertErr?.message ||
          "Gagal mendaftar anggota. Pastikan skema SQL Supabase sudah dijalankan."
      );
    }

    const createdProfile = normalizeProfileRow({
      ...(inserted as Profile),
      has_account: true,
      last_login_at: (inserted as Profile).last_login_at || nowIso,
      login_count: (inserted as Profile).login_count || 1,
    });

    saveSession(createdProfile);
    return createdProfile;
  },

  async logout(): Promise<void> {
    clearSession();
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Abaikan jika tidak memakai sesi Supabase Auth
      }
    }
  },

  async listProfiles(): Promise<Profile[]> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return readLocalProfiles();
    }

    await ensureNominatifSeededCloud();

    const [{ data, error }, legacyRows] = await Promise.all([
      supabase.from("anggota").select("*").order("nama", { ascending: true }),
      fetchLegacyProfilesCloud(),
    ]);

    if (error) {
      // Fallback aman ke tabel profiles lama jika anggota belum dibuka RLS-nya
      if (legacyRows.length > 0) return legacyRows;
      throw new Error(`Gagal memuat daftar anggota: ${error.message}`);
    }

    return mergeAnggotaAndLegacyProfiles(
      ((data || []) as Profile[]),
      legacyRows
    );
  },

  async createMember(input: MemberInput): Promise<Profile> {
    const nrpClean = normalizeNrp(input.nrp);
    const namaClean = (input.nama || "").trim();
    if (!namaClean) throw new Error("Nama anggota wajib diisi.");
    if (!nrpClean) throw new Error("NRP anggota wajib diisi.");

    const parsedWilayah = extractDesaFromKet(input.ket || "");
    const desa = formatDesaLabel(input.desa || parsedWilayah.desa);
    const kecamatan = (input.kecamatan || parsedWilayah.kecamatan).trim();
    const pangkat = (input.pangkat || "").trim();
    const ket = (input.ket || `Babinsa ${desa}`).trim();
    const role =
      nrpClean === DEFAULT_ADMIN_NRP ? "admin" : input.role || "babinsa";

    const supabase = getSupabaseClient();
    if (!supabase) {
      const profiles = readLocalProfiles();
      if (profiles.some((p) => normalizeNrp(p.nrp) === nrpClean)) {
        throw new Error(`Anggota dengan NRP ${nrpClean} sudah terdaftar.`);
      }
      const created: Profile = normalizeProfileRow({
        id: `babinsa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        email: `${nrpClean}@koramil2502.mil.id`,
        role,
        nama: namaClean,
        pangkat,
        nrp: nrpClean,
        ket,
        kodim: DEFAULT_KODIM,
        koramil: DEFAULT_KORAMIL,
        desa,
        kecamatan,
        tempat_ttd: DEFAULT_TEMPAT_TTD,
        no_hp: (input.no_hp || "").trim(),
        aktif: true,
        has_account: true,
        account_source: "account",
        last_login_at: null,
        login_count: 0,
        created_at: new Date().toISOString(),
      });
      profiles.push(created);
      writeLocalProfiles(profiles);
      return created;
    }

    const basePayload = {
      email: `${nrpClean}@koramil2502.mil.id`,
      role,
      nama: namaClean,
      pangkat,
      nrp: nrpClean,
      ket,
      kodim: DEFAULT_KODIM,
      koramil: DEFAULT_KORAMIL,
      desa,
      kecamatan,
      tempat_ttd: DEFAULT_TEMPAT_TTD,
      no_hp: (input.no_hp || "").trim(),
      aktif: true,
    };

    let { data, error } = await supabase
      .from("anggota")
      .insert({ ...basePayload, has_account: true })
      .select("*")
      .single();

    if (error && error.message.toLowerCase().includes("column")) {
      const retry = await supabase
        .from("anggota")
        .insert(basePayload)
        .select("*")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
      if (error?.message.toLowerCase().includes("duplicate")) {
        throw new Error(`Anggota dengan NRP ${nrpClean} sudah terdaftar.`);
      }
      throw new Error(error?.message || "Gagal menambah anggota.");
    }
    return normalizeProfileRow(data as Profile);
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
        const role =
          nrpClean === DEFAULT_ADMIN_NRP ? "admin" : row.role || "babinsa";
        const existingIdx = profiles.findIndex(
          (p) => normalizeNrp(p.nrp) === nrpClean
        );
        if (existingIdx >= 0) {
          profiles[existingIdx] = normalizeProfileRow({
            ...profiles[existingIdx],
            role,
            nama,
            pangkat:
              (row.pangkat || "").trim() || profiles[existingIdx].pangkat,
            ket: (row.ket || "").trim() || profiles[existingIdx].ket,
            desa: formatDesaLabel(row.desa || parsedWilayah.desa),
            kecamatan: (row.kecamatan || parsedWilayah.kecamatan).trim(),
            has_account: true,
          });
          updated++;
        } else {
          profiles.push(
            normalizeProfileRow({
              id: `babinsa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              email: `${nrpClean}@koramil2502.mil.id`,
              role,
              nama,
              pangkat: (row.pangkat || "").trim(),
              nrp: nrpClean,
              ket: (row.ket || "").trim(),
              kodim: DEFAULT_KODIM,
              koramil: DEFAULT_KORAMIL,
              desa: formatDesaLabel(row.desa || parsedWilayah.desa),
              kecamatan: (row.kecamatan || parsedWilayah.kecamatan).trim(),
              tempat_ttd: DEFAULT_TEMPAT_TTD,
              aktif: true,
              has_account: true,
              account_source: "account",
              last_login_at: null,
              login_count: 0,
              created_at: new Date().toISOString(),
            })
          );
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
      const role =
        nrpClean === DEFAULT_ADMIN_NRP ? "admin" : row.role || "babinsa";
      const payload = {
        email: `${nrpClean}@koramil2502.mil.id`,
        role,
        nama,
        pangkat: (row.pangkat || "").trim(),
        nrp: nrpClean,
        ket: (row.ket || "").trim(),
        kodim: DEFAULT_KODIM,
        koramil: DEFAULT_KORAMIL,
        desa: formatDesaLabel(row.desa || parsedWilayah.desa),
        kecamatan: (row.kecamatan || parsedWilayah.kecamatan).trim(),
        tempat_ttd: DEFAULT_TEMPAT_TTD,
        aktif: true,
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
      const profiles = readLocalProfiles();
      const target = profiles.find((p) => p.id === id);
      if (target && normalizeNrp(target.nrp) === DEFAULT_ADMIN_NRP) {
        throw new Error("Akun Admin utama tidak dapat dihapus.");
      }
      writeLocalProfiles(profiles.filter((p) => p.id !== id));
      return;
    }

    const { data: existing } = await supabase
      .from("anggota")
      .select("nrp")
      .eq("id", id)
      .maybeSingle();

    if (existing && normalizeNrp(existing.nrp) === DEFAULT_ADMIN_NRP) {
      throw new Error("Akun Admin utama tidak dapat dihapus.");
    }

    const { error } = await supabase.from("anggota").delete().eq("id", id);
    if (error) throw new Error(error.message);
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
      const merged = normalizeProfileRow({
        ...profiles[idx],
        ...updates,
        nrp: updates.nrp ? normalizeNrp(updates.nrp) : profiles[idx].nrp,
      });
      profiles[idx] = merged;
      writeLocalProfiles(profiles);
      return merged;
    }

    const {
      has_account: _hasAccount,
      account_source: _accountSource,
      created_at: _createdAt,
      last_login_at: _lastLoginAt,
      login_count: _loginCount,
      legacy_ids: _legacyIds,
      ...dbUpdates
    } = updates;
    void _hasAccount;
    void _accountSource;
    void _createdAt;
    void _lastLoginAt;
    void _loginCount;
    void _legacyIds;

    if (dbUpdates.nrp) {
      dbUpdates.nrp = normalizeNrp(dbUpdates.nrp);
    }

    const { data, error } = await supabase
      .from("anggota")
      .update(dbUpdates)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (!error && data) {
      return normalizeProfileRow(data as Profile);
    }

    // Fallback ke tabel profiles lama jika akun belum dimigrasi ke anggota
    const { data: legacyData, error: legacyErr } = await supabase
      .from("profiles")
      .update(dbUpdates)
      .eq("id", id)
      .select("*")
      .single();

    if (legacyErr) throw new Error(error?.message || legacyErr.message);
    return normalizeProfileRow(legacyData as Profile);
  },

  async listActivities(userIdOrIds?: string | string[]): Promise<Activity[]> {
    const idList = Array.isArray(userIdOrIds)
      ? Array.from(new Set(userIdOrIds.filter(Boolean)))
      : userIdOrIds
        ? [userIdOrIds]
        : [];

    const supabase = getSupabaseClient();
    if (!supabase) {
      const all = readLocalActivities();
      const filtered =
        idList.length > 0
          ? all.filter((a) => idList.includes(a.user_id))
          : all;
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
      .order("waktu_absen", { ascending: false })
      .range(0, 4999);

    if (idList.length === 1) {
      query = query.eq("user_id", idList[0]);
    } else if (idList.length > 1) {
      query = query.in("user_id", idList);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []) as Activity[];
  },

  /**
   * Berlangganan pembaruan realtime (Supabase Realtime) untuk tabel activities & anggota
   * agar data laporan terbaru dan status login langsung ter-update otomatis s.d. hari ini.
   */
  subscribeRealtime(onChange: () => void): () => void {
    const supabase = getSupabaseClient();
    if (!supabase) return () => {};

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const trigger = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        onChange();
      }, 400);
    };

    const channel = supabase
      .channel("si-babinsa-live-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "activities" },
        trigger
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "anggota" },
        trigger
      )
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      void supabase.removeChannel(channel);
    };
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

  /**
   * Jika perangkat/HP Babinsa sebelumnya pernah menyimpan laporan di penyimpanan lokal
   * (saat belum terhubung Supabase Cloud), otomatis unggah & sinkronkan ke Supabase Cloud
   * tanpa duplikasi agar laporan beberapa hari lalu langsung muncul di Dashboard Admin.
   */
  async syncLocalActivitiesToCloud(activeProfile: Profile): Promise<number> {
    if (!isBrowser()) return 0;
    const supabase = getSupabaseClient();
    if (!supabase) return 0;

    let localActivities: Activity[] = [];
    try {
      const raw = window.localStorage.getItem(LS_ACTIVITIES_KEY);
      if (!raw) return 0;
      localActivities = JSON.parse(raw) as Activity[];
    } catch {
      return 0;
    }
    if (!Array.isArray(localActivities) || localActivities.length === 0) {
      return 0;
    }

    let syncedIds = new Set<string>();
    try {
      const rawSynced = window.localStorage.getItem(LS_SYNCED_LOCAL_ACT_KEY);
      if (rawSynced) {
        syncedIds = new Set<string>(JSON.parse(rawSynced) as string[]);
      }
    } catch {
      syncedIds = new Set<string>();
    }

    const pending = localActivities.filter((a) => a && a.id && !syncedIds.has(a.id));
    if (pending.length === 0) return 0;

    // Peta profil lokal -> NRP/Nama agar jika Admin membuka browser yang punya data lokal,
    // laporan dipetakan ke Babinsa pemilik aslinya di cloud
    let localProfiles: Profile[] = [];
    try {
      const rawProf = window.localStorage.getItem(LS_PROFILES_KEY);
      if (rawProf) localProfiles = JSON.parse(rawProf) as Profile[];
    } catch {
      localProfiles = [];
    }
    const localProfById = new Map<string, Profile>();
    localProfiles.forEach((p) => localProfById.set(p.id, p));

    const cloudProfiles =
      activeProfile.role === "admin"
        ? await this.listProfiles().catch(() => [activeProfile])
        : [activeProfile];

    const resolveCloudUserId = (localUserId: string): string | null => {
      if (activeProfile.role !== "admin") {
        // Pada HP Babinsa, cocokkan jika user_id sama, NRP sama, atau memang perangkat pribadi Babinsa tsb
        const lp = localProfById.get(localUserId);
        if (
          !lp ||
          lp.id === activeProfile.id ||
          nrpCompareKey(lp.nrp) === nrpCompareKey(activeProfile.nrp) ||
          normalizePersonName(lp.nama) === normalizePersonName(activeProfile.nama)
        ) {
          return activeProfile.id;
        }
        return null;
      }

      const lp = localProfById.get(localUserId);
      if (!lp) return activeProfile.id;
      const matched = cloudProfiles.find(
        (cp) =>
          cp.id === lp.id ||
          (nrpCompareKey(lp.nrp) &&
            nrpCompareKey(cp.nrp) === nrpCompareKey(lp.nrp)) ||
          (normalizePersonName(lp.nama).length >= 3 &&
            normalizePersonName(cp.nama) === normalizePersonName(lp.nama))
      );
      return matched ? matched.id : activeProfile.id;
    };

    const existingCloud = await this.listActivities(
      activeProfile.role === "admin" ? undefined : activeProfile.id
    ).catch(() => [] as Activity[]);

    const existingSignatures = new Set(
      existingCloud.map(
        (a) =>
          `${a.user_id}|${a.tanggal}|${a.waktu_absen}|${(a.uraian || "").trim()}`
      )
    );

    let syncedCount = 0;
    for (const act of pending) {
      const targetUserId = resolveCloudUserId(act.user_id);
      if (!targetUserId) continue;

      const sig = `${targetUserId}|${act.tanggal}|${act.waktu_absen}|${(act.uraian || "").trim()}`;
      if (existingSignatures.has(sig)) {
        syncedIds.add(act.id);
        continue;
      }

      try {
        await this.createActivity({
          user_id: targetUserId,
          tanggal: act.tanggal,
          waktu_absen: act.waktu_absen,
          kategori: act.kategori,
          uraian: act.uraian,
          foto_data_url: act.foto_url,
          latitude: act.latitude,
          longitude: act.longitude,
          lokasi_teks: act.lokasi_teks || "",
          biaya_items: act.biaya_items || [],
          total_biaya: act.total_biaya || 0,
        });
        existingSignatures.add(sig);
        syncedIds.add(act.id);
        syncedCount += 1;
      } catch {
        // Biarkan tetap pending agar bisa dicoba lagi pada sesi berikutnya
      }
    }

    try {
      window.localStorage.setItem(
        LS_SYNCED_LOCAL_ACT_KEY,
        JSON.stringify(Array.from(syncedIds))
      );
    } catch {
      // Abaikan jika storage penuh
    }

    return syncedCount;
  },
};

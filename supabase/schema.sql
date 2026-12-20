-- ============================================================================
-- SI-BABINSA: Skema Database Supabase (PostgreSQL + RLS + Storage)
-- Satuan: KODIM 0625/PANGANDARAN - KORAMIL 2502/CIJULANG
-- Login berbasis NRP (otomatis terdaftar dari NOMINATIF KORAMIL 2502/CIJULANG)
-- Admin terdaftar otomatis: NRP 21970197771174 — Kapten Inf Dodi Supriadi
--
-- AMAN UNTUK DATABASE YANG SUDAH BERJALAN:
-- - TIDAK menghapus tabel profiles, anggota, activities, maupun foto storage.
-- - Mempertahankan seluruh akun lama & menyambungkan ulang laporan yang sudah
--   diunggah agar tidak ada satu pun data laporan yang hilang.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Tabel Utama Anggota & Akun Login (Admin + Babinsa)
create table if not exists public.anggota (
  id uuid primary key default gen_random_uuid(),
  nrp text not null unique,
  nama text not null,
  desa text not null default 'Wilayah Binaan',
  role text not null default 'babinsa' check (role in ('babinsa', 'admin')),
  pangkat text not null default '',
  ket text not null default '',
  email text not null default '',
  kodim text not null default 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN',
  koramil text not null default 'KOMANDO RAYON MILITER 2502/CIJULANG',
  kecamatan text not null default 'Kec. Cijulang',
  tempat_ttd text not null default 'Cijulang',
  no_hp text not null default '',
  aktif boolean not null default true,
  has_account boolean not null default true,
  last_login_at timestamptz,
  login_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Pastikan kolom pelacakan login tersedia jika tabel anggota sudah ada sebelumnya
alter table public.anggota add column if not exists has_account boolean not null default true;
alter table public.anggota add column if not exists last_login_at timestamptz;
alter table public.anggota add column if not exists login_count integer not null default 0;

create index if not exists idx_anggota_nrp on public.anggota (nrp);
create index if not exists idx_anggota_role on public.anggota (role);
create index if not exists idx_anggota_last_login on public.anggota (last_login_at desc nulls last);

-- 2. Tabel Kegiatan & Absensi Harian Babinsa (pastikan ada sebelum relink)
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  tanggal date not null,
  waktu_absen text not null,
  kategori text not null default 'Komsos',
  uraian text not null,
  foto_url text,
  latitude double precision,
  longitude double precision,
  lokasi_teks text default '',
  biaya_items jsonb not null default '[]'::jsonb,
  total_biaya integer not null default 0,
  status_verifikasi text not null default 'menunggu' check (status_verifikasi in ('menunggu', 'disetujui', 'revisi')),
  catatan_admin text default '',
  verified_by uuid,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Lepaskan FK lama activities.verified_by -> profiles agar verifikasi Admin dari tabel anggota berjalan lancar
alter table public.activities drop constraint if exists activities_verified_by_fkey;

create index if not exists idx_activities_user_tanggal on public.activities (user_id, tanggal desc);
create index if not exists idx_activities_tanggal on public.activities (tanggal desc);
create index if not exists idx_activities_status on public.activities (status_verifikasi);

-- 3. Pendaftaran Otomatis NOMINATIF KORAMIL 2502/CIJULANG (1 Admin + 15 Babinsa)
--    Dijalankan SEBELUM migrasi profiles agar seluruh 16 NRP resmi sudah tersedia
--    sebagai target penyambungan laporan lama dari beberapa hari lalu.
--    Admin Utama: NRP 21970197771174 — Kapten Inf Dodi Supriadi
insert into public.anggota (
  nrp, nama, pangkat, role, ket, desa, kecamatan, kodim, koramil, tempat_ttd, email, aktif, has_account
)
values
  ('21970197771174', 'Kapten Inf Dodi Supriadi', 'Kapten Inf', 'admin',   'Danramil / Admin Koramil 2502/Cijulang', 'Koramil 2502/Cijulang', 'Kec. Cijulang', 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '21970197771174@koramil2502.mil.id', true, true),
  ('21070394930488', 'HR. Andriyono',            'Serma',      'babinsa', 'Babinsa Cimerak',                        'Ds. Cimerak',           'Kec. Cimerak',  'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '21070394930488@koramil2502.mil.id', true, true),
  ('31950090180673', 'Kurnia Ruswandi',          'Serma',      'babinsa', 'Babinsa Cijulang',                       'Ds. Cijulang',          'Kec. Cijulang', 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31950090180673@koramil2502.mil.id', true, true),
  ('31970273070675', 'Dadang Sujana',            'Serma',      'babinsa', 'Babinsa Kertayasa',                      'Ds. Kertayasa',         'Kec. Cijulang', 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31970273070675@koramil2502.mil.id', true, true),
  ('31990117880877', 'Agus Supriadi',            'Serka',      'babinsa', 'Babinsa Batukaras',                      'Ds. Batukaras',         'Kec. Cijulang', 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31990117880877@koramil2502.mil.id', true, true),
  ('31010513100879', 'Sunarya',                  'Serka',      'babinsa', 'Babinsa Cibanten',                       'Ds. Cibanten',          'Kec. Cijulang', 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31010513100879@koramil2502.mil.id', true, true),
  ('31960557210775', 'Supriyanto',               'Sertu',      'babinsa', 'Babinsa Sukajaya',                       'Ds. Sukajaya',          'Kec. Cimerak',  'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31960557210775@koramil2502.mil.id', true, true),
  ('31980185030276', 'Yudi Hartono',             'Sertu',      'babinsa', 'Babinsa Limusgede',                      'Ds. Limusgede',         'Kec. Cimerak',  'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31980185030276@koramil2502.mil.id', true, true),
  ('31040581141082', 'Enjang Badru Zaman',       'Sertu',      'babinsa', 'Babinsa Legokjawa',                      'Ds. Legokjawa',         'Kec. Cimerak',  'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31040581141082@koramil2502.mil.id', true, true),
  ('31960574950877', 'Agus Heryana',             'Kopka',      'babinsa', 'Babinsa Masawah',                        'Ds. Masawah',           'Kec. Cimerak',  'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31960574950877@koramil2502.mil.id', true, true),
  ('31020566980783', 'Ade Supriadi',             'Kopka',      'babinsa', 'Babinsa Ciakar',                         'Ds. Ciakar',            'Kec. Cijulang', 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31020566980783@koramil2502.mil.id', true, true),
  ('31020500481280', 'Muchsin',                  'Kopka',      'babinsa', 'Babinsa Kertaharja',                     'Ds. Kertaharja',        'Kec. Cimerak',  'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31020500481280@koramil2502.mil.id', true, true),
  ('31030558550484', 'Hendri Sahudiniawan',      'Kopka',      'babinsa', 'Babinsa Kertamukti',                     'Ds. Kertamukti',        'Kec. Cimerak',  'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31030558550484@koramil2502.mil.id', true, true),
  ('31040099920882', 'Tri Handono',              'Koptu',      'babinsa', 'Babinsa Mekarsari',                      'Ds. Mekarsari',         'Kec. Cimerak',  'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31040099920882@koramil2502.mil.id', true, true),
  ('31050695160484', 'Saepuloh',                 'Koptu',      'babinsa', 'Babinsa Margacinta',                     'Ds. Margacinta',        'Kec. Cijulang', 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31050695160484@koramil2502.mil.id', true, true),
  ('31071316451286', 'Toha',                     'Koptu',      'babinsa', 'Babinsa Sindangsari',                    'Ds. Sindangsari',       'Kec. Cimerak',  'KOMANDO DISTRIK MILITER 0625/PANGANDARAN', 'KOMANDO RAYON MILITER 2502/CIJULANG', 'Cijulang', '31071316451286@koramil2502.mil.id', true, true)
on conflict (nrp) do update set
  nama = excluded.nama,
  pangkat = coalesce(nullif(trim(public.anggota.pangkat), ''), excluded.pangkat),
  role = case when public.anggota.nrp = '21970197771174' then 'admin' else public.anggota.role end,
  ket = coalesce(nullif(trim(public.anggota.ket), ''), excluded.ket),
  desa = case
    when coalesce(nullif(trim(public.anggota.desa), ''), 'Wilayah Binaan') = 'Wilayah Binaan' then excluded.desa
    else public.anggota.desa
  end,
  kecamatan = coalesce(nullif(trim(public.anggota.kecamatan), ''), excluded.kecamatan),
  aktif = true,
  has_account = true;

-- 4. Migrasi & Penyambungan Ulang TANPA KEHILANGAN DATA dari public.profiles lama
--    dan duplikat non-nominatif di public.anggota agar seluruh laporan beberapa hari
--    yang lalu otomatis terhubung ke NRP Nominatif masing-masing Babinsa!
do $$
declare
  rec record;
  v_clean_nrp text;
  v_clean_name text;
  v_clean_desa text;
  v_target_id uuid;
  v_nominatif_nrps text[] := array[
    '21970197771174','21070394930488','31950090180673','31970273070675',
    '31990117880877','31010513100879','31960557210775','31980185030276',
    '31040581141082','31960574950877','31020566980783','31020500481280',
    '31030558550484','31040099920882','31050695160484','31071316451286'
  ];
begin
  -- 4A. Sambungkan seluruh akun & laporan dari tabel public.profiles lama (jika ada)
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public' and table_name = 'profiles'
  ) then
    for rec in select * from public.profiles loop
      v_target_id := null;
      v_clean_nrp := regexp_replace(coalesce(rec.nrp, ''), '[^0-9A-Za-z]+', '', 'g');
      v_clean_name := lower(trim(regexp_replace(
        regexp_replace(
          coalesce(rec.nama, ''),
          '^\s*(kapten\s+inf|letda|lettu|peltu|pelda|serma|serka|sertu|serda|kopka|koptu|kopda|praka|pratu|prada)\s+',
          '',
          'i'
        ),
        '[^a-zA-Z0-9]+',
        ' ',
        'g'
      )));
      v_clean_desa := lower(trim(regexp_replace(
        regexp_replace(coalesce(rec.desa, rec.ket, ''), '^\s*(babinsa\s+)?(ds\.?|desa)\s*', '', 'i'),
        '[^a-zA-Z0-9]+',
        ' ',
        'g'
      )));

      -- Prioritas 1: Cocokkan NRP bersih dengan baris Nominatif dulu, lalu semua anggota
      if v_clean_nrp <> '' then
        select a.id into v_target_id
        from public.anggota a
        where regexp_replace(coalesce(a.nrp, ''), '[^0-9A-Za-z]+', '', 'g') = v_clean_nrp
        order by (a.nrp = any(v_nominatif_nrps)) desc
        limit 1;
      end if;

      -- Prioritas 2: Cocokkan Nama bersih (persis atau mengandung) ke baris Nominatif
      if v_target_id is null and length(v_clean_name) >= 3 then
        select a.id into v_target_id
        from public.anggota a
        where a.nrp = any(v_nominatif_nrps)
          and (
            lower(trim(regexp_replace(
              regexp_replace(coalesce(a.nama, ''), '^\s*(kapten\s+inf|letda|lettu|peltu|pelda|serma|serka|sertu|serda|kopka|koptu|kopda|praka|pratu|prada)\s+', '', 'i'),
              '[^a-zA-Z0-9]+', ' ', 'g'
            ))) = v_clean_name
            or lower(trim(regexp_replace(coalesce(a.nama, ''), '[^a-zA-Z0-9]+', ' ', 'g'))) like '%' || v_clean_name || '%'
            or v_clean_name like '%' || lower(trim(regexp_replace(
              regexp_replace(coalesce(a.nama, ''), '^\s*(kapten\s+inf|letda|lettu|peltu|pelda|serma|serka|sertu|serda|kopka|koptu|kopda|praka|pratu|prada)\s+', '', 'i'),
              '[^a-zA-Z0-9]+', ' ', 'g'
            ))) || '%'
          )
        limit 1;
      end if;

      -- Prioritas 3: Cocokkan Desa tugas ke baris Nominatif Babinsa
      if v_target_id is null and length(v_clean_desa) >= 4 and v_clean_desa <> 'wilayah binaan' then
        select a.id into v_target_id
        from public.anggota a
        where a.nrp = any(v_nominatif_nrps)
          and a.role = 'babinsa'
          and lower(trim(regexp_replace(
            regexp_replace(coalesce(a.desa, ''), '^\s*(ds\.?|desa)\s*', '', 'i'),
            '[^a-zA-Z0-9]+', ' ', 'g'
          ))) = v_clean_desa
        limit 1;
      end if;

      if v_target_id is not null then
        -- Pindahkan semua laporan lama dari rec.id ke v_target_id
        if v_target_id <> rec.id then
          update public.activities set user_id = v_target_id where user_id = rec.id;
          update public.activities set verified_by = v_target_id where verified_by = rec.id;
        end if;

        update public.anggota
        set
          email = coalesce(nullif(trim(email), ''), coalesce(rec.email, '')),
          no_hp = coalesce(nullif(trim(no_hp), ''), coalesce(rec.no_hp, '')),
          has_account = true,
          last_login_at = coalesce(last_login_at, rec.updated_at, rec.created_at),
          login_count = greatest(coalesce(login_count, 0), 1)
        where id = v_target_id;
      else
        -- Akun lama di luar 16 Nominatif: pertahankan utuh bersama id aslinya!
        if v_clean_nrp = '' then
          v_clean_nrp := coalesce(
            nullif(regexp_replace(split_part(coalesce(rec.email, ''), '@', 1), '[^0-9A-Za-z]+', '', 'g'), ''),
            'AKUN' || left(replace(rec.id::text, '-', ''), 8)
          );
        end if;

        insert into public.anggota (
          id, nrp, nama, desa, role, pangkat, ket, email, kodim, koramil,
          kecamatan, tempat_ttd, no_hp, aktif, has_account, last_login_at, login_count, created_at
        )
        values (
          rec.id,
          v_clean_nrp,
          coalesce(nullif(trim(rec.nama), ''), split_part(coalesce(rec.email, 'Personel'), '@', 1)),
          coalesce(nullif(trim(rec.desa), ''), 'Wilayah Binaan'),
          case
            when v_clean_nrp = '21970197771174' or lower(trim(coalesce(rec.role, ''))) = 'admin' then 'admin'
            else 'babinsa'
          end,
          coalesce(rec.pangkat, ''),
          coalesce(rec.ket, ''),
          coalesce(rec.email, ''),
          coalesce(nullif(trim(rec.kodim), ''), 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN'),
          coalesce(nullif(trim(rec.koramil), ''), 'KOMANDO RAYON MILITER 2502/CIJULANG'),
          coalesce(nullif(trim(rec.kecamatan), ''), 'Kec. Cijulang'),
          coalesce(nullif(trim(rec.tempat_ttd), ''), 'Cijulang'),
          coalesce(rec.no_hp, ''),
          coalesce(rec.aktif, true),
          true,
          coalesce(rec.updated_at, rec.created_at),
          1,
          coalesce(rec.created_at, now())
        )
        on conflict (id) do nothing;
      end if;
    end loop;
  end if;

  -- 4B. Gabungkan duplikat non-Nominatif di public.anggota (jika hasil migrasi sebelumnya
  --     sempat terpisah dari baris Nominatif resmi) & pindahkan semua laporannya
  for rec in
    select * from public.anggota
    where not (nrp = any(v_nominatif_nrps))
  loop
    v_target_id := null;
    v_clean_name := lower(trim(regexp_replace(
      regexp_replace(coalesce(rec.nama, ''), '^\s*(kapten\s+inf|letda|lettu|peltu|pelda|serma|serka|sertu|serda|kopka|koptu|kopda|praka|pratu|prada)\s+', '', 'i'),
      '[^a-zA-Z0-9]+', ' ', 'g'
    )));
    v_clean_desa := lower(trim(regexp_replace(
      regexp_replace(coalesce(rec.desa, rec.ket, ''), '^\s*(babinsa\s+)?(ds\.?|desa)\s*', '', 'i'),
      '[^a-zA-Z0-9]+', ' ', 'g'
    )));

    if length(v_clean_name) >= 3 then
      select a.id into v_target_id
      from public.anggota a
      where a.nrp = any(v_nominatif_nrps)
        and lower(trim(regexp_replace(
          regexp_replace(coalesce(a.nama, ''), '^\s*(kapten\s+inf|letda|lettu|peltu|pelda|serma|serka|sertu|serda|kopka|koptu|kopda|praka|pratu|prada)\s+', '', 'i'),
          '[^a-zA-Z0-9]+', ' ', 'g'
        ))) = v_clean_name
      limit 1;
    end if;

    if v_target_id is null and length(v_clean_desa) >= 4 and v_clean_desa <> 'wilayah binaan' then
      select a.id into v_target_id
      from public.anggota a
      where a.nrp = any(v_nominatif_nrps)
        and a.role = 'babinsa'
        and lower(trim(regexp_replace(
          regexp_replace(coalesce(a.desa, ''), '^\s*(ds\.?|desa)\s*', '', 'i'),
          '[^a-zA-Z0-9]+', ' ', 'g'
        ))) = v_clean_desa
      limit 1;
    end if;

    if v_target_id is not null and v_target_id <> rec.id then
      update public.activities set user_id = v_target_id where user_id = rec.id;
      update public.activities set verified_by = v_target_id where verified_by = rec.id;
      update public.anggota
      set
        last_login_at = coalesce(last_login_at, rec.last_login_at, rec.updated_at, rec.created_at),
        login_count = greatest(coalesce(login_count, 0), coalesce(rec.login_count, 0), 1),
        no_hp = coalesce(nullif(trim(no_hp), ''), rec.no_hp)
      where id = v_target_id;
      delete from public.anggota where id = rec.id;
    end if;
  end loop;
end $$;

-- 5. Fungsi & Trigger Updated_At otomatis
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_anggota_updated_at on public.anggota;
create trigger set_anggota_updated_at
  before update on public.anggota
  for each row execute function public.handle_updated_at();

drop trigger if exists set_activities_updated_at on public.activities;
create trigger set_activities_updated_at
  before update on public.activities
  for each row execute function public.handle_updated_at();

-- 6. Hak Akses & Row Level Security (RLS) untuk Login Berbasis NRP + Kompatibilitas Akun Lama
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.anggota to anon, authenticated;
grant select, insert, update, delete on public.activities to anon, authenticated;

alter table public.anggota enable row level security;
alter table public.activities enable row level security;

drop policy if exists "Anggota readable by authenticated" on public.anggota;
drop policy if exists "Anggota manageable by admin" on public.anggota;
drop policy if exists "Anggota select NRP app" on public.anggota;
drop policy if exists "Anggota insert NRP app" on public.anggota;
drop policy if exists "Anggota update NRP app" on public.anggota;
drop policy if exists "Anggota delete non-admin NRP app" on public.anggota;

create policy "Anggota select NRP app"
  on public.anggota for select
  to anon, authenticated
  using (true);

create policy "Anggota insert NRP app"
  on public.anggota for insert
  to anon, authenticated
  with check (
    length(trim(nrp)) > 0
    and length(trim(nama)) > 0
    and (role = 'babinsa' or nrp = '21970197771174')
  );

create policy "Anggota update NRP app"
  on public.anggota for update
  to anon, authenticated
  using (true)
  with check (
    length(trim(nrp)) > 0
    and length(trim(nama)) > 0
    and (role = 'babinsa' or nrp = '21970197771174')
  );

create policy "Anggota delete non-admin NRP app"
  on public.anggota for delete
  to anon, authenticated
  using (nrp <> '21970197771174');

drop policy if exists "Activities selectable by owner or admin" on public.activities;
drop policy if exists "Activities insertable by owner" on public.activities;
drop policy if exists "Activities updatable by owner or admin" on public.activities;
drop policy if exists "Activities deletable by owner or admin" on public.activities;
drop policy if exists "Activities select NRP app" on public.activities;
drop policy if exists "Activities insert NRP app" on public.activities;
drop policy if exists "Activities update NRP app" on public.activities;
drop policy if exists "Activities delete NRP app" on public.activities;

create policy "Activities select NRP app"
  on public.activities for select
  to anon, authenticated
  using (true);

create policy "Activities insert NRP app"
  on public.activities for insert
  to anon, authenticated
  with check (user_id is not null and length(trim(uraian)) > 0);

create policy "Activities update NRP app"
  on public.activities for update
  to anon, authenticated
  using (true)
  with check (user_id is not null and length(trim(uraian)) > 0);

create policy "Activities delete NRP app"
  on public.activities for delete
  to anon, authenticated
  using (true);

-- Jika tabel public.profiles lama masih ada, pastikan tetap dapat dibaca agar akun lama tidak terputus
do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public' and table_name = 'profiles'
  ) then
    execute 'grant select, update on public.profiles to anon, authenticated';
    execute 'alter table public.profiles enable row level security';
    execute 'drop policy if exists "Profiles readable for migration" on public.profiles';
    execute 'create policy "Profiles readable for migration" on public.profiles for select to anon, authenticated using (true)';
  end if;
end $$;

-- 7. Storage Bucket untuk Foto Dokumentasi Kegiatan (data foto lama tetap dipertahankan)
insert into storage.buckets (id, name, public)
values ('dokumentasi', 'dokumentasi', true)
on conflict (id) do nothing;

drop policy if exists "Public read dokumentasi" on storage.objects;
create policy "Public read dokumentasi"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'dokumentasi');

drop policy if exists "Authenticated upload dokumentasi" on storage.objects;
drop policy if exists "Upload dokumentasi NRP app" on storage.objects;
create policy "Upload dokumentasi NRP app"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'dokumentasi');

drop policy if exists "Authenticated update dokumentasi" on storage.objects;
drop policy if exists "Update dokumentasi NRP app" on storage.objects;
create policy "Update dokumentasi NRP app"
  on storage.objects for update
  to anon, authenticated
  using (bucket_id = 'dokumentasi')
  with check (bucket_id = 'dokumentasi');

drop policy if exists "Owner or admin delete dokumentasi" on storage.objects;
drop policy if exists "Delete dokumentasi NRP app" on storage.objects;
create policy "Delete dokumentasi NRP app"
  on storage.objects for delete
  to anon, authenticated
  using (bucket_id = 'dokumentasi');

-- 8. Aktifkan Supabase Realtime agar laporan baru & status login langsung tampil otomatis
do $$
begin
  alter publication supabase_realtime add table public.activities;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.anggota;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

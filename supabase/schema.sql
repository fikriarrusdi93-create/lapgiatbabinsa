-- ============================================================================
-- SI-BABINSA: Skema Database Supabase (PostgreSQL + RLS + Storage)
-- Satuan: KODIM 0625/PANGANDARAN - KORAMIL 2502/CIJULANG
-- Jalankan script ini di SQL Editor dashboard Supabase Anda.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Tabel Profil Akun (terhubung Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null default 'babinsa' check (role in ('babinsa', 'admin')),
  nama text not null,
  pangkat text not null default '',
  nrp text not null default '',
  ket text default '',
  kodim text not null default 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN',
  koramil text not null default 'KOMANDO RAYON MILITER 2502/CIJULANG',
  desa text not null default 'Wilayah Binaan',
  kecamatan text not null default 'Kec. Cijulang',
  tempat_ttd text not null default 'Cijulang',
  no_hp text default '',
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_nrp on public.profiles (nrp);

-- 2. Tabel Nominatif Anggota Koramil (mendukung Tambah Manual & Upload Excel Nominatif)
-- Format kolom Excel: NO | NAMA | PANGKAT/KORP | NRP | KET
create table if not exists public.anggota (
  id uuid primary key default gen_random_uuid(),
  email text not null default '',
  role text not null default 'babinsa' check (role in ('babinsa', 'admin')),
  nama text not null,
  pangkat text not null default '', -- PANGKAT/KORP
  nrp text not null unique,
  ket text default '', -- KET (Jabatan / Desa Binaan)
  kodim text not null default 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN',
  koramil text not null default 'KOMANDO RAYON MILITER 2502/CIJULANG',
  desa text not null default 'Wilayah Binaan',
  kecamatan text not null default 'Kec. Cijulang',
  tempat_ttd text not null default 'Cijulang',
  no_hp text default '',
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_anggota_nrp on public.anggota (nrp);

-- 3. Tabel Kegiatan & Absensi Harian Babinsa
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
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_activities_user_tanggal on public.activities (user_id, tanggal desc);
create index if not exists idx_activities_tanggal on public.activities (tanggal desc);
create index if not exists idx_activities_status on public.activities (status_verifikasi);

-- 4. Fungsi & Trigger Updated_At otomatis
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

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists set_anggota_updated_at on public.anggota;
create trigger set_anggota_updated_at
  before update on public.anggota
  for each row execute function public.handle_updated_at();

drop trigger if exists set_activities_updated_at on public.activities;
create trigger set_activities_updated_at
  before update on public.activities
  for each row execute function public.handle_updated_at();

-- 5. Trigger otomatis membuat profil saat user baru mendaftar via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, role, nama, pangkat, nrp, ket, desa, kecamatan, kodim, koramil, tempat_ttd)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'role', 'babinsa'),
    coalesce(new.raw_user_meta_data->>'nama', split_part(coalesce(new.email, 'Personel'), '@', 1)),
    coalesce(new.raw_user_meta_data->>'pangkat', ''),
    coalesce(new.raw_user_meta_data->>'nrp', ''),
    coalesce(new.raw_user_meta_data->>'ket', ''),
    coalesce(new.raw_user_meta_data->>'desa', 'Wilayah Binaan'),
    coalesce(new.raw_user_meta_data->>'kecamatan', 'Kec. Cijulang'),
    coalesce(new.raw_user_meta_data->>'kodim', 'KOMANDO DISTRIK MILITER 0625/PANGANDARAN'),
    coalesce(new.raw_user_meta_data->>'koramil', 'KOMANDO RAYON MILITER 2502/CIJULANG'),
    coalesce(new.raw_user_meta_data->>'tempat_ttd', 'Cijulang')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6. Helper cek apakah user saat ini adalah Admin Koramil
create or replace function public.is_koramil_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and lower(trim(role)) = 'admin'
  );
$$;

revoke execute on function public.is_koramil_admin() from public, anon;
grant execute on function public.is_koramil_admin() to authenticated;

-- 7. Hak Akses & Row Level Security (RLS)
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.anggota to authenticated;
grant select, insert, update, delete on public.activities to authenticated;

alter table public.profiles enable row level security;
alter table public.anggota enable row level security;
alter table public.activities enable row level security;

drop policy if exists "Profiles selectable by owner or admin" on public.profiles;
create policy "Profiles selectable by owner or admin"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or public.is_koramil_admin());

drop policy if exists "Profiles updatable by owner or admin" on public.profiles;
create policy "Profiles updatable by owner or admin"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id or public.is_koramil_admin())
  with check ((select auth.uid()) = id or public.is_koramil_admin());

drop policy if exists "Profiles insertable by self" on public.profiles;
create policy "Profiles insertable by self"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id or public.is_koramil_admin());

drop policy if exists "Anggota readable by authenticated" on public.anggota;
create policy "Anggota readable by authenticated"
  on public.anggota for select
  to authenticated
  using (true);

drop policy if exists "Anggota manageable by admin" on public.anggota;
create policy "Anggota manageable by admin"
  on public.anggota for all
  to authenticated
  using (public.is_koramil_admin())
  with check (public.is_koramil_admin());

drop policy if exists "Activities selectable by owner or admin" on public.activities;
create policy "Activities selectable by owner or admin"
  on public.activities for select
  to authenticated
  using ((select auth.uid()) = user_id or public.is_koramil_admin());

drop policy if exists "Activities insertable by owner" on public.activities;
create policy "Activities insertable by owner"
  on public.activities for insert
  to authenticated
  with check ((select auth.uid()) = user_id or public.is_koramil_admin());

drop policy if exists "Activities updatable by owner or admin" on public.activities;
create policy "Activities updatable by owner or admin"
  on public.activities for update
  to authenticated
  using ((select auth.uid()) = user_id or public.is_koramil_admin())
  with check ((select auth.uid()) = user_id or public.is_koramil_admin());

drop policy if exists "Activities deletable by owner or admin" on public.activities;
create policy "Activities deletable by owner or admin"
  on public.activities for delete
  to authenticated
  using ((select auth.uid()) = user_id or public.is_koramil_admin());

-- 8. Storage Bucket untuk Foto Dokumentasi Kegiatan
insert into storage.buckets (id, name, public)
values ('dokumentasi', 'dokumentasi', true)
on conflict (id) do nothing;

drop policy if exists "Public read dokumentasi" on storage.objects;
create policy "Public read dokumentasi"
  on storage.objects for select
  using (bucket_id = 'dokumentasi');

drop policy if exists "Authenticated upload dokumentasi" on storage.objects;
create policy "Authenticated upload dokumentasi"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'dokumentasi');

drop policy if exists "Authenticated update dokumentasi" on storage.objects;
create policy "Authenticated update dokumentasi"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'dokumentasi')
  with check (bucket_id = 'dokumentasi');

drop policy if exists "Owner or admin delete dokumentasi" on storage.objects;
create policy "Owner or admin delete dokumentasi"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'dokumentasi');

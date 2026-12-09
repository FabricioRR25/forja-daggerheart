-- Rode no Supabase: SQL Editor > New query > Run.
-- Pode rodar de novo sem perder o que já foi salvo.

create table if not exists public.ambientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  at bigint not null,
  env jsonb not null,
  unique (user_id, at)
);
alter table public.ambientes enable row level security;
revoke all on public.ambientes from anon;
grant select, insert, delete on public.ambientes to authenticated;
drop policy if exists "ver os meus" on public.ambientes;
drop policy if exists "salvar os meus" on public.ambientes;
drop policy if exists "apagar os meus" on public.ambientes;
create policy "ver os meus" on public.ambientes for select to authenticated using (user_id = (select auth.uid()));
create policy "salvar os meus" on public.ambientes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "apagar os meus" on public.ambientes for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.monstros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  at bigint not null,
  dados jsonb not null,
  unique (user_id, at)
);
alter table public.monstros enable row level security;
revoke all on public.monstros from anon;
grant select, insert, delete on public.monstros to authenticated;
drop policy if exists "ver os meus" on public.monstros;
drop policy if exists "salvar os meus" on public.monstros;
drop policy if exists "apagar os meus" on public.monstros;
create policy "ver os meus" on public.monstros for select to authenticated using (user_id = (select auth.uid()));
create policy "salvar os meus" on public.monstros for insert to authenticated with check (user_id = (select auth.uid()));
create policy "apagar os meus" on public.monstros for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.mapas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  at bigint not null,
  dados jsonb not null,
  unique (user_id, at)
);
alter table public.mapas enable row level security;
revoke all on public.mapas from anon;
grant select, insert, delete on public.mapas to authenticated;
drop policy if exists "ver os meus" on public.mapas;
drop policy if exists "salvar os meus" on public.mapas;
drop policy if exists "apagar os meus" on public.mapas;
create policy "ver os meus" on public.mapas for select to authenticated using (user_id = (select auth.uid()));
create policy "salvar os meus" on public.mapas for insert to authenticated with check (user_id = (select auth.uid()));
create policy "apagar os meus" on public.mapas for delete to authenticated using (user_id = (select auth.uid()));

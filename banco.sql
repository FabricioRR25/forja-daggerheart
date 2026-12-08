-- Rode uma vez no Supabase: SQL Editor > New query > Run.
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
create policy "ver os meus" on public.ambientes for select to authenticated using (user_id = (select auth.uid()));
create policy "salvar os meus" on public.ambientes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "apagar os meus" on public.ambientes for delete to authenticated using (user_id = (select auth.uid()));

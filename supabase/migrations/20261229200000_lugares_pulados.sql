-- 29/12/2026 (fundadora): o que a pessoa arrastou para o lado ("não quero") no Descobrir fica na conta,
-- para não voltar em outro aparelho nem quando o iPhone apaga a memória do navegador.
create table if not exists public.lugares_pulados (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  place_id text not null check (length(place_id) between 1 and 200),
  criado_em timestamptz not null default now(),
  primary key (user_id, place_id)
);
alter table public.lugares_pulados enable row level security;
create policy "pulados: só a pessoa vê" on public.lugares_pulados for select to authenticated using (user_id = (select auth.uid()));
create policy "pulados: só a pessoa grava" on public.lugares_pulados for insert to authenticated with check (user_id = (select auth.uid()));
create policy "pulados: só a pessoa apaga" on public.lugares_pulados for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.lugares_pulados from anon;
grant select, insert, delete on public.lugares_pulados to authenticated;

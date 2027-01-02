-- D-195 (02/01/2027): o que as pessoas mais procuram nas redes, com prova pública. Para cada lugar, o vídeo
-- público mais curtido dos últimos meses que fala dele (TikTok), a data e as curtidas; e o preço dito na legenda.
-- Só acrescenta colunas vazias; nada existente muda.
-- Volta: alter table public.lugares drop column video_url, drop column video_em, drop column redes_curtidas, drop column preco_em;
alter table public.lugares
  add column if not exists video_url text check (video_url is null or video_url ~ '^https://www\.tiktok\.com/@[A-Za-z0-9._-]+/video/[0-9]{8,25}$'),
  add column if not exists video_em date,
  add column if not exists redes_curtidas integer check (redes_curtidas is null or redes_curtidas >= 0),
  add column if not exists preco_em date;
comment on column public.lugares.video_url is 'Vídeo público (TikTok) mais curtido sobre o lugar. O app só carrega o player quando a pessoa toca.';
comment on column public.lugares.video_em is 'Data do vídeo.';
comment on column public.lugares.redes_curtidas is 'Curtidas do vídeo na data da pesquisa (sinal de "em alta").';
comment on column public.lugares.preco_em is 'Data do preço. Com preco_fonte = vídeo, a fonte é video_url. Preço com mais de 12 meses não aparece.';
create index if not exists lugares_em_alta on public.lugares (destino_id, redes_curtidas desc) where redes_curtidas is not null;

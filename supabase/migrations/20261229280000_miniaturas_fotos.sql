-- Miniaturas das fotos enviadas (29/12): o app gera <nome>.mini.jpg ao lado de <nome>.jpg.
-- Quem pode ver a original pode ver a miniatura; ninguém mais. Envio e exclusão seguem as regras da pasta própria.
create or replace function privado.original_da_mini(p_nome text) returns text
  language sql immutable set search_path to ''
as $$ select regexp_replace(p_nome, '\.mini\.jpg$', '.jpg') $$;
grant execute on function privado.original_da_mini(text) to anon, authenticated;

alter policy "enviadas: ler" on storage.objects using (
  bucket_id = 'fotos-enviadas' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.fotos_enviadas f where f.caminho = privado.original_da_mini(objects.name) and f.status = 'aprovada')
    or (select privado.eh_moderador())
  )
);

alter policy "viagem: ler" on storage.objects using (
  bucket_id = 'fotos-viagem' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or privado.pode_ver_arquivo_viagem(privado.original_da_mini(name))
  )
);

alter policy "fotos-viagem: roteiro aberto, fotos da dona nos lugares" on storage.objects using (
  bucket_id = 'fotos-viagem' and privado.foto_de_roteiro_aberto(privado.original_da_mini(name))
);

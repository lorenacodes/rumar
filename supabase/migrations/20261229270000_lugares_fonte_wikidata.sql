-- 29/12 (fundadora: "todas as cidades com lugares bem pesquisados"): lugares turísticos com foto vindos do Wikidata.
alter table public.lugares drop constraint if exists lugares_fonte_check;
alter table public.lugares add constraint lugares_fonte_check check (fonte = any (array['osm','curadoria','pesquisa','cnpj','usuario','wikidata']));

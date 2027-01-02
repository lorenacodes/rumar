-- D-195 (fundadora, 02/01/2027): prato que serve mais de uma pessoa, visto em vídeo. Só acrescenta colunas.
-- Mesma fonte e data do preço (preco_fonte / preco_em); vale 12 meses como o preço.
alter table public.lugares
  add column if not exists divide_item text check (divide_item is null or char_length(divide_item) <= 60),
  add column if not exists divide_centavos integer check (divide_centavos is null or divide_centavos > 0),
  add column if not exists divide_pessoas smallint check (divide_pessoas is null or divide_pessoas between 2 and 20);
comment on column public.lugares.divide_item is 'Prato que dá para dividir (ex.: Cozido), visto em vídeo.';
comment on column public.lugares.divide_centavos is 'Preço do prato inteiro, em centavos.';
comment on column public.lugares.divide_pessoas is 'Quantas pessoas o prato serve, segundo o vídeo.';

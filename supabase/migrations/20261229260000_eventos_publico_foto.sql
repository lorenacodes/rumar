alter table public.eventos_destino
  add column if not exists publico bigint check (publico is null or publico > 0),
  add column if not exists publico_ano int,
  add column if not exists publico_fonte text check (publico_fonte is null or publico_fonte ~ '^https://'),
  add column if not exists foto text check (foto is null or foto ~ '^https://upload\.wikimedia\.org/'),
  add column if not exists foto_credito text,
  add column if not exists foto_pagina text check (foto_pagina is null or foto_pagina ~ '^https://commons\.wikimedia\.org/');

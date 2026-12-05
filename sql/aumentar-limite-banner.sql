-- Aumenta o limite de upload do bucket 'capas' (imagens de banner) de 2 MB para 10 MB.
-- Rode este script no SQL Editor do Lovable/Supabase.
-- Idempotente: pode ser executado mais de uma vez sem erro.

update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/gif']
where id = 'capas';

-- Garante a criação do bucket caso ele ainda não exista.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'capas',
  'capas',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/gif']
)
on conflict (id) do update set
  file_size_limit = 10485760;

-- Conferência (deve retornar 10485760).
select id, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'capas';

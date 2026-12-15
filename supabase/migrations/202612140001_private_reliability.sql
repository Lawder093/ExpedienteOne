-- Archivo interno, solo a través de la API de superadministración.
-- No modifica evaluaciones ni concede lectura clínica al administrador.
begin;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('microtalento-fiabilidad','microtalento-fiabilidad',false,3145728,
  array['application/pdf','text/csv','text/markdown','application/json'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- RESTRICTIVE impide que una política permisiva ajena abra este bucket.
-- Ni siquiera un JWT root descarga directamente: el servidor comprueba micro_is_root().
drop policy if exists micro_reliability_no_client_access on storage.objects;
create policy micro_reliability_no_client_access on storage.objects
as restrictive for all to anon,authenticated
using (bucket_id <> 'microtalento-fiabilidad')
with check (bucket_id <> 'microtalento-fiabilidad');
commit;

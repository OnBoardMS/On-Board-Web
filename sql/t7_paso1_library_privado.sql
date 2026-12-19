-- =====================================================================
-- T7 · Punto 1 — Bucket `library` privado (URLs firmadas)
-- ---------------------------------------------------------------------
-- 1) El bucket `library` deja de ser público: las URLs públicas guardadas
--    en library_files.file_url dejan de abrir el archivo. Desde ahora los
--    archivos se entregan con URLs firmadas que caducan (rutas /api del sitio):
--      - miniaturas: cualquier usuario del panel
--      - originales: developer/admin/supervisor, o con descarga aprobada
--      - enlaces compartidos: hasta que caduca el enlace
-- 2) Se quita "Permitir lectura publica de library" y se crea
--    "Admins leen library" (solo developer/admin/supervisor). Storage la
--    necesita para que puedan borrar archivos y subir miniaturas.
-- 3) Se quita "Usuario marca como usada su solicitud" (download_requests):
--    ahora la marca el servidor, al entregar la descarga.
--
-- NO borra ningún archivo ni fila. NO toca avatars, portfolio ni
-- project_resources (siguen públicos).
--
-- ORDEN IMPORTANTE: ejecutar cuando el código nuevo esté PUBLICADO en
-- producción. Con el código viejo, en el sitio publicado dejarían de verse
-- los archivos de la biblioteca y los enlaces compartidos.
--
-- Para volver atrás (solo si lo necesitas):
--   update storage.buckets set public = true where id = 'library';
-- =====================================================================

begin;

do $$
declare
  v_missing text;
begin
  if not exists (select 1 from storage.buckets where id = 'library') then
    raise exception 'No existe el bucket library. No se cambió nada: pásale este mensaje a Claude.';
  end if;

  select string_agg(p.n, ', ') into v_missing
  from (values
    ('storage', 'objects', 'Permitir lectura publica de library'),
    ('public', 'download_requests', 'Usuario marca como usada su solicitud')
  ) as p(s, t, n)
  where not exists (
    select 1 from pg_policies
    where schemaname = p.s and tablename = p.t and policyname = p.n
  );

  if v_missing is not null then
    raise exception 'No se encontraron las policies: %. No se cambió nada: pásale este mensaje a Claude.', v_missing;
  end if;
end $$;

-- 1) Bucket privado
update storage.buckets set public = false where id = 'library';

-- 2) Lectura solo para quien gestiona la biblioteca
drop policy "Permitir lectura publica de library" on storage.objects;

create policy "Admins leen library"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'library'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('developer', 'admin', 'supervisor')
    )
  );

-- 3) La solicitud usada la marca el servidor
drop policy "Usuario marca como usada su solicitud" on public.download_requests;

commit;

-- ---------------------------------------------------------------------
-- Verificación (ejecútala aparte). Lo esperado:
--   library | public = false
--   y en policies: "Admins leen library" (SELECT) y ya NO
--   "Permitir lectura publica de library" ni "Usuario marca como usada su solicitud".
-- ---------------------------------------------------------------------
-- select id, public from storage.buckets where id = 'library';
--
-- select schemaname, tablename, policyname, cmd from pg_policies
-- where (schemaname = 'storage' and tablename = 'objects'
--        and (qual ilike '%library%' or with_check ilike '%library%'))
--    or (schemaname = 'public' and tablename = 'download_requests')
-- order by tablename, cmd, policyname;

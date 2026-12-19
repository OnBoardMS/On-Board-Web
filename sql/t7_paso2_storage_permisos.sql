-- =====================================================================
-- T7 · Punto 2 — Permisos de Storage para avatars y project_resources
-- ---------------------------------------------------------------------
-- Hoy cualquier usuario con sesión puede subir a avatars, y subir o borrar
-- cualquier archivo de project_resources. Este script aplica en Storage
-- las mismas reglas que ya aplica la app:
--
-- avatars (subir):
--   - cada usuario, en su carpeta  avatars/<su id>/...
--   - developer, admin y supervisor, en cualquier carpeta (editan usuarios)
--
-- project_resources (subir y borrar; ruta  <id del proyecto>/...):
--   - developer, admin, supervisor y community, en cualquier proyecto
--   - designer y filmmaker, solo en los proyectos que tienen asignados
--
-- NO cambia la lectura pública (eso es el punto 1, URLs firmadas).
-- NO toca library ni portfolio.
-- NO borra ningún archivo.
--
-- ORDEN IMPORTANTE: ejecutar cuando el código nuevo esté PUBLICADO en
-- producción (avatares en carpeta por usuario). Con el código viejo, en el
-- sitio publicado solo developer/admin/supervisor podrían cambiar avatares.
-- =====================================================================

begin;

do $$
declare
  v_missing text;
begin
  -- Seguro: las 3 policies que se reemplazan deben existir con estos nombres
  select string_agg(n, ', ') into v_missing
  from unnest(array[
    'Permitir subida a usuarios autenticados',
    'Autenticados suben recursos',
    'Autenticados borran recursos'
  ]) as n
  where not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = n
  );

  if v_missing is not null then
    raise exception 'No se encontraron las policies: %. No se cambió nada: pásale este mensaje a Claude.', v_missing;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- avatars
-- ---------------------------------------------------------------------
drop policy "Permitir subida a usuarios autenticados" on storage.objects;

create policy "Cada usuario sube su avatar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.role in ('developer', 'admin', 'supervisor')
      )
    )
  );

-- ---------------------------------------------------------------------
-- project_resources
-- ---------------------------------------------------------------------
drop policy "Autenticados suben recursos" on storage.objects;
drop policy "Autenticados borran recursos" on storage.objects;

create policy "Equipo del proyecto sube recursos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'project_resources'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (
          p.role in ('developer', 'admin', 'supervisor', 'community')
          or (
            p.role in ('designer', 'filmmaker')
            and exists (
              select 1 from public.jobs j
              where j.id::text = (storage.foldername(name))[1]
                and j.assigned_to = p.id
            )
          )
        )
    )
  );

create policy "Equipo del proyecto borra recursos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'project_resources'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (
          p.role in ('developer', 'admin', 'supervisor', 'community')
          or (
            p.role in ('designer', 'filmmaker')
            and exists (
              select 1 from public.jobs j
              where j.id::text = (storage.foldername(name))[1]
                and j.assigned_to = p.id
            )
          )
        )
    )
  );

commit;

-- ---------------------------------------------------------------------
-- Verificación (ejecútala aparte). Lo esperado: 3 filas nuevas
--   "Cada usuario sube su avatar"         INSERT
--   "Equipo del proyecto borra recursos"  DELETE
--   "Equipo del proyecto sube recursos"   INSERT
-- y ya NO deben aparecer las 3 antiguas.
-- ---------------------------------------------------------------------
-- select policyname, cmd, roles from pg_policies
-- where schemaname = 'storage' and tablename = 'objects'
--   and (qual ilike '%avatars%' or with_check ilike '%avatars%'
--        or qual ilike '%project_resources%' or with_check ilike '%project_resources%')
-- order by policyname;

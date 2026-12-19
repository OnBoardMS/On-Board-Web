-- =====================================================================
-- T7 · Punto 3 — Quién puede crear notificaciones
-- ---------------------------------------------------------------------
-- Hoy cualquier usuario con sesión puede crear una notificación para
-- cualquier otro, con cualquier texto y cualquier enlace.
-- Este script reemplaza las policies de INSERT de public.notifications por
-- una sola, "Crear notificaciones permitidas":
--
-- A quién:
--   - developer, admin, supervisor y community → a cualquiera
--   - el resto de roles → solo a developer/admin/supervisor/community
--     (p. ej. solicitud de descarga, "proyecto en revisión") o a sí mismo
-- Enlace:
--   - vacío o ruta interna del sitio ("/panel/..."); no "https://..." ni "//..."
--   - el developer puede poner cualquier enlace (avisos masivos desde Dev)
-- Tamaño: título ≤ 200, mensaje ≤ 1000, enlace ≤ 500 caracteres.
--
-- Cubre todos los usos actuales de la app (biblioteca, proyectos, permisos
-- y Dev); no hace falta cambiar código.
-- NO cambia quién ve ni marca como leídas sus notificaciones.
-- NO borra ninguna notificación. Las funciones y jobs del sistema
-- (p. ej. avisos de visitas por pg_cron) no dependen de estas policies.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) (Opcional) Ver las policies actuales de notifications:
-- ---------------------------------------------------------------------
-- select policyname, cmd, roles, qual, with_check from pg_policies
-- where schemaname = 'public' and tablename = 'notifications' order by cmd, policyname;

-- ---------------------------------------------------------------------
-- 2) Cambio
-- ---------------------------------------------------------------------
begin;

do $$
declare
  v_all int;
  v_pol record;
begin
  -- Una policy FOR ALL también da lectura/edición: no se toca a ciegas.
  select count(*) into v_all from pg_policies
  where schemaname = 'public' and tablename = 'notifications' and cmd = 'ALL';
  if v_all > 0 then
    raise exception 'notifications tiene % policy(s) FOR ALL. No se cambió nada: pásale a Claude el resultado de la consulta 1).', v_all;
  end if;

  for v_pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'notifications' and cmd = 'INSERT'
  loop
    execute format('drop policy %I on public.notifications', v_pol.policyname);
    raise notice 'Eliminada la policy de INSERT: %', v_pol.policyname;
  end loop;

  create policy "Crear notificaciones permitidas"
    on public.notifications
    for insert
    to authenticated
    with check (
      -- Tamaños
      char_length(coalesce(title, ''))   <= 200
      and char_length(coalesce(message, '')) <= 1000
      and char_length(coalesce(link, ''))    <= 500
      -- A quién
      and (
        user_id = (select auth.uid())
        or exists (
          select 1 from public.profiles s
          where s.id = (select auth.uid())
            and s.role in ('developer', 'admin', 'supervisor', 'community')
        )
        or exists (
          select 1 from public.profiles t
          where t.id = notifications.user_id
            and t.role in ('developer', 'admin', 'supervisor', 'community')
        )
      )
      -- Enlace: interno ("/algo", no "//algo"), salvo el developer
      and (
        link is null
        or link = ''
        or link ~ '^/($|[^/\\])'
        or exists (
          select 1 from public.profiles s
          where s.id = (select auth.uid()) and s.role = 'developer'
        )
      )
    );
  raise notice 'Creada la policy "Crear notificaciones permitidas".';
end $$;

commit;

-- ---------------------------------------------------------------------
-- 3) Verificación (ejecútala aparte). Lo esperado: una sola fila de INSERT,
--    "Crear notificaciones permitidas".
-- ---------------------------------------------------------------------
-- select policyname, cmd, roles from pg_policies
-- where schemaname = 'public' and tablename = 'notifications' and cmd = 'INSERT';

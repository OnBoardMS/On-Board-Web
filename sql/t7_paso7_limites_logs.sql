-- =====================================================================
-- T7 · Punto 7 — Límites y limpieza automática de dev_logs y page_views
-- ---------------------------------------------------------------------
-- Estas dos tablas aceptan inserciones públicas (cualquier visitante).
-- 1) Límite de tamaño de cada campo de texto (CHECK ... NOT VALID: aplica a
--    los registros NUEVOS; los existentes no se revisan ni se tocan).
--    La app ya recorta a estos mismos tamaños antes de enviar
--    (components/DevErrorLogger.tsx y components/PageViewTracker.tsx).
-- 2) Limpieza diaria con pg_cron (como "cleanup-audit-logs"):
--      dev_logs   → se borran los de más de 30 días
--      page_views → se borran los de más de 90 días
--    El panel de Dev muestra los últimos 100 logs y las visitas de 30 días.
--
-- Ejecutar en el SQL Editor de Supabase, DESPUÉS de tener el código nuevo.
-- =====================================================================

begin;

do $$
declare
  v_missing text;
begin
  -- Comprobar que existen las columnas antes de crear nada
  select string_agg(t.tabla || '.' || t.columna, ', ') into v_missing
  from (values
    ('dev_logs', 'level'), ('dev_logs', 'message'), ('dev_logs', 'stack'),
    ('dev_logs', 'pathname'), ('dev_logs', 'user_agent'), ('dev_logs', 'created_at'),
    ('page_views', 'pathname'), ('page_views', 'created_at')
  ) as t(tabla, columna)
  where not exists (
    select 1 from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = t.tabla and c.column_name = t.columna
  );

  if v_missing is not null then
    raise exception 'Faltan columnas: %. No se cambió nada: pásale este mensaje a Claude.', v_missing;
  end if;

  if not exists (select 1 from pg_constraint where conrelid = 'public.dev_logs'::regclass and conname = 'dev_logs_lengths_check') then
    alter table public.dev_logs add constraint dev_logs_lengths_check check (
          char_length(coalesce(level, ''))      <= 30
      and char_length(coalesce(message, ''))    <= 2000
      and char_length(coalesce(stack, ''))      <= 10000
      and char_length(coalesce(pathname, ''))   <= 500
      and char_length(coalesce(user_agent, '')) <= 500
    ) not valid;
    raise notice 'Creada dev_logs_lengths_check.';
  else
    raise notice 'dev_logs_lengths_check ya existía: no se tocó.';
  end if;

  if not exists (select 1 from pg_constraint where conrelid = 'public.page_views'::regclass and conname = 'page_views_lengths_check') then
    alter table public.page_views add constraint page_views_lengths_check check (
      char_length(coalesce(pathname, '')) <= 500
    ) not valid;
    raise notice 'Creada page_views_lengths_check.';
  else
    raise notice 'page_views_lengths_check ya existía: no se tocó.';
  end if;
end $$;

-- Limpieza diaria (hora UTC). Si un job con el mismo nombre ya existe, se actualiza.
select cron.schedule(
  'cleanup-dev-logs',
  '20 8 * * *',
  $$delete from public.dev_logs where created_at < now() - interval '30 days'$$
);

select cron.schedule(
  'cleanup-page-views',
  '25 8 * * *',
  $$delete from public.page_views where created_at < now() - interval '90 days'$$
);

commit;

-- ---------------------------------------------------------------------
-- Verificación (ejecútala aparte). Lo esperado:
--   2 filas de restricciones y 2 filas de jobs (active = true).
-- ---------------------------------------------------------------------
-- select conrelid::regclass as tabla, conname, convalidated
-- from pg_constraint
-- where conname in ('dev_logs_lengths_check', 'page_views_lengths_check');
--
-- select jobname, schedule, command, active from cron.job
-- where jobname in ('cleanup-dev-logs', 'cleanup-page-views');

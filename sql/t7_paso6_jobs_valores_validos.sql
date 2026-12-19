-- =====================================================================
-- T7 · Punto 6 — Solo valores válidos en estado, prioridad y tipo de jobs
-- ---------------------------------------------------------------------
-- Añade 3 restricciones CHECK a public.jobs con los mismos valores que
-- usa la app (utils/jobs.ts: JOB_STAGES, JOB_TYPES; prioridad Normal/Alta).
-- Un valor distinto (por error o desde la consola) se rechaza.
--
-- NO borra ni modifica ninguna fila. Si algún proyecto ya tiene un valor
-- fuera de la lista, se detiene y no cambia nada.
-- Un valor vacío (NULL) sigue permitido, como hoy.
--
-- OJO: si en el futuro se agrega una etapa, prioridad o tipo nuevo en la
-- app, hay que actualizar también la restricción correspondiente.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) (Opcional) Ver proyectos con valores fuera de la lista. Lo esperado: 0 filas.
-- ---------------------------------------------------------------------
-- select id, titulo, estado, prioridad, tipo from public.jobs
-- where estado not in ('Por hacer', 'En diseño', 'En revisión', 'Entregado')
--    or prioridad not in ('Normal', 'Alta')
--    or tipo not in ('Diseño', 'Impresión', 'Uniformes / franelas', 'Stickers', 'Reel / video',
--                    'Fotos', 'Jingle / audio', 'Publicación', 'Otro');

-- ---------------------------------------------------------------------
-- 2) Cambio
-- ---------------------------------------------------------------------
begin;

do $$
declare
  v_bad int;
begin
  select count(*) into v_bad from public.jobs
  where estado not in ('Por hacer', 'En diseño', 'En revisión', 'Entregado')
     or prioridad not in ('Normal', 'Alta')
     or tipo not in ('Diseño', 'Impresión', 'Uniformes / franelas', 'Stickers', 'Reel / video',
                     'Fotos', 'Jingle / audio', 'Publicación', 'Otro');

  if v_bad > 0 then
    raise exception 'Hay % proyecto(s) con valores fuera de la lista. No se cambió nada: ejecuta la consulta 1) y pásale el resultado a Claude.', v_bad;
  end if;

  if not exists (select 1 from pg_constraint where conrelid = 'public.jobs'::regclass and conname = 'jobs_estado_check') then
    alter table public.jobs add constraint jobs_estado_check
      check (estado in ('Por hacer', 'En diseño', 'En revisión', 'Entregado'));
    raise notice 'Creada jobs_estado_check.';
  else
    raise notice 'jobs_estado_check ya existía: no se tocó.';
  end if;

  if not exists (select 1 from pg_constraint where conrelid = 'public.jobs'::regclass and conname = 'jobs_prioridad_check') then
    alter table public.jobs add constraint jobs_prioridad_check
      check (prioridad in ('Normal', 'Alta'));
    raise notice 'Creada jobs_prioridad_check.';
  else
    raise notice 'jobs_prioridad_check ya existía: no se tocó.';
  end if;

  if not exists (select 1 from pg_constraint where conrelid = 'public.jobs'::regclass and conname = 'jobs_tipo_check') then
    alter table public.jobs add constraint jobs_tipo_check
      check (tipo in ('Diseño', 'Impresión', 'Uniformes / franelas', 'Stickers', 'Reel / video',
                      'Fotos', 'Jingle / audio', 'Publicación', 'Otro'));
    raise notice 'Creada jobs_tipo_check.';
  else
    raise notice 'jobs_tipo_check ya existía: no se tocó.';
  end if;
end $$;

commit;

-- ---------------------------------------------------------------------
-- 3) Verificación (ejecútala aparte). Lo esperado: 3 filas.
-- ---------------------------------------------------------------------
-- select conname, pg_get_constraintdef(oid) as definicion from pg_constraint
-- where conrelid = 'public.jobs'::regclass and contype = 'c'
--   and conname in ('jobs_estado_check', 'jobs_prioridad_check', 'jobs_tipo_check')
-- order by conname;

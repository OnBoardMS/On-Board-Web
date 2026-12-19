-- =====================================================================
-- T7 · Punto 10 — El developer puede borrar los logs de errores (dev_logs)
-- ---------------------------------------------------------------------
-- Problema: en /panel/dev, "Borrar todos los logs" no borraba nada
-- (Supabase no da error cuando una policy no deja borrar: solo borra 0 filas),
-- y al pulsar "Actualizar" los logs volvían a aparecer.
--
-- Reemplaza las policies de DELETE de public.dev_logs por una sola:
-- "Solo developer borra dev_logs".
--
-- NO cambia quién puede ver ni registrar logs.
-- NO borra ningún registro.
-- La limpieza automática de 30 días (pg_cron, paso 7) corre como postgres
-- y no depende de estas policies: sigue funcionando igual.
--
-- Ejecutar en el SQL Editor de Supabase. El código nuevo de /panel/dev
-- ya avisa si no se pudo borrar, con o sin este SQL.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) (Opcional) Ver las policies actuales de dev_logs antes de cambiar:
-- ---------------------------------------------------------------------
-- select policyname, cmd, roles, qual from pg_policies
-- where schemaname = 'public' and tablename = 'dev_logs' order by cmd, policyname;

-- ---------------------------------------------------------------------
-- 2) Cambio
-- ---------------------------------------------------------------------
begin;

do $$
declare
  v_all  int;
  v_pol  record;
begin
  -- Una policy FOR ALL también da permisos de lectura/escritura: no se toca a ciegas.
  select count(*) into v_all
  from pg_policies
  where schemaname = 'public' and tablename = 'dev_logs' and cmd = 'ALL';

  if v_all > 0 then
    raise exception 'dev_logs tiene % policy(s) FOR ALL. No se cambió nada: pásale a Claude el resultado de la consulta 1).', v_all;
  end if;

  for v_pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'dev_logs' and cmd = 'DELETE'
  loop
    execute format('drop policy %I on public.dev_logs', v_pol.policyname);
    raise notice 'Eliminada la policy de DELETE: %', v_pol.policyname;
  end loop;

  create policy "Solo developer borra dev_logs"
    on public.dev_logs
    for delete
    to authenticated
    using (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.role = 'developer'
      )
    );
  raise notice 'Creada la policy "Solo developer borra dev_logs".';
end $$;

commit;

-- ---------------------------------------------------------------------
-- 3) Verificación (ejecútala aparte). Resultado esperado:
--    una sola fila con cmd = DELETE: "Solo developer borra dev_logs"
-- ---------------------------------------------------------------------
-- select policyname, cmd, roles from pg_policies
-- where schemaname = 'public' and tablename = 'dev_logs' and cmd = 'DELETE';

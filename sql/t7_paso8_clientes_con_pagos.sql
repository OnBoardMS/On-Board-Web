-- =====================================================================
-- T7 · Punto 8 — No permitir borrar un cliente que tiene pagos
-- ---------------------------------------------------------------------
-- Cambia la relación payments.client_id → clients.id de ON DELETE CASCADE
-- a ON DELETE RESTRICT. Con esto, borrar un cliente que tiene pagos da
-- error en vez de borrar su historial de cobros.
--
-- NO cambia jobs ni visits: esos se siguen borrando con el cliente.
-- NO borra ni modifica ninguna fila.
--
-- Ejecutar en el SQL Editor de Supabase, DESPUÉS de tener el código nuevo
-- de /panel/clients (el código ya funciona con o sin este SQL).
-- =====================================================================

begin;

do $$
declare
  v_count  int;
  v_name   text;
  v_action "char";
  v_cols   text;
begin
  select count(*) into v_count
  from pg_constraint
  where conrelid = 'public.payments'::regclass
    and confrelid = 'public.clients'::regclass
    and contype = 'f';

  if v_count <> 1 then
    raise exception 'Se esperaba 1 relación de payments hacia clients y hay %. No se cambió nada.', v_count;
  end if;

  select c.conname, c.confdeltype,
         (select string_agg(a.attname, ',') from pg_attribute a
           where a.attrelid = c.conrelid and a.attnum = any (c.conkey))
    into v_name, v_action, v_cols
  from pg_constraint c
  where c.conrelid = 'public.payments'::regclass
    and c.confrelid = 'public.clients'::regclass
    and c.contype = 'f';

  if v_cols <> 'client_id' then
    raise exception 'La relación % usa la(s) columna(s) "%" y no client_id. No se cambió nada.', v_name, v_cols;
  end if;

  if v_action = 'r' then
    raise notice 'La relación % ya es ON DELETE RESTRICT. No hay nada que cambiar.', v_name;
    return;
  end if;

  execute format('alter table public.payments drop constraint %I', v_name);
  execute format(
    'alter table public.payments add constraint %I foreign key (client_id) references public.clients(id) on delete restrict',
    v_name
  );
  raise notice 'Listo: % ahora es ON DELETE RESTRICT.', v_name;
end $$;

commit;

-- ---------------------------------------------------------------------
-- Verificación (ejecútala aparte). Resultado esperado:
--   payments  → on_delete = RESTRICT
--   jobs      → on_delete = CASCADE   (sin cambios)
--   visits    → on_delete = CASCADE   (sin cambios)
-- ---------------------------------------------------------------------
-- select conrelid::regclass as tabla, conname as relacion,
--        case confdeltype when 'c' then 'CASCADE' when 'r' then 'RESTRICT'
--             when 'a' then 'NO ACTION' when 'n' then 'SET NULL' when 'd' then 'SET DEFAULT' end as on_delete
-- from pg_constraint
-- where confrelid = 'public.clients'::regclass and contype = 'f'
-- order by 1;

-- ---------------------------------------------------------------------
-- Para volver atrás (solo si lo necesitas), cambia RESTRICT por CASCADE
-- en el mismo script, usando el nombre de la relación que salió arriba:
-- alter table public.payments drop constraint <nombre>;
-- alter table public.payments add constraint <nombre> foreign key (client_id)
--   references public.clients(id) on delete cascade;
-- ---------------------------------------------------------------------

-- =====================================================================
-- T7 · Punto 5 — Una sola cuota mensual fija por cliente y mes
-- ---------------------------------------------------------------------
-- Crea un índice único en payments: (cliente, año y mes de vence), solo
-- para las cuotas automáticas (payment_type = 'fixed_monthly').
-- Así, si dos personas pulsan "Generar cobros mensuales" a la vez, la
-- segunda cuota se rechaza en vez de duplicarse.
--
-- NO afecta a los cobros extra (payment_type = 'extra').
-- NO borra ni modifica ninguna fila. Si ya hay duplicados, se detiene y
-- no cambia nada.
--
-- Ejecutar en el SQL Editor de Supabase, DESPUÉS de tener el código nuevo
-- de /panel/payments (el código ya funciona con o sin este SQL).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) (Opcional) Ver si hay cuotas duplicadas hoy. Lo esperado: 0 filas.
-- ---------------------------------------------------------------------
-- select c.nombre, to_char(p.vence, 'MM/YYYY') as mes, count(*) as cuotas,
--        string_agg(p.id::text || ' (' || p.estado || ', $' || p.monto || ')', ', ') as cobros
-- from public.payments p
-- left join public.clients c on c.id = p.client_id
-- where p.payment_type = 'fixed_monthly'
-- group by c.nombre, p.client_id, extract(year from p.vence), extract(month from p.vence), to_char(p.vence, 'MM/YYYY')
-- having count(*) > 1
-- order by 1, 2;

-- ---------------------------------------------------------------------
-- 2) Cambio
-- ---------------------------------------------------------------------
begin;

do $$
declare
  v_type text;
  v_dups int;
begin
  select data_type into v_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'payments' and column_name = 'vence';

  if v_type is distinct from 'date' then
    raise exception 'payments.vence es de tipo "%" y no date. No se cambió nada: pásale este mensaje a Claude.', v_type;
  end if;

  select count(*) into v_dups from (
    select 1 from public.payments
    where payment_type = 'fixed_monthly'
    group by client_id, extract(year from vence), extract(month from vence)
    having count(*) > 1
  ) d;

  if v_dups > 0 then
    raise exception 'Hay % cliente(s)/mes con cuotas duplicadas. No se cambió nada: ejecuta la consulta 1) y pásale el resultado a Claude.', v_dups;
  end if;

  create unique index if not exists payments_one_fixed_monthly_per_client_month
    on public.payments (client_id, (extract(year from vence)), (extract(month from vence)))
    where payment_type = 'fixed_monthly';

  raise notice 'Listo: índice payments_one_fixed_monthly_per_client_month creado.';
end $$;

commit;

-- ---------------------------------------------------------------------
-- 3) Verificación (ejecútala aparte). Lo esperado: 1 fila con el índice.
-- ---------------------------------------------------------------------
-- select indexname, indexdef from pg_indexes
-- where schemaname = 'public' and tablename = 'payments'
--   and indexname = 'payments_one_fixed_monthly_per_client_month';

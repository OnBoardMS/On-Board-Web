// utils/payments.ts
// Cobros (tabla `payments`): tipos, cálculos y consultas del panel.
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayNashville } from "./formatDate";

export type Payment = {
  id: string; client_id: string; monto: number; vence: string;
  estado: string; metodo: string | null; fecha_pago: string | null;
  nota: string | null; payment_type: 'fixed_monthly' | 'extra';
  client?: { nombre: string };
};

/** Cliente con los datos necesarios para cobrar (cuota fija, día de pago). */
export type BillingClient = {
  id: string; nombre: string; cuota: number | null; dia_pago: number | null; dia_pago_2: number | null;
  estado: string; billing_type: 'fixed' | 'occasional';
};

export type PaymentPayload = {
  client_id: string; monto: number; vence: string; estado: string;
  metodo: string | null; fecha_pago: string | null; nota: string | null;
  payment_type: 'fixed_monthly' | 'extra';
};

export const PAYMENT_METHODS = ['Zelle', 'Efectivo', 'Tarjeta', 'Transferencia', 'Cheque', 'Otro'];

/** Fecha de hoy en Nashville, formato YYYY-MM-DD. */
export const todayISO = () => todayNashville();

/** Totales de las tarjetas: por cobrar, vencido y cobrado en el mes. */
export function computePaymentTotals(payments: Payment[], todayStr: string) {
  const currentMonthStr = todayStr.slice(0, 7);
  const pendientes = payments.filter(p => p.estado !== 'Pagado');
  const vencidos = pendientes.filter(p => p.vence < todayStr);
  const cobradosMes = payments.filter(p => p.estado === 'Pagado' && p.fecha_pago?.startsWith(currentMonthStr));
  const sum = (list: Payment[]) => list.reduce((acc, p) => acc + p.monto, 0);
  return { totalPorCobrar: sum(pendientes), totalVencido: sum(vencidos), totalCobradoMes: sum(cobradosMes) };
}

/** Fecha de vencimiento del mes (YYYY-MM) para un día de pago; si el mes es más corto, el último día (31 en febrero → 28/29). */
export function dueDateInMonth(monthStr: string, diaPago: number) {
  const [y, m] = monthStr.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${monthStr}-${String(Math.min(diaPago, lastDay)).padStart(2, '0')}`;
}

/** Código de Postgres al chocar con el índice único de cuotas (una cuota fija por cliente y fecha). */
export const DUPLICATE_MONTHLY_CODE = '23505';

/**
 * Cuotas mensuales que faltan por generar en el mes indicado (YYYY-MM):
 * clientes activos con cobro fijo, cuota y día de pago. Un cliente con segundo día de pago
 * tiene dos cuotas en el mes (cada una por el monto de `cuota`); se generan solo las que faltan.
 */
export function missingMonthlyCharges(clients: BillingClient[], payments: Payment[], monthStr: string) {
  return clients
    .filter(c => c.estado === 'Activo' && c.billing_type === 'fixed' && c.cuota && c.dia_pago)
    .flatMap(c => {
      const days = [c.dia_pago, c.dia_pago_2].filter((d): d is number => !!d).sort((a, b) => a - b);
      // En meses cortos dos días pueden caer en la misma fecha (30 y 31 en febrero): una sola cuota
      const dues = Array.from(new Set(days.map(d => dueDateInMonth(monthStr, d))));
      const existing = payments.filter(p =>
        p.client_id === c.id && p.payment_type === 'fixed_monthly' && p.vence.startsWith(monthStr)
      );
      const missing = dues.length - existing.length;
      if (missing <= 0) return [];
      // Si una cuota se movió de fecha a mano, cuenta igual: solo se crean las que faltan
      return dues
        .filter(vence => !existing.some(p => p.vence === vence))
        .slice(0, missing)
        .map(vence => ({
          client_id: c.id, monto: c.cuota, vence, estado: "Pendiente",
          nota: dues.length > 1 ? `Cuota mensual automática (${dues.indexOf(vence) + 1} de ${dues.length})` : "Cuota mensual automática",
          payment_type: 'fixed_monthly' as const,
        }));
    });
}

export async function listPayments(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("payments")
    .select(`*, client:clients(nombre)`)
    .order("vence", { ascending: true });
  return !error && data ? (data as Payment[]) : null;
}

export async function listBillingClients(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("clients")
    .select("id, nombre, cuota, dia_pago, dia_pago_2, estado, billing_type")
    .order("nombre");
  return (data as BillingClient[] | null) ?? null;
}

export async function createPayment(supabase: SupabaseClient, payload: object) {
  const { error } = await supabase.from("payments").insert([payload]);
  return { error };
}

export async function updatePayment(supabase: SupabaseClient, id: string, payload: Partial<PaymentPayload>) {
  const { error } = await supabase.from("payments").update(payload).eq("id", id);
  return { error };
}

export async function deletePayment(supabase: SupabaseClient, id: string) {
  const { error } = await supabase.from("payments").delete().eq("id", id);
  return { error };
}

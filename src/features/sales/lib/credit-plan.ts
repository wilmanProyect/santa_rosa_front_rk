import { addDaysIso } from '@/shared/lib/format'
import type { InstallmentFrequency } from '../types/sales.types'
import { allocate, percentOf, sumAmounts } from './sale-money'

/** Máximo de cuotas de un plan (la API lo valida igual). */
export const MAX_INSTALLMENTS = 120

/** Suma meses sin pasarse del último día del mes (31/01 + 1 → 28/02). Igual que la API. */
function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, lastDay))
  return target.toISOString().slice(0, 10)
}

function nextDate(date: string, frequency: InstallmentFrequency, n: number): string {
  if (frequency === 'WEEKLY') return addDaysIso(date, 7 * n)
  if (frequency === 'BIWEEKLY') return addDaysIso(date, 14 * n)
  if (frequency === 'QUARTERLY') return addMonths(date, 3 * n)
  if (frequency === 'SEMIANNUAL') return addMonths(date, 6 * n)
  return addMonths(date, n)
}

/** Interés simple sobre lo financiado, una sola vez. */
export const planInterest = (financed: number, percent: number | null) => (percent ? percentOf(financed, percent) : 0)

/** Lo que deben sumar las cuotas: lo financiado más el interés. */
export const planDue = (financed: number, percent: number | null) =>
  sumAmounts([financed, planInterest(financed, percent)])

/**
 * Cuotas iguales, como las genera la API: la primera un período después de la venta (o en
 * `firstDueOn`), y cada fecha contada desde esa base. Los centavos que sobran van a las primeras.
 */
export function equalInstallments(
  due: number,
  count: number,
  frequency: InstallmentFrequency,
  soldOn: string,
  firstDueOn?: string,
): { dueOn: string; amount: number }[] {
  const [base, offset] = firstDueOn ? [firstDueOn, 0] : [soldOn, 1]
  return allocate(due, Array<number>(count).fill(1)).map((amount, i) => ({
    dueOn: nextDate(base, frequency, i + offset),
    amount,
  }))
}

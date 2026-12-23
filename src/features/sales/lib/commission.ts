import { parsePrice } from '@/features/animals'
import { formatBs } from '@/shared/lib/format'
import type { Commission, CommissionType } from '../types/sales.types'

/** Comisión mientras se escribe: el valor vacío significa "la que corresponda" (oferta o vendedor). */
export interface CommissionDraft {
  type: CommissionType
  value: string
}

export const emptyCommission = (): CommissionDraft => ({ type: 'PERCENT', value: '' })

export const commissionDraft = (commission: Commission | null | undefined): CommissionDraft =>
  commission ? { type: commission.type, value: String(commission.value).replace('.', ',') } : emptyCommission()

/**
 * La comisión escrita: `undefined` si se dejó vacía, `null` si no es válida. Puede ser 0; el
 * porcentaje va de 0 a 100.
 */
export function parseCommission(draft: CommissionDraft): Commission | undefined | null {
  if (!draft.value.trim()) return undefined
  const value = parsePrice(draft.value)
  if (value === null || (draft.type === 'PERCENT' && value > 100)) return null
  return { type: draft.type, value }
}

export const COMMISSION_ERROR = 'un número de 0 en adelante (el porcentaje, hasta 100), con hasta 2 decimales'

/** "10 %" o "Bs 300,00 por animal". */
export function commissionText(commission: Commission): string {
  return commission.type === 'PERCENT'
    ? `${commission.value.toLocaleString('es-BO')} %`
    : `${formatBs(commission.value)} por animal`
}

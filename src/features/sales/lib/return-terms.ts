import type { ReturnTermsInput } from '../types/sales.types'

/** Porcentaje escrito por el usuario: de 0 a 100 con hasta 2 decimales; null si no es válido. */
export function parsePercent(text: string): number | null {
  const clean = text.trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(clean)) return null
  const value = Number(clean)
  return value <= 100 ? value : null
}

/** Días enteros de 1 a 365; null si no es válido. */
export function parseDays(text: string): number | null {
  const clean = text.trim()
  if (!/^\d{1,3}$/.test(clean)) return null
  const value = Number(clean)
  return value >= 1 && value <= 365 ? value : null
}

/** Campos del plazo de devolución, para Nueva venta y Editar venta. */
export interface ReturnTermsDraft {
  enabled: boolean
  days: string
  penaltyPercent: string
}

export const returnTermsDraft = (terms: ReturnTermsInput | null | undefined): ReturnTermsDraft =>
  terms
    ? { enabled: true, days: String(terms.days), penaltyPercent: String(terms.penaltyPercent).replace('.', ',') }
    : { enabled: false, days: '7', penaltyPercent: '' }

/** El plazo escrito: null si no admite devoluciones; un mensaje si no es válido. */
export function parseReturnTerms(draft: ReturnTermsDraft): ReturnTermsInput | null | string {
  if (!draft.enabled) return null
  const days = parseDays(draft.days)
  if (days === null) return 'Los días para devolver van de 1 a 365.'
  const penaltyPercent = draft.penaltyPercent.trim() ? parsePercent(draft.penaltyPercent) : 0
  if (penaltyPercent === null) return 'La multa por devolución es un porcentaje de 0 a 100, con hasta 2 decimales.'
  return { days, penaltyPercent }
}

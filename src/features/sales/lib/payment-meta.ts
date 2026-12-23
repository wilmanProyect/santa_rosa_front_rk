import { todayIso } from '@/shared/lib/format'
import { PROOF_REQUIRED_METHODS, type PaymentMethod, type PaymentProof } from '../types/sales.types'

export interface PaymentMeta {
  method: PaymentMethod
  paidOn: string
  reference: string
  /** Comprobante ya subido; se envía su id como `proofId`. */
  proof: PaymentProof | null
}

export const emptyPaymentMeta = (): PaymentMeta => ({ method: 'CASH', paidOn: todayIso(), reference: '', proof: null })

/** El comprobante es obligatorio en QR y transferencia. */
export const proofRequired = (method: PaymentMethod) => PROOF_REQUIRED_METHODS.includes(method)

/** Lo que falta para enviar la forma de pago; null si está completa. */
export function paymentMetaProblem(meta: PaymentMeta): string | null {
  return proofRequired(meta.method) && !meta.proof
    ? 'Adjunte el comprobante del pago (obligatorio en QR y transferencia).'
    : null
}

/** Campos que van al pago: referencia, comprobante, forma y fecha. */
export function paymentMetaBody(meta: PaymentMeta) {
  const reference = meta.method === 'CASH' ? '' : meta.reference.trim()
  return {
    method: meta.method,
    paidOn: meta.paidOn,
    reference: reference || undefined,
    proofId: meta.method === 'CASH' ? undefined : meta.proof?.id,
  }
}

import {
  emptyGood,
  goodsBody,
  goodsProblem,
  goodsTotal,
  type GoodDraft,
} from '@/features/inventory/lib/payment-goods'
import { todayIso } from '@/shared/lib/format'
import { PROOF_REQUIRED_METHODS, type PaymentMethod, type PaymentProof } from '../types/sales.types'

export interface PaymentMeta {
  method: PaymentMethod
  paidOn: string
  reference: string
  /** Comprobante ya subido; se envía su id como `proofId`. */
  proof: PaymentProof | null
  /** Pago en especie: productos, terrenos u otros bienes que entran al inventario. */
  goods: GoodDraft[]
}

export const emptyPaymentMeta = (): PaymentMeta => ({
  method: 'CASH',
  paidOn: todayIso(),
  reference: '',
  proof: null,
  goods: [emptyGood()],
})

/** El comprobante es obligatorio en QR y transferencia. */
export const proofRequired = (method: PaymentMethod) => PROOF_REQUIRED_METHODS.includes(method)

/** En especie no hay referencia ni comprobante: hay bienes. */
export const usesReference = (method: PaymentMethod) => method !== 'CASH' && method !== 'IN_KIND'

/** Monto de un pago en especie: la suma de sus bienes. null si no es en especie. */
export const inKindAmount = (meta: PaymentMeta): number | null =>
  meta.method === 'IN_KIND' ? goodsTotal(meta.goods) : null

/** Lo que falta para enviar la forma de pago; null si está completa. */
export function paymentMetaProblem(meta: PaymentMeta): string | null {
  if (meta.method === 'IN_KIND') return goodsProblem(meta.goods, meta.paidOn)
  return proofRequired(meta.method) && !meta.proof
    ? 'Adjunte el comprobante del pago (obligatorio en QR y transferencia).'
    : null
}

/** Campos que van al pago: referencia, comprobante, forma, fecha y, en especie, los bienes. */
export function paymentMetaBody(meta: PaymentMeta) {
  const withReference = usesReference(meta.method)
  const reference = withReference ? meta.reference.trim() : ''
  return {
    method: meta.method,
    paidOn: meta.paidOn,
    reference: reference || undefined,
    proofId: withReference ? meta.proof?.id : undefined,
    goods: meta.method === 'IN_KIND' ? goodsBody(meta.goods) : undefined,
  }
}

import { Badge } from '@/shared/ui'
import {
  COLLECTION_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  SALE_CHANNEL_LABELS,
  type CollectionStatus,
  type ReservationStatus,
  type Sale,
} from '../types/sales.types'

const COLLECTION_TONE = { PENDING: 'warning', PARTIAL: 'info', PAID: 'success' } as const satisfies Record<
  CollectionStatus,
  string
>
const RESERVATION_TONE = {
  ACTIVE: 'info',
  FULFILLED: 'success',
  CANCELLED: 'neutral',
  EXPIRED: 'warning',
} as const satisfies Record<ReservationStatus, string>

/** Estado de cobro, con "Vencida" (o "Cuota vencida", a crédito) si pasó el plazo y queda saldo; o "Anulada". */
export function SaleStatusBadges({ sale }: { sale: Sale }) {
  if (sale.status === 'CANCELLED' || !sale.collectionStatus) return <Badge tone="neutral">Anulada</Badge>
  return (
    <span className="row" style={{ gap: 4 }}>
      <Badge tone={COLLECTION_TONE[sale.collectionStatus]}>{COLLECTION_STATUS_LABELS[sale.collectionStatus]}</Badge>
      {sale.overdue && <Badge tone="danger">{sale.credit ? 'Cuota vencida' : 'Vencida'}</Badge>}
    </span>
  )
}

export function ReservationBadge({ status }: { status: ReservationStatus }) {
  return <Badge tone={RESERVATION_TONE[status]}>{RESERVATION_STATUS_LABELS[status]}</Badge>
}

/** "Feria · Expocruz", o solo "Venta directa". */
export function channelText(sale: Pick<Sale, 'channel' | 'eventName'>): string {
  return [SALE_CHANNEL_LABELS[sale.channel], sale.eventName].filter(Boolean).join(' · ')
}

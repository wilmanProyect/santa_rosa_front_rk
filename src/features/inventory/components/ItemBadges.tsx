import { formatDate, todayIso } from '@/shared/lib/format'
import { Badge } from '@/shared/ui'
import { isDurable, type InventoryItem } from '../types/inventory.types'

/** Días hasta la revisión desde hoy (negativo si ya pasó). */
const daysUntil = (date: string) => Math.round((Date.parse(date) - Date.parse(todayIso())) / 86_400_000)
const REVIEW_SOON_DAYS = 15

/** Etiquetas de la situación del artículo: mínimo, vencimientos, revisión, foto, desactivado. */
export function ItemBadges({ item }: { item: InventoryItem }) {
  const badges = []
  if (!item.isActive) badges.push(<Badge key="off">Desactivado</Badge>)
  if (item.lowStock) badges.push(<Badge key="low" tone="danger">{item.stock === 0 ? 'Sin stock' : 'Bajo mínimo'}</Badge>)
  if (item.expiredBatches > 0) badges.push(<Badge key="exp" tone="danger">Vencido</Badge>)
  if (item.expiringBatches > 0) badges.push(<Badge key="soon" tone="warning">Por vencer</Badge>)
  if (item.overdueReviews > 0) badges.push(<Badge key="rev" tone="danger">Revisión vencida</Badge>)
  else if (item.nextReview && daysUntil(item.nextReview) <= REVIEW_SOON_DAYS)
    badges.push(<Badge key="rev" tone="warning">Revisión próxima</Badge>)
  if (isDurable(item) && item.photos === 0) badges.push(<Badge key="photo" tone="warning">Falta la foto</Badge>)
  return (
    <span className="inv-badges">
      {badges.length ? badges : <Badge tone="success">Al día</Badge>}
      {item.nextExpiry && <span className="muted small">Vence {formatDate(item.nextExpiry)}</span>}
    </span>
  )
}

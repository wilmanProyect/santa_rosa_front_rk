import { formatDate } from '@/shared/lib/format'
import { Badge } from '@/shared/ui'
import type { InventoryItem } from '../types/inventory.types'

/** Etiquetas de la situación del artículo: mínimo, vencimientos, desactivado. */
export function ItemBadges({ item }: { item: InventoryItem }) {
  const badges = []
  if (!item.isActive) badges.push(<Badge key="off">Desactivado</Badge>)
  if (item.lowStock) badges.push(<Badge key="low" tone="danger">{item.stock === 0 ? 'Sin stock' : 'Bajo mínimo'}</Badge>)
  if (item.expiredBatches > 0) badges.push(<Badge key="exp" tone="danger">Vencido</Badge>)
  if (item.expiringBatches > 0) badges.push(<Badge key="soon" tone="warning">Por vencer</Badge>)
  return (
    <span className="inv-badges">
      {badges.length ? badges : <Badge tone="success">Al día</Badge>}
      {item.nextExpiry && <span className="muted small">Vence {formatDate(item.nextExpiry)}</span>}
    </span>
  )
}

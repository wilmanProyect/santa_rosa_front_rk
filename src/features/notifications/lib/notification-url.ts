import { CONTROLS_ROUTES, type ControlType } from '@/features/controls'
import { HEALTH_ROUTES } from '@/features/health'
import { LOCATIONS_ROUTES } from '@/features/locations'
import { REPRODUCTION_ROUTES } from '@/features/reproduction'
import { SALES_ROUTES } from '@/features/sales'
import { NOTIFICATIONS_ROUTES } from '../routes'
import type { NotificationTarget, NotificationType } from '../types/notifications.types'
import type { IconName } from '@/shared/ui'

/** Pantalla a la que lleva una notificación (`public/sw.js` repite estas reglas). */
export function notificationUrl(target: NotificationTarget | null): string {
  if (target?.type === 'BREEDING_SERVICE' && target.id) return REPRODUCTION_ROUTES.serviceDetail(target.id)
  if (target?.type === 'CONTROLS') return CONTROLS_ROUTES.forType((target.filter as ControlType | null) ?? 'WEANING')
  if (target?.type === 'NEWBORN_PROTOCOL') return HEALTH_ROUTES.protocolPending(target.filter ?? undefined)
  if (target?.type === 'LOCATION' && target.id) return LOCATIONS_ROUTES.locationDetail(target.id)
  if (target?.type === 'ANIMAL_GROUP' && target.id) return LOCATIONS_ROUTES.groupDetail(target.id)
  if (target?.type === 'SALE' && target.id) return SALES_ROUTES.detail(target.id)
  return NOTIFICATIONS_ROUTES.list
}

export const NOTIFICATION_ICONS: Record<NotificationType, IconName> = {
  BIRTH_UPCOMING: 'heart',
  WEANING_DUE: 'baby',
  WEIGHING_DUE: 'scale',
  HEALTH_DUE: 'shield',
  GENERAL_VACCINATION: 'syringe',
  QUARANTINE_DONE: 'pin',
  INSTALLMENT_DUE: 'dollar',
  NEWBORN_PROTOCOL_DUE: 'baby',
}

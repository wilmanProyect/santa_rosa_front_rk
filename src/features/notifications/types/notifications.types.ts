import type { ControlCounts, ControlType } from '@/features/controls'
import type { PaginationParams } from '@/shared/types/api.types'

export type NotificationType =
  | 'BIRTH_UPCOMING'
  | 'WEANING_DUE'
  | 'WEIGHING_DUE'
  | 'HEALTH_DUE'
  /** Vacunación general a 30, 7 y 1 días, y el mismo día. No lleva a ninguna pantalla. */
  | 'GENERAL_VACCINATION'
  /** 21 días en una ubicación o un lote de cuarentena. Lleva a la ubicación o al lote. */
  | 'QUARANTINE_DONE'
  /** Cuota de un plan de pagos a 3 días, el día del vencimiento y vencida. Lleva a la venta. */
  | 'INSTALLMENT_DUE'
  /** Crías con pasos del protocolo de recién nacidos para hoy o atrasados. Lleva a los pendientes. */
  | 'NEWBORN_PROTOCOL_DUE'

export interface NotificationTarget {
  type: 'BREEDING_SERVICE' | 'CONTROLS' | 'LOCATION' | 'ANIMAL_GROUP' | 'SALE' | 'NEWBORN_PROTOCOL'
  /** Id de la monta (BREEDING_SERVICE), de la ubicación (LOCATION), del lote (ANIMAL_GROUP) o de la venta (SALE). */
  id: string | null
  /** Tipo de control (CONTROLS) o estado de los pendientes (NEWBORN_PROTOCOL: OVERDUE, TODAY). */
  filter: ControlType | 'OVERDUE' | 'TODAY' | null
}

export interface AppNotification {
  id: string
  type: NotificationType
  title: string
  body: string
  target: NotificationTarget | null
  createdAt: string
  readAt: string | null
}

export interface NotificationFilters extends PaginationParams {
  unreadOnly?: boolean
}

export interface NotificationSettings {
  /** 1–24 */
  weighingIntervalMonths: number
  /** 1–24 */
  healthIntervalMonths: number
  /** 1–12 */
  weaningAgeMonths: number
  /** No futura. */
  weaningTrackingFrom: string
  /** 1–30 */
  upcomingDays: number
  /** 0–23, hora de la cabaña. */
  runHour: number
  /** Fecha aproximada de la vacunación general de todos los animales. null = sin programar. */
  generalVaccinationDate: string | null
  /** 1–36. Meses entre vacunaciones generales (12 = una vez al año). */
  generalVaccinationIntervalMonths: number
  /** Solo lectura: la programada o, si ya pasó, la siguiente de la serie. */
  nextGeneralVaccinationDate: string | null
  lastRunOn: string | null
  updatedAt: string
  updatedBy: string | null
}

export type UpdateNotificationSettingsRequest = Partial<
  Pick<
    NotificationSettings,
    | 'weighingIntervalMonths'
    | 'healthIntervalMonths'
    | 'weaningAgeMonths'
    | 'weaningTrackingFrom'
    | 'upcomingDays'
    | 'runHour'
    | 'generalVaccinationDate'
    | 'generalVaccinationIntervalMonths'
  >
>

export interface NotificationRunResult {
  date: string
  births: number
  created: number
  purged: number
  controls: Partial<Record<ControlType, ControlCounts & { notified: boolean }>>
}

/** Suscripción del navegador (`PushSubscription.toJSON()`). */
export interface PushSubscriptionBody {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

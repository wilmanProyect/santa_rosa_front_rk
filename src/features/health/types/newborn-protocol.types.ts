import type { Species } from '@/features/animals'
import type { DoseUnit, HealthEventType } from './health.types'

/** Tipos de evento que puede llevar un producto del protocolo. */
export const PROTOCOL_ITEM_TYPES = [
  'VITAMINS',
  'MINERALS',
  'INTERNAL_DEWORMING',
  'EXTERNAL_DEWORMING',
  'VACCINATION',
  'TREATMENT',
  'DIAGNOSIS',
  'OTHER_PROCEDURE',
] as const satisfies readonly HealthEventType[]
export type ProtocolItemType = (typeof PROTOCOL_ITEM_TYPES)[number]

export const MAX_PROTOCOL_ITEMS = 10
export const MAX_PROTOCOL_AGE_DAYS = 730

export interface ProtocolItem {
  id: string
  stepId: string
  /** Producto del catálogo veterinario (sin él no se descuenta del inventario). */
  product: { id: string; name: string; isActive: boolean } | null
  productName: string
  type: ProtocolItemType
  doseQuantity: number | null
  doseUnit: DoseUnit | null
  route: string | null
  position: number
  isActive: boolean
  /** Medicamento del inventario ligado al producto: de ahí sale la dosis. */
  stockItem: { id: string; name: string; unit: string } | null
  applications: number
}

export interface ProtocolStep {
  id: string
  name: string
  stage: string | null
  ageDays: number
  notes: string | null
  isActive: boolean
  items: ProtocolItem[]
  applications: number
  updatedAt: string
}

export interface NewbornProtocol {
  /** Se siguen las crías nacidas desde esta fecha. */
  trackingFrom: string
  steps: ProtocolStep[]
}

export interface ProtocolItemInput {
  id?: string
  productId?: string | null
  productName?: string
  type: ProtocolItemType
  doseQuantity?: number | null
  doseUnit?: DoseUnit | null
}

export interface ProtocolStepInput {
  name: string
  stage?: string | null
  ageDays: number
  notes?: string | null
  items: ProtocolItemInput[]
}

export type ProtocolStatus = 'DONE' | 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'LATER'
export type PendingStatusFilter = 'ALL' | 'OVERDUE' | 'TODAY' | 'UPCOMING'

export const PROTOCOL_STATUS_LABELS: Record<ProtocolStatus, string> = {
  DONE: 'Hecho',
  OVERDUE: 'Atrasado',
  TODAY: 'Hoy',
  UPCOMING: 'Próximo',
  LATER: 'Más adelante',
}

export const PROTOCOL_STATUS_TONES: Record<ProtocolStatus, 'success' | 'danger' | 'warning' | 'info' | 'neutral'> = {
  DONE: 'success',
  OVERDUE: 'danger',
  TODAY: 'warning',
  UPCOMING: 'info',
  LATER: 'neutral',
}

export interface ProtocolAnimal {
  id: string
  earTag: string | null
  name: string | null
  species: Species
  sex: string
  birthDate: string
  location: { id: string; name: string } | null
}

export interface PendingItem {
  itemId: string
  status: 'PENDING' | 'APPLIED' | 'SKIPPED'
  applicationId: string | null
  productName: string
}

export interface PendingRow {
  animal: ProtocolAnimal
  step: { id: string; name: string; stage: string | null; ageDays: number }
  dueDate: string
  status: Exclude<ProtocolStatus, 'DONE' | 'LATER'>
  items: PendingItem[]
}

export interface PendingList {
  today: string
  trackingFrom: string
  totals: { overdue: number; today: number; upcoming: number }
  items: PendingRow[]
}

export interface PendingFilters {
  status?: PendingStatusFilter
  stepId?: string
  species?: Species
  locationId?: string
  days?: number
}

export interface ProtocolApplication {
  id: string
  animalId: string
  itemId: string
  status: 'APPLIED' | 'SKIPPED'
  date: string
  healthRecordId: string | null
  reason: string | null
  createdAt: string
  createdBy: { id: string; name: string } | null
}

export interface AnimalProtocol {
  animal: { id: string; earTag: string | null; name: string | null; species: Species; birthDate: string | null }
  trackingFrom: string
  /** Si la cría sigue el protocolo (viva, de la cabaña y nacida desde el inicio). */
  follows: boolean
  steps: {
    id: string
    name: string
    stage: string | null
    ageDays: number
    isActive: boolean
    dueDate: string | null
    status: ProtocolStatus | null
    items: {
      id: string
      productName: string
      type: ProtocolItemType
      doseQuantity: number | null
      doseUnit: DoseUnit | null
      isActive: boolean
      application: ProtocolApplication | null
    }[]
  }[]
}

export interface ApplyItemInput {
  itemId: string
  skip?: boolean
  reason?: string
  productId?: string
  doseQuantity?: number
  doseUnit?: DoseUnit
}

export interface ApplyStepRequest {
  stepId: string
  appliedAt: string
  animalIds: string[]
  items: ApplyItemInput[]
  appliedBy?: string
  notes?: string
  deductStock?: boolean
}

export interface ApplyStepResponse {
  eventId: string | null
  applied: number
  skipped: number
  alreadyDone: number
  stock: { productName: string; quantity: number; cost: number }[]
  cost: number
  /** Dosis que no se descontaron (sin producto, sin dosis o fuera del inventario). */
  notDeducted: string[]
}
